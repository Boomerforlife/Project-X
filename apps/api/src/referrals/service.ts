/**
 * Referrals (migration 0037): a student shares their code; a NEW account that enters it becomes their "friend". When the
 * friend has practised enough (REFERRAL_MIN_ATTEMPTS answers over REFERRAL_MIN_ACTIVE_DAYS days), both get Tabby Plus days.
 *
 * Rewards are ordinary billing_entitlements (source REFERRAL) made with billing's grant(), so they stack after any paid
 * pass and an admin reject revokes them with billing's revoke(). Nothing here touches payments.
 *
 * Abuse controls: account must be new (claim window), one referral per account ever, one per normalised email (Gmail dots
 * and "+tags"), no self-referral (same account or same normalised email), rewards only after real practice, referrer caps
 * per month and per 365 days. Referrers only ever see counts, never who their friends are.
 *
 * No cron: a pending referral is checked when the friend or the referrer opens GET /referrals/me, or by the admin sweep.
 */
import type { Db, SqlTx } from '@projectx/db';
import type { AdminReferral, AdminReferrals, ReferralClaimRefusal, ReferralMe, ReferralRules, ReferralSweepResult } from '@projectx/contracts';
import type { AppConfig } from '../config';
import type { AuthUser, Logger } from '../deps';
import { ApiError, notFound } from '../lib/errors';
import { grant, revoke } from '../billing/service';

export interface ReferralDeps {
  db: Db;
  config: AppConfig;
  clock: () => Date;
  logger: Logger;
}
export interface AdminActor {
  id: string;
  requestId: string | null;
}

type Tx = SqlTx;
const rows = async <T>(tx: Tx, sql: string, p: readonly unknown[] = []): Promise<T[]> => (await tx.query<T>(sql, p)).rows;
const one = async <T>(tx: Tx, sql: string, p: readonly unknown[] = []): Promise<T | null> => (await rows<T>(tx, sql, p))[0] ?? null;
const iso = (v: unknown): string | null => (v == null ? null : new Date(v as string).toISOString());
const DAY_MS = 86_400_000;
/** No 0/O, 1/I/L: codes are read aloud and typed from WhatsApp messages. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LEN = 6;
const SWEEP_LIMIT = 500;

interface RefRow {
  id: string;
  referrer_id: string | null;
  referee_id: string;
  code: string;
  status: 'PENDING' | 'QUALIFIED' | 'REJECTED';
  referrer_reward: 'GRANTED' | 'CAPPED' | null;
  referrer_entitlement_id: string | null;
  referee_entitlement_id: string | null;
  created_at: string;
  qualified_at: string | null;
  rejected_at: string | null;
  reject_reason: string | null;
}
const REF_COLS = `id, referrer_id, referee_id, code, status, referrer_reward, referrer_entitlement_id, referee_entitlement_id,
  created_at, qualified_at, rejected_at, reject_reason`;

export function rulesOf(config: AppConfig): ReferralRules {
  return {
    reward_days: config.REFERRAL_REWARD_DAYS,
    friend_days: config.REFERRAL_FRIEND_DAYS,
    min_attempts: config.REFERRAL_MIN_ATTEMPTS,
    min_active_days: config.REFERRAL_MIN_ACTIVE_DAYS,
    monthly_cap: config.REFERRAL_MONTHLY_CAP,
    yearly_days_cap: config.REFERRAL_YEARLY_DAYS_CAP,
    claim_window_days: config.REFERRAL_CLAIM_WINDOW_DAYS,
  };
}

/** Lower-case; drop "+tag"; Gmail ignores dots and googlemail.com is gmail.com. Null for anything that is not an email. */
export function normaliseEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const at = email.trim().toLowerCase().split('@');
  if (at.length !== 2 || !at[0] || !at[1]) return null;
  let local = at[0].split('+')[0]!;
  const domain = at[1] === 'googlemail.com' ? 'gmail.com' : at[1];
  if (domain === 'gmail.com') local = local.replace(/\./g, '');
  return local ? `${local}@${domain}` : null;
}

