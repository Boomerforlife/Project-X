/**
 * Referrals against real migrations (PGlite): codes, claim rules and refusals, qualification and payout, caps, stacking,
 * admin reject (revokes the days) and sweep.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, createTestUser, type TestDb } from '@projectx/db/testing';
import { createSqlStore } from '../src/repositories/sql/store';
import { parseConfig } from '../src/config';
import { cleanCode, normaliseEmail } from '../src/referrals/service';
import { makeHarness, SECRET, token, type Harness } from './helpers';

type J = { data?: any; meta?: any; error?: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const j = async (r: Response): Promise<J> => (await r.json()) as J;
const DAY = 86_400_000;

const baseEnv = {
  APP_ENV: 'test',
  AUTH_MODE: 'test',
  TEST_JWT_SECRET: SECRET,
  SIGNING_SECRET: 'sign-secret-sign-secret-sign-secret-1234',
  IP_HASH_SECRET: 'ip-secret-ip-secret-ip-secret-ip-secret-1234',
  PUBLIC_ASSETS_BASE_URL: 'https://assets.test',
  FILES_BASE_URL: 'https://api.test/api/v1/files',
  CORS_ALLOWED_ORIGINS: 'https://app.test',
};

let db: TestDb;
let h: Harness;
let adminT: string;
const now = new Date();
const sql = <T = Record<string, unknown>>(q: string, p: unknown[] = []) => db.withService(async (tx) => (await tx.query<T>(q, p)).rows);
const setEnv = (extra: Record<string, string>) => {
  h.deps.config = parseConfig({ ...baseEnv, REFERRALS_ENABLED: 'true', ...extra });
};

interface U {
  id: string;
  t: string;
}
async function newUser(email = `r${Math.random().toString(36).slice(2, 10)}@test.local`): Promise<U> {
  const u = await createTestUser(db, { email });
  return { id: u.id, t: await token(u.id, { email }) };
}
const get = (path: string, t: string) => h.req(path, { token: t });
const post = (path: string, json: unknown, t: string) => h.req(path, { method: 'POST', json, token: t });
const me = async (u: U) => (await j(await get('/referrals/me', u.t))).data;
const codeOf = async (u: U): Promise<string> => (await me(u)).code;
const claim = (u: U, code: string) => post('/referrals/claim', { code }, u.t);
/** Pretend the student practised: `perDay` answers on each of `days` distinct days. */
async function practise(u: U, days: number, perDay: number) {
  for (let i = 0; i < days; i++) {
    const at = new Date(now.getTime() - i * DAY).toISOString();
    await sql(
      `insert into daily_activity (user_id, activity_date, attempts_count, correct_count, total_time_ms, first_attempt_at, last_attempt_at)
       values ($1, ($2::timestamptz at time zone 'Asia/Kolkata')::date, $3, 0, 0, $2, $2)
       on conflict (user_id, activity_date) do update set attempts_count = daily_activity.attempts_count + excluded.attempts_count`,
      [u.id, at, perDay],
    );
  }
}
const ents = (u: U) => sql<{ source: string; starts_at: string; ends_at: string; revoked_at: string | null }>(
  `select source, starts_at, ends_at, revoked_at from billing_entitlements where user_id=$1 order by starts_at`,
  [u.id],
);
const tier = async (u: U) => (await j(await get('/entitlements', u.t))).data.tier;

beforeAll(async () => {
  db = await createTestDb({ fixtures: true });
  h = makeHarness({ store: createSqlStore(db), db, clock: () => now });
  setEnv({});
  const a = await createTestUser(db, { email: 'ref-admin@test.local', roles: ['ADMIN'] });
  adminT = await token(a.id);
}, 120_000);
afterAll(async () => {
  await db.close();
});

describe('helpers', () => {
  it('normalises Gmail dots and +tags, and cleans typed codes', () => {
    expect(normaliseEmail('A.B+jee@GoogleMail.com')).toBe('ab@gmail.com');
    expect(normaliseEmail('a.b+x@school.in')).toBe('a.b@school.in');
    expect(normaliseEmail('nope')).toBeNull();
    expect(cleanCode(' k7q2-mx ')).toBe('K7Q2MX');
    expect(cleanCode('ab')).toBeNull();
  });
});