/** What a student typed or pasted ("k7q2-mx ") to the stored form ("K7Q2MX"); null when it cannot be a code. */
export function cleanCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[\s-]/g, '');
  return /^[A-Z0-9]{6,12}$/.test(c) ? c : null;
}

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LEN));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

const refuse = (reason: ReferralClaimRefusal, message: string): ApiError => {
  const code = reason === 'REFERRAL_CODE_INVALID' ? 'VALIDATION_ERROR' : reason === 'REFERRAL_ALREADY_REFERRED' || reason === 'REFERRAL_EMAIL_USED' ? 'CONFLICT' : 'FORBIDDEN';
  return new ApiError(code, message, { details: { reason } });
};

async function audit(tx: Tx, actorId: string | null, actorType: 'ADMIN' | 'SYSTEM' | 'USER', action: string, entityId: string | null, details: Record<string, unknown>, requestId: string | null = null) {
  await tx.query(
    `insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, request_id, details) values ($1,$2,$3,'referral',$4,$5,$6::jsonb)`,
    [actorId, actorType, action, entityId, requestId, JSON.stringify(details)],
  );
}

async function ensureCode(tx: Tx, userId: string): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const have = await one<{ code: string }>(tx, `select code from public.referral_codes where user_id=$1`, [userId]);
    if (have) return have.code;
    // No conflict target: a clash on either the user (another request won) or the code (retry with a new one) is skipped.
    await tx.query(`insert into public.referral_codes (user_id, code) values ($1,$2) on conflict do nothing`, [userId, newCode()]);
  }
  throw new ApiError('INTERNAL', 'Could not create a referral code');
}

async function progress(tx: Tx, userId: string): Promise<{ attempts: number; days: number }> {
  const r = await one<{ attempts: number; days: number }>(
    tx,
    `select coalesce(sum(attempts_count), 0)::int as attempts, count(*) filter (where attempts_count > 0)::int as days
       from public.daily_activity where user_id=$1`,
    [userId],
  );
  return { attempts: Number(r?.attempts ?? 0), days: Number(r?.days ?? 0) };
}

/** Rewarded referrals this IST month and referral days earned in the last 365 days (revoked ones excluded). */
async function referrerUsage(tx: Tx, referrerId: string, now: Date): Promise<{ month: number; yearDays: number }> {
  const r = await one<{ month: number; year_days: number }>(
    tx,
    `select count(*) filter (where r.referrer_reward = 'GRANTED' and e.revoked_at is null
                               and date_trunc('month', r.qualified_at at time zone 'Asia/Kolkata')
                                 = date_trunc('month', $2::timestamptz at time zone 'Asia/Kolkata'))::int as month,
            coalesce(round(sum(extract(epoch from (e.ends_at - e.starts_at)) / 86400)
                       filter (where e.revoked_at is null and r.qualified_at > $2::timestamptz - interval '365 days')), 0)::int as year_days
       from public.referrals r join public.billing_entitlements e on e.id = r.referrer_entitlement_id
      where r.referrer_id = $1`,
    [referrerId, now.toISOString()],
  );
  return { month: Number(r?.month ?? 0), yearDays: Number(r?.year_days ?? 0) };
}

/**
 * Check one pending referral and pay out if the friend has qualified. Locks the row, so two requests cannot both pay.
 * Returns true when it qualified now.
 */