describe('switched off', () => {
  it('GET /referrals/me says disabled and claim is refused', async () => {
    setEnv({ REFERRALS_ENABLED: 'false' });
    const u = await newUser();
    const m = await me(u);
    expect(m.enabled).toBe(false);
    expect(m.code).toBeNull();
    const r = await claim(u, 'ABCDEF');
    expect(r.status).toBe(403);
    expect((await j(r)).error.details.reason).toBe('REFERRAL_DISABLED');
    setEnv({});
  });
});

describe('claiming a code', () => {
  it('gives each student one stable code', async () => {
    const u = await newUser();
    const c1 = await codeOf(u);
    expect(c1).toMatch(/^[A-Z0-9]{6}$/);
    expect(await codeOf(u)).toBe(c1);
  });

  it('a new account can claim a code once (typed loosely); the referrer sees a count, not who', async () => {
    const referrer = await newUser();
    const friend = await newUser();
    const code = await codeOf(referrer);
    expect((await me(friend)).can_claim).toBe(true);
    const r = await claim(friend, ` ${code.slice(0, 3).toLowerCase()}-${code.slice(3)} `);
    expect(r.status).toBe(200);
    const fm = (await j(r)).data;
    expect(fm.as_friend).toMatchObject({ status: 'PENDING', attempts: 0, reward_days: 7 });
    expect(fm.can_claim).toBe(false);
    const rm = await me(referrer);
    expect(rm.invited).toMatchObject({ joined: 1, pending: 1, qualified: 0 });
    expect(JSON.stringify(rm)).not.toContain(friend.id);

    // Same code again: fine (auto-claim retries). A different code: refused.
    expect((await claim(friend, code)).status).toBe(200);
    const other = await newUser();
    const r2 = await claim(friend, await codeOf(other));
    expect(r2.status).toBe(409);
    expect((await j(r2)).error.details.reason).toBe('REFERRAL_ALREADY_REFERRED');
  });

  it('refuses unknown codes, your own code, and old accounts', async () => {
    const u = await newUser();
    const bad = await claim(u, 'ZZZZZZ');
    expect(bad.status).toBe(400);
    expect((await j(bad)).error.details.reason).toBe('REFERRAL_CODE_INVALID');
    const self = await claim(u, await codeOf(u));
    expect((await j(self)).error.details.reason).toBe('REFERRAL_SELF');

    const old = await newUser();
    await sql(`update auth.users set created_at = $2 where id=$1`, [old.id, new Date(now.getTime() - 30 * DAY).toISOString()]);
    expect((await me(old)).can_claim).toBe(false);
    const r = await claim(old, await codeOf(u));
    expect(r.status).toBe(403);
    expect((await j(r)).error.details.reason).toBe('REFERRAL_ACCOUNT_TOO_OLD');
  });

  it('treats Gmail aliases as the same person', async () => {
    const tag = Math.random().toString(36).slice(2, 8);
    const referrer = await newUser(`ref.${tag}@gmail.com`);
    const sameAsReferrer = await newUser(`ref${tag}+alt@gmail.com`);
    const r = await claim(sameAsReferrer, await codeOf(referrer));
    expect((await j(r)).error.details.reason).toBe('REFERRAL_SELF');

    const f1 = await newUser(`fr.${tag}@gmail.com`);
    expect((await claim(f1, await codeOf(referrer))).status).toBe(200);
    const f2 = await newUser(`fr${tag}+2@googlemail.com`);
    const r2 = await claim(f2, await codeOf(referrer));
    expect(r2.status).toBe(409);
    expect((await j(r2)).error.details.reason).toBe('REFERRAL_EMAIL_USED');
  });
});

describe('qualifying and rewards', () => {
  it('pays both students once the friend practised enough, exactly once', async () => {
    const referrer = await newUser();
    const friend = await newUser();
    await claim(friend, await codeOf(referrer));

    await practise(friend, 1, 25); // enough answers, one day only
    expect((await me(friend)).as_friend.status).toBe('PENDING');
    expect(await tier(friend)).toBe('FREE');

    await practise(friend, 2, 1); // a second distinct day
    const fm = await me(friend);
    expect(fm.as_friend.status).toBe('QUALIFIED');
    expect(await tier(friend)).toBe('PLUS');
    expect(await tier(referrer)).toBe('PLUS');

    const rm = await me(referrer);
    expect(rm.invited).toMatchObject({ joined: 1, pending: 0, qualified: 1, capped: 0, days_earned: 7 });
    expect(rm.rewarded_this_month).toBe(1);
    await me(friend);
    await me(referrer);
    const re = await ents(referrer);
    expect(re).toHaveLength(1);
    expect(re[0]!.source).toBe('REFERRAL');
    expect(new Date(re[0]!.ends_at).getTime() - new Date(re[0]!.starts_at).getTime()).toBe(7 * DAY);
    expect(await ents(friend)).toHaveLength(1);
    // /billing/me lists the REFERRAL source without breaking its contract.
    expect((await get('/billing/me', referrer.t)).status).toBe(200);
  });

  it('stacks after time the student already has', async () => {
    const referrer = await newUser();
    const grantRes = await h.req('/admin/billing/entitlements', { method: 'POST', token: adminT, json: { user_id: referrer.id, days: 30, note: 'support' } });
    expect(grantRes.status).toBe(201);
    const friend = await newUser();
    await claim(friend, await codeOf(referrer));
    await practise(friend, 2, 10);
    await me(referrer);
    const e = await ents(referrer);
    expect(e.map((x) => x.source)).toEqual(['SUPPORT_GRANT', 'REFERRAL']);
    expect(new Date(e[1]!.starts_at).getTime()).toBe(new Date(e[0]!.ends_at).getTime());
  });

  it('caps the referrer per month; the friend still gets their days', async () => {
    setEnv({ REFERRAL_MONTHLY_CAP: '2' });
    const referrer = await newUser();
    const code = await codeOf(referrer);
    const friends: U[] = [];
    for (let i = 0; i < 3; i++) {
      const f = await newUser();
      await claim(f, code);
      await practise(f, 2, 10);
      friends.push(f);
    }
    const rm = await me(referrer);
    expect(rm.invited).toMatchObject({ joined: 3, qualified: 3, capped: 1, days_earned: 14 });
    for (const f of friends) expect(await tier(f)).toBe('PLUS');
    expect(await ents(referrer)).toHaveLength(2);
    setEnv({});
  });

  it('caps the referrer per 365 days of earned Plus', async () => {
    setEnv({ REFERRAL_YEARLY_DAYS_CAP: '10' });
    const referrer = await newUser();
    const code = await codeOf(referrer);
    for (let i = 0; i < 2; i++) {
      const f = await newUser();
      await claim(f, code);
      await practise(f, 2, 10);
    }
    const rm = await me(referrer);
    expect(rm.invited).toMatchObject({ qualified: 2, capped: 1, days_earned: 7 });
    setEnv({});
  });
});

describe('admin', () => {
  it('lists, sweeps pending referrals and rejects (revoking the days)', async () => {
    const referrer = await newUser();
    const friend = await newUser();
    await claim(friend, await codeOf(referrer));
    await practise(friend, 2, 10);

    const forbidden = await h.req('/admin/referrals', { token: friend.t });
    expect(forbidden.status).toBe(403);

    const sweep = await h.req('/admin/referrals/sweep', { method: 'POST', token: adminT });
    expect(sweep.status).toBe(200);
    expect((await j(sweep)).data.qualified).toBeGreaterThanOrEqual(1);
    expect(await tier(referrer)).toBe('PLUS');

    const list = (await j(await h.req('/admin/referrals', { token: adminT }))).data;
    const row = list.recent.find((r: { referee_id: string }) => r.referee_id === friend.id);
    expect(row).toMatchObject({ status: 'QUALIFIED', referrer_reward: 'GRANTED', referee_attempts: 20, referee_active_days: 2 });
    expect(list.summary.qualified).toBeGreaterThanOrEqual(1);

    const rej = await h.req(`/admin/referrals/${row.id}/reject`, { method: 'POST', token: adminT, json: { reason: 'farmed accounts' } });
    expect(rej.status).toBe(200);
    expect(await tier(referrer)).toBe('FREE');
    expect(await tier(friend)).toBe('FREE');
    expect((await ents(friend))[0]!.revoked_at).not.toBeNull();
    const rm = await me(referrer);
    expect(rm.invited).toMatchObject({ joined: 0, qualified: 0, days_earned: 0 });
    // Rejecting twice is harmless.
    expect((await h.req(`/admin/referrals/${row.id}/reject`, { method: 'POST', token: adminT, json: { reason: 'again' } })).status).toBe(200);
  });
});