async function evaluate(tx: Tx, d: ReferralDeps, referralId: string, now: Date): Promise<boolean> {
  const ref = await one<RefRow>(tx, `select ${REF_COLS} from public.referrals where id=$1 for update`, [referralId]);
  if (!ref || ref.status !== 'PENDING') return false;
  const rules = rulesOf(d.config);
  const p = await progress(tx, ref.referee_id);
  if (p.attempts < rules.min_attempts || p.days < rules.min_active_days) return false;

  const note = `Referral (code ${ref.code})`;
  const friendEnt = rules.friend_days > 0 ? await grant(tx, ref.referee_id, rules.friend_days, 'REFERRAL', now, { note: `${note}: invited friend` }) : null;
  let referrerReward: 'GRANTED' | 'CAPPED' | null = null;
  let referrerEnt: { id: string } | null = null;
  if (ref.referrer_id) {
    const u = await referrerUsage(tx, ref.referrer_id, now);
    if (u.month < rules.monthly_cap && u.yearDays + rules.reward_days <= rules.yearly_days_cap) {
      referrerEnt = await grant(tx, ref.referrer_id, rules.reward_days, 'REFERRAL', now, { note: `${note}: friend qualified` });
      referrerReward = 'GRANTED';
    } else {
      referrerReward = 'CAPPED';
    }
  }
  await tx.query(
    `update public.referrals set status='QUALIFIED', qualified_at=$2, referrer_reward=$3, referrer_entitlement_id=$4, referee_entitlement_id=$5
      where id=$1`,
    [ref.id, now.toISOString(), referrerReward, referrerEnt?.id ?? null, friendEnt?.id ?? null],
  );
  await audit(tx, null, 'SYSTEM', 'referral.qualified', ref.id, { referrer_reward: referrerReward, attempts: p.attempts, active_days: p.days });
  d.logger.info('referral qualified', { referral: ref.id, referrer_reward: referrerReward });
  return true;
}

async function accountCreatedAt(tx: Tx, userId: string): Promise<Date | null> {
  const r = await one<{ created_at: string }>(tx, `select created_at from auth.users where id=$1`, [userId]);
  return r ? new Date(r.created_at) : null;
}

function emptyMe(config: AppConfig): ReferralMe {
  return {
    enabled: false,
    code: null,
    rules: rulesOf(config),
    invited: { joined: 0, pending: 0, qualified: 0, capped: 0, days_earned: 0 },
    rewarded_this_month: 0,
    days_earned_last_365: 0,
    as_friend: null,
    can_claim: false,
  };
}

async function meTx(tx: Tx, d: ReferralDeps, user: AuthUser, now: Date): Promise<ReferralMe> {
  const rules = rulesOf(d.config);
  const code = await ensureCode(tx, user.id);

  // Lazily settle anything pending that involves this student (as the friend, and their own invitations).
  const mine = await one<RefRow>(tx, `select ${REF_COLS} from public.referrals where referee_id=$1`, [user.id]);
  if (mine?.status === 'PENDING') await evaluate(tx, d, mine.id, now);
  const pending = await rows<{ id: string }>(
    tx,
    `select id from public.referrals where referrer_id=$1 and status='PENDING' order by created_at limit 50`,
    [user.id],
  );
  for (const r of pending) await evaluate(tx, d, r.id, now);

  const agg = await one<{ joined: number; pending: number; qualified: number; capped: number }>(
    tx,
    `select count(*) filter (where status <> 'REJECTED')::int as joined,
            count(*) filter (where status = 'PENDING')::int as pending,
            count(*) filter (where status = 'QUALIFIED')::int as qualified,
            count(*) filter (where status = 'QUALIFIED' and referrer_reward = 'CAPPED')::int as capped
       from public.referrals where referrer_id=$1`,
    [user.id],
  );
  const earned = await one<{ days: number }>(
    tx,
    `select coalesce(round(sum(extract(epoch from (e.ends_at - e.starts_at)) / 86400)), 0)::int as days
       from public.referrals r join public.billing_entitlements e on e.id = r.referrer_entitlement_id
      where r.referrer_id=$1 and e.revoked_at is null`,
    [user.id],
  );
  const usage = await referrerUsage(tx, user.id, now);

  const ref = mine ? await one<RefRow>(tx, `select ${REF_COLS} from public.referrals where id=$1`, [mine.id]) : null;
  const p = ref ? await progress(tx, user.id) : null;
  const created = await accountCreatedAt(tx, user.id);
  const canClaim = !ref && !user.isAnonymous && !!created && now.getTime() - created.getTime() <= rules.claim_window_days * DAY_MS;

  return {
    enabled: true,
    code,
    rules,
    invited: {
      joined: Number(agg?.joined ?? 0),
      pending: Number(agg?.pending ?? 0),
      qualified: Number(agg?.qualified ?? 0),
      capped: Number(agg?.capped ?? 0),
      days_earned: Number(earned?.days ?? 0),
    },
    rewarded_this_month: usage.month,
    days_earned_last_365: usage.yearDays,
    as_friend:
      ref && p
        ? { status: ref.status, attempts: p.attempts, active_days: p.days, reward_days: rules.friend_days, qualified_at: iso(ref.qualified_at) }
        : null,
    can_claim: canClaim,
  };
}

export async function getMe(d: ReferralDeps, user: AuthUser): Promise<ReferralMe> {
  if (!d.config.REFERRALS_ENABLED || user.isAnonymous) return emptyMe(d.config);
  return d.db.withService((tx) => meTx(tx, d, user, d.clock()));
}

export async function claim(d: ReferralDeps, user: AuthUser, rawCode: string): Promise<ReferralMe> {
  if (!d.config.REFERRALS_ENABLED) throw refuse('REFERRAL_DISABLED', 'Invites are not open right now');
  if (user.isAnonymous) throw new ApiError('ACCOUNT_REQUIRED', 'Create an account to use an invite code');
  const code = cleanCode(rawCode);
  if (!code) throw refuse('REFERRAL_CODE_INVALID', 'That invite code does not exist');
  const now = d.clock();
  const rules = rulesOf(d.config);
  return d.db.withService(async (tx) => {
    await tx.query(`select pg_advisory_xact_lock(hashtext('referral:' || $1::text))`, [user.id]);
    const existing = await one<RefRow>(tx, `select ${REF_COLS} from public.referrals where referee_id=$1`, [user.id]);
    if (existing) {
      if (existing.code === code) return meTx(tx, d, user, now); // the same code twice (auto-claim retry): no error
      throw refuse('REFERRAL_ALREADY_REFERRED', 'You have already used an invite code');
    }
    const owner = await one<{ user_id: string }>(tx, `select user_id from public.referral_codes where code=$1`, [code]);
    if (!owner) throw refuse('REFERRAL_CODE_INVALID', 'That invite code does not exist');
    if (owner.user_id === user.id) throw refuse('REFERRAL_SELF', 'That is your own invite code');
    const created = await accountCreatedAt(tx, user.id);
    if (!created || now.getTime() - created.getTime() > rules.claim_window_days * DAY_MS) {
      throw refuse('REFERRAL_ACCOUNT_TOO_OLD', `Invite codes work only in the first ${rules.claim_window_days} days after sign-up`);
    }
    const emails = await rows<{ id: string; email: string | null }>(tx, `select id, email from auth.users where id in ($1, $2)`, [user.id, owner.user_id]);
    const mineNorm = normaliseEmail(emails.find((e) => e.id === user.id)?.email ?? user.email);
    const theirNorm = normaliseEmail(emails.find((e) => e.id === owner.user_id)?.email);
    if (mineNorm && mineNorm === theirNorm) throw refuse('REFERRAL_SELF', 'That is your own invite code');
    if (mineNorm && (await one(tx, `select 1 from public.referrals where referee_email_norm=$1`, [mineNorm]))) {
      throw refuse('REFERRAL_EMAIL_USED', 'This email address has already used an invite code');
    }
    const ins = await one<{ id: string }>(
      tx,
      `insert into public.referrals (referrer_id, referee_id, code, referee_email_norm) values ($1,$2,$3,$4) returning id`,
      [owner.user_id, user.id, code, mineNorm],
    );
    await audit(tx, user.id, 'USER', 'referral.claimed', ins!.id, { code });
    d.logger.info('referral claimed', { referral: ins!.id });
    return meTx(tx, d, user, now);
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------------------------------------------------

export async function adminOverview(d: ReferralDeps): Promise<AdminReferrals> {
  return d.db.withService(async (tx) => {
    const s = await one<{ codes: number; joined: number; pending: number; qualified: number; rejected: number }>(
      tx,
      `select (select count(*) from public.referral_codes)::int as codes,
              count(*)::int as joined,
              count(*) filter (where status='PENDING')::int as pending,
              count(*) filter (where status='QUALIFIED')::int as qualified,
              count(*) filter (where status='REJECTED')::int as rejected
         from public.referrals`,
    );
    const days = await one<{ days: number }>(
      tx,
      `select coalesce(round(sum(extract(epoch from (ends_at - starts_at)) / 86400)), 0)::int as days
         from public.billing_entitlements where source='REFERRAL' and revoked_at is null`,
    );
    // Ids and counts only, like the rest of the admin overview (no student names or emails).
    const top = await rows<{ user_id: string; joined: number; qualified: number; rejected: number }>(
      tx,
      `select r.referrer_id as user_id, count(*)::int as joined,
              count(*) filter (where r.status='QUALIFIED')::int as qualified,
              count(*) filter (where r.status='REJECTED')::int as rejected
         from public.referrals r
        where r.referrer_id is not null
        group by r.referrer_id order by count(*) desc, r.referrer_id limit 20`,
    );
    const recent = await rows<RefRow & { attempts: number; days: number }>(
      tx,
      `select ${REF_COLS.split(',').map((c) => `r.${c.trim()}`).join(', ')},
              coalesce(a.attempts, 0)::int as attempts, coalesce(a.days, 0)::int as days
         from public.referrals r
         left join lateral (select sum(attempts_count) as attempts, count(*) filter (where attempts_count > 0) as days
                              from public.daily_activity da where da.user_id = r.referee_id) a on true
        order by r.created_at desc limit 100`,
    );
    return {
      enabled: d.config.REFERRALS_ENABLED,
      rules: rulesOf(d.config),
      summary: {
        codes: Number(s?.codes ?? 0),
        joined: Number(s?.joined ?? 0),
        pending: Number(s?.pending ?? 0),
        qualified: Number(s?.qualified ?? 0),
        rejected: Number(s?.rejected ?? 0),
        days_granted: Number(days?.days ?? 0),
      },
      top_referrers: top.map((t) => ({ ...t, joined: Number(t.joined), qualified: Number(t.qualified), rejected: Number(t.rejected) })),
      recent: recent.map(
        (r): AdminReferral => ({
          id: r.id,
          referrer_id: r.referrer_id,
          referee_id: r.referee_id,
          code: r.code,
          status: r.status,
          referrer_reward: r.referrer_reward,
          referee_attempts: Number(r.attempts),
          referee_active_days: Number(r.days),
          created_at: iso(r.created_at)!,
          qualified_at: iso(r.qualified_at),
          rejected_at: iso(r.rejected_at),
          reject_reason: r.reject_reason,
        }),
      ),
    };
  });
}

/** Reject a referral (e.g. a farmed account). Revokes any Plus days it paid to either student. */
export async function adminReject(d: ReferralDeps, actor: AdminActor, id: string, reason: string): Promise<{ ok: true }> {
  const now = d.clock();
  return d.db.withService(async (tx) => {
    const ref = await one<RefRow>(tx, `select ${REF_COLS} from public.referrals where id=$1 for update`, [id]);
    if (!ref) throw notFound('Referral');
    if (ref.status === 'REJECTED') return { ok: true as const };
    const note = `Referral rejected: ${reason}`;
    for (const ent of [ref.referrer_entitlement_id, ref.referee_entitlement_id]) if (ent) await revoke(tx, ent, now, note);
    await tx.query(`update public.referrals set status='REJECTED', rejected_at=$2, reject_reason=$3 where id=$1`, [id, now.toISOString(), reason]);
    await audit(tx, actor.id, 'ADMIN', 'referral.rejected', id, { reason, was: ref.status }, actor.requestId);
    return { ok: true as const };
  });
}

/** Settle pending referrals now (oldest first), one transaction each so one failure does not block the rest. */
export async function adminSweep(d: ReferralDeps): Promise<ReferralSweepResult> {
  const now = d.clock();
  const ids = await d.db.withService((tx) =>
    rows<{ id: string }>(tx, `select id from public.referrals where status='PENDING' order by created_at limit ${SWEEP_LIMIT}`),
  );
  let qualified = 0;
  for (const { id } of ids) {
    try {
      if (await d.db.withService((tx) => evaluate(tx, d, id, now))) qualified++;
    } catch (e) {
      d.logger.warn('referral sweep: evaluate failed', { referral: id, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return { checked: ids.length, qualified };
}
