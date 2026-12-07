/**
 * GET /admin/insights: growth, sign-ins, engagement, retention, revenue and content quality for the admin dashboard,
 * for one date range plus the previous equivalent period. ADMIN only, read-only, aggregates only (no emails, names or
 * user ids). All days are Asia/Kolkata calendar days.
 *
 * What the data can and cannot say:
 * - Sign-ins: Supabase keeps only each account's LAST sign-in (auth.users.last_sign_in_at); its audit log is empty, so
 *   there are no login events and no per-day login history. "Signed in since X" is still exact for windows that end now
 *   (anyone who signed in since X has a last sign-in after X), so those fields exist; a daily sign-in series does not.
 * - "Active" means answered at least one question (public.attempts). Question views are not recorded.
 * Results are cached per (range, exclude_staff) for a minute so refreshing the page does not rerun every query.
 */
import type { OpenAPIHono } from '@hono/zod-openapi';
import { AdminInsightsQuery, AdminInsightsSchema, type AdminInsights, type AdminRange } from '@projectx/contracts';
import { deps, send, valid, type AppEnv, type Ctx } from '../lib/http';
import { defineRoute, type Guards } from '../routes/define';

export const TZ = 'Asia/Kolkata';
const CACHE_MS = 60_000;
const RANGE_DAYS: Record<Exclude<AdminRange, 'all'>, number> = { '7d': 7, '30d': 30, '90d': 90 };
/** Accounts the "exclude staff and test accounts" switch leaves out, besides anyone holding a staff role. */
export const TEST_EMAIL_PATTERNS = ['%@tabby-e2e.dev'];

type Row = Record<string, unknown>;
type Tx = { query<T = Row>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> };
const n = (v: unknown): number => (v === null || v === undefined ? 0 : Math.max(0, Math.round(Number(v))));
const rate = (v: unknown): number | null => (v === null || v === undefined ? null : Math.round(Math.min(1, Math.max(0, Number(v))) * 1000) / 1000);
const iso = (v: unknown): string | null => (v === null || v === undefined ? null : new Date(v as string).toISOString());

/** 'YYYY-MM-DD' ± days, on plain calendar dates. */
export function addDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Current and previous period for a range ending on `today` (inclusive). 'all' starts at the first sign-up. */
export function periodsFor(range: AdminRange, today: string, firstDay: string | null): { cur: [string, string]; prev: [string, string] | null } {
  if (range === 'all') return { cur: [firstDay && firstDay < today ? firstDay : today, today], prev: null };
  const len = RANGE_DAYS[range];
  const start = addDays(today, -(len - 1));
  return { cur: [start, today], prev: [addDays(start, -len), addDays(start, -1)] };
}

/** IST calendar date of a timestamptz column. */
const day = (col: string) => `((${col}) at time zone '${TZ}')::date`;
/** IST midnight of a 'YYYY-MM-DD' parameter as timestamptz (lets range filters use the timestamp indexes). */
const startTs = (param: string) => `((${param})::date::timestamp at time zone '${TZ}')`;
const endTs = (param: string) => `(((${param})::date + 1)::timestamp at time zone '${TZ}')`;

/** SQL subquery of the user ids being counted: real (non-anonymous) accounts, optionally without staff and test ones. */
export function peopleSql(exclude: boolean): string {
  const testList = TEST_EMAIL_PATTERNS.map((p) => `'${p.replace(/'/g, "''")}'`).join(', ');
  return `(select u.id from auth.users u where coalesce(u.is_anonymous, false) = false${
    exclude
      ? ` and not exists (select 1 from public.user_roles r where r.user_id = u.id) and not (coalesce(u.email, '') ilike any (array[${testList}]))`
      : ''
  })`;
}

const cache = new Map<string, { at: number; value: AdminInsights }>();

export function registerAdminInsights(app: OpenAPIHono<AppEnv>, g: Guards): void {
  const route = defineRoute({
    method: 'get', path: '/admin/insights', summary: 'Growth, sign-ins, engagement, retention, revenue and content quality (aggregates only)',
    tags: ['admin'], access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN', request: { query: AdminInsightsQuery }, data: AdminInsightsSchema,
  })(g);

  app.openapi(route, async (c: Ctx) => {
    const q = valid(c, 'query', AdminInsightsQuery);
    const exclude = q.exclude_staff === 'true';
    const d = deps(c);
    const now = d.clock();
    const key = `${q.range}:${exclude}`;
    const hit = cache.get(key);
    // Tests inject a fixed clock; the cache only applies to the real one.
    if (hit && Date.now() - hit.at < CACHE_MS && Math.abs(now.getTime() - Date.now()) < 5_000) return send(c, 200, hit.value);
    const data = await d.db.withService((tx) => buildInsights(tx as unknown as Tx, now, q.range, exclude));
    cache.set(key, { at: Date.now(), value: data });
    return send(c, 200, data);
  });
}

export async function buildInsights(tx: Tx, now: Date, range: AdminRange, exclude: boolean): Promise<AdminInsights> {
  const one = async (sql: string, p: unknown[] = []): Promise<Row> => (await tx.query<Row>(sql, p)).rows[0] ?? {};
  const many = async (sql: string, p: unknown[] = []): Promise<Row[]> => (await tx.query<Row>(sql, p)).rows;
  const at = now.toISOString();

  // Hosted Supabase has these; the local test shim does not. A failing query would abort the transaction, so probe.
  const caps = await one(
    `select exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'last_sign_in_at') as signin,
            to_regclass('auth.sessions') is not null as sessions,
            to_regclass('auth.identities') is not null as identities`,
  );
  const signin = caps.signin === true;
  const sessionsCap = caps.sessions === true;
  const identities = caps.identities === true;

  // The people being counted: real (non-anonymous) accounts, optionally without staff and test accounts.
  const P = peopleSql(exclude);

  const base = await one(
    `select to_char((($1::timestamptz) at time zone '${TZ}')::date, 'YYYY-MM-DD') as today,
            (select to_char(min(${day('u.created_at')}), 'YYYY-MM-DD') from auth.users u where u.id in ${P}) as first_day,
            (select count(*) from auth.users u where coalesce(u.is_anonymous, false) = false) - (select count(*) from ${P} x) as excluded`,
    [at],
  );
  const today = String(base.today);
  const yesterday = addDays(today, -1);
  const { cur, prev } = periodsFor(range, today, base.first_day ? String(base.first_day) : null);

  /* ---------------------------------------------------------------- one period */
  const period = async ([s, e]: [string, string]) => {
    const p = [s, e, at];
    const reg = await one(`select count(*) c from auth.users u where u.id in ${P} and u.created_at >= ${startTs('$1')} and u.created_at < ${endTs('$2')}`, p.slice(0, 2));
    const act = await one(
      `select count(distinct a.user_id) active,
              count(distinct a.user_id) filter (where u.created_at >= ${startTs('$1')}) new_active,
              count(*) attempts,
              avg(case when a.is_correct then 1.0 when a.is_correct = false then 0.0 end) correct
         from public.attempts a join auth.users u on u.id = a.user_id
        where a.user_id in ${P} and a.created_at >= ${startTs('$1')} and a.created_at < ${endTs('$2')}`,
      p.slice(0, 2),
    );
    const ses = await one(
      `select count(*) filter (where s.created_at >= ${startTs('$1')} and s.created_at < ${endTs('$2')}) started,
              count(*) filter (where s.paper_id is not null and s.created_at >= ${startTs('$1')} and s.created_at < ${endTs('$2')}) papers_started,
              count(*) filter (where s.paper_id is not null and s.status = 'COMPLETED' and s.completed_at >= ${startTs('$1')} and s.completed_at < ${endTs('$2')}) papers_submitted,
              count(*) filter (where s.paper_id is not null and s.created_at >= ${startTs('$1')} and s.created_at < ${endTs('$2')}
                               and (s.status = 'ABANDONED' or (s.status = 'ACTIVE' and coalesce(s.last_activity_at, s.created_at) < $3::timestamptz - interval '24 hours'))) papers_abandoned,
              count(distinct s.user_id) filter (where s.paper_id is not null and s.created_at >= ${startTs('$1')} and s.created_at < ${endTs('$2')}) paper_people,
              avg(s.correct_count::numeric / nullif(s.attempted_count, 0))
                filter (where s.paper_id is not null and s.status = 'COMPLETED' and s.completed_at >= ${startTs('$1')} and s.completed_at < ${endTs('$2')}) paper_acc
         from public.practice_sessions s where s.user_id in ${P}`,
      p,
    );
    const bill = await one(
      `select count(*) filter (where o.paid_at >= ${startTs('$1')} and o.paid_at < ${endTs('$2')}) paid,
              coalesce(sum(o.amount_paise) filter (where o.paid_at >= ${startTs('$1')} and o.paid_at < ${endTs('$2')}), 0) revenue,
              coalesce(sum(o.refunded_paise) filter (where o.refunded_at >= ${startTs('$1')} and o.refunded_at < ${endTs('$2')}), 0) refunded,
              count(*) filter (where o.failed_at >= ${startTs('$1')} and o.failed_at < ${endTs('$2')}) failed,
              (select count(*) from public.billing_entitlements e
                where e.user_id in ${P} and e.starts_at >= ${startTs('$1')} and e.starts_at < ${endTs('$2')}) plus_started
         from public.billing_orders o where o.user_id in ${P}`,
      p.slice(0, 2),
    );
    const active = n(act.active);
    const newActive = n(act.new_active);
    return {
      start: s, end: e,
      registrations: n(reg.c), active_users: active, new_active: newActive, returning_active: Math.max(0, active - newActive),
      attempts: n(act.attempts), correct_rate: rate(act.correct),
      sessions_started: n(ses.started), papers_started: n(ses.papers_started), papers_submitted: n(ses.papers_submitted),
      papers_abandoned: n(ses.papers_abandoned), paper_participants: n(ses.paper_people), avg_paper_accuracy: rate(ses.paper_acc),
      paid_orders: n(bill.paid), revenue_paise: n(bill.revenue), refunded_paise: n(bill.refunded), failed_orders: n(bill.failed),
      plus_started: n(bill.plus_started),
    };
  };

  /* ---------------------------------------------------------------- daily series */
  const dailySeries = async ([s, e]: [string, string]) =>
    many(
      `select to_char(g.d, 'YYYY-MM-DD') as day,
              coalesce(r.c, 0) registrations, coalesce(a.active, 0) active_users, coalesce(a.new_active, 0) new_active,
              coalesce(a.attempts, 0) attempts, coalesce(ps.started, 0) papers_started, coalesce(pd.done, 0) papers_submitted,
              coalesce(o.paise, 0) revenue_paise, coalesce(v.visits, 0) visits, coalesce(v.page_views, 0) page_views,
              coalesce(v.new_visitors, 0) new_visitors
         from generate_series($1::date, $2::date, interval '1 day') as g(d)
         left join (select ${day('u.created_at')} d, count(*) c from auth.users u
                     where u.id in ${P} and u.created_at >= ${startTs('$1')} and u.created_at < ${endTs('$2')} group by 1) r on r.d = g.d::date
         left join (select ${day('a.created_at')} d, count(distinct a.user_id) active, count(*) attempts,
                           count(distinct a.user_id) filter (where ${day('u.created_at')} = ${day('a.created_at')}) new_active
                      from public.attempts a join auth.users u on u.id = a.user_id
                     where a.user_id in ${P} and a.created_at >= ${startTs('$1')} and a.created_at < ${endTs('$2')} group by 1) a on a.d = g.d::date
         left join (select ${day('s.created_at')} d, count(*) started from public.practice_sessions s
                     where s.paper_id is not null and s.user_id in ${P} and s.created_at >= ${startTs('$1')} and s.created_at < ${endTs('$2')} group by 1) ps on ps.d = g.d::date
         left join (select ${day('s.completed_at')} d, count(*) done from public.practice_sessions s
                     where s.paper_id is not null and s.status = 'COMPLETED' and s.user_id in ${P}
                       and s.completed_at >= ${startTs('$1')} and s.completed_at < ${endTs('$2')} group by 1) pd on pd.d = g.d::date
         left join (select ${day('o.paid_at')} d, sum(o.amount_paise) paise from public.billing_orders o
                     where o.user_id in ${P} and o.paid_at >= ${startTs('$1')} and o.paid_at < ${endTs('$2')} group by 1) o on o.d = g.d::date
         -- Site visits come from the anonymous daily counters (no person behind them), so staff exclusion cannot apply.
         left join (select v.day d, sum(v.count) filter (where v.event = 'visit') visits, sum(v.count) filter (where v.event = 'page_view') page_views,
                           sum(v.count) filter (where v.event = 'new_visitor') new_visitors
                      from public.analytics_daily v
                     where v.day between $1::date and $2::date and v.event in ('visit', 'page_view', 'new_visitor') group by 1) v on v.d = g.d::date
        order by g.d`,
      [s, e],
    );

  const current = await period(cur);
  const previous = prev ? await period(prev) : null;
  const daily = (await dailySeries(cur)).map((r) => {
    const active = n(r.active_users);
    const fresh = n(r.new_active);
    return {
      day: String(r.day), registrations: n(r.registrations), active_users: active, new_active: fresh, returning_active: Math.max(0, active - fresh),
      attempts: n(r.attempts), papers_started: n(r.papers_started), papers_submitted: n(r.papers_submitted), revenue_paise: n(r.revenue_paise),
      visits: n(r.visits), page_views: n(r.page_views), new_visitors: n(r.new_visitors),
    };
  });
  const twoDays = await dailySeries([yesterday, today]);
  const tRow = twoDays.find((r) => r.day === today) ?? {};
  const yRow = twoDays.find((r) => r.day === yesterday) ?? {};
  const cmp = (k: string) => ({ current: n(tRow[k]), previous: n(yRow[k]) });

  /* ---------------------------------------------------------------- site visits (anonymous counters) */
  const visitsSince = await one(`select to_char(min(day), 'YYYY-MM-DD') first from public.analytics_daily where event = 'visit'`);
  const visitSections = await many(
    `select case when dim = '' then 'other' else dim end key, sum(count) count from public.analytics_daily
      where event = 'visit' and day between $1::date and $2::date group by 1 order by 2 desc`,
    cur,
  );

  /* ---------------------------------------------------------------- DAU / WAU / MAU */
  const uniq = await one(
    `select ${[
      ['dau', 0, 0], ['dau_prev', 1, 1], ['wau', 6, 0], ['wau_prev', 13, 7], ['mau', 29, 0], ['mau_prev', 59, 30],
    ]
      .map(([k, from, to]) => `count(distinct a.user_id) filter (where ${day('a.created_at')} between $1::date - ${from} and $1::date - ${to}) ${k}`)
      .join(', ')}
       from public.attempts a where a.user_id in ${P} and a.created_at >= ${startTs('$1')} - interval '60 days'`,
    [today],
  );

  const regs = await one(
    `select ${[['r7', 6, 0], ['r7_prev', 13, 7], ['r30', 29, 0], ['r30_prev', 59, 30]]
      .map(([k, from, to]) => `count(*) filter (where ${day('u.created_at')} between $1::date - ${from} and $1::date - ${to}) ${k}`)
      .join(', ')}
       from auth.users u where u.id in ${P}`,
    [today],
  );

  /* ---------------------------------------------------------------- users and sign-ins */
  const users = await one(
    `select count(*) total,
            count(*) filter (where u.created_at < ${startTs('$1')}) before_range,
            ${signin ? 'count(*) filter (where u.last_sign_in_at is not null)' : 'null'} signed_ever,
            ${signin ? `count(*) filter (where u.last_sign_in_at >= ${startTs('$2')})` : 'null'} signed_today,
            ${signin ? `count(*) filter (where u.last_sign_in_at >= ${startTs('$2')} - interval '6 days')` : 'null'} signed_7d,
            ${signin ? `count(*) filter (where u.last_sign_in_at >= ${startTs('$2')} - interval '29 days')` : 'null'} signed_30d,
            ${signin ? `count(*) filter (where u.last_sign_in_at >= ${startTs('$1')})` : 'null'} signed_range,
            ${sessionsCap ? `(select count(*) from auth.sessions s where s.user_id in ${P} and (s.not_after is null or s.not_after > $3::timestamptz))` : 'null'} sessions_open,
            ${sessionsCap ? `(select count(distinct s.user_id) from auth.sessions s where s.user_id in ${P} and s.updated_at > $3::timestamptz - interval '60 minutes')` : 'null'} sessions_60m,
            (select count(distinct a.user_id) from public.attempts a where a.user_id in ${P} and a.created_at > $3::timestamptz - interval '15 minutes') answering,
            (select count(distinct a.user_id) from public.attempts a where a.user_id in ${P}) answered_ever,
            $2::date as today_ref
       from auth.users u where u.id in ${P}`,
    [cur[0], today, at],
  );
  const providers = identities
    ? await many(`select i.provider as key, count(distinct i.user_id) as count from auth.identities i where i.user_id in ${P} group by 1 order by 2 desc`)
    : [];

  /* ---------------------------------------------------------------- activation funnel (people who registered in range) */
  const funnel = await one(
    `with c as (select u.id from auth.users u where u.id in ${P} and u.created_at >= ${startTs('$1')} and u.created_at < ${endTs('$2')})
     select (select count(*) from c) registered,
            (select count(*) from public.profiles p where p.id in (select id from c) and p.onboarding_completed_at is not null) onboarded,
            (select count(distinct a.user_id) from public.attempts a where a.user_id in (select id from c)) answered_once,
            (select count(*) from (select a.user_id from public.attempts a where a.user_id in (select id from c)
                                    group by 1 having count(distinct ${day('a.created_at')}) >= 2) x) answered_two_days,
            (select count(distinct s.user_id) from public.practice_sessions s where s.user_id in (select id from c) and s.paper_id is not null and s.status = 'COMPLETED') submitted_paper,
            (select count(distinct o.user_id) from public.billing_orders o where o.user_id in (select id from c) and o.paid_at is not null) paid`,
    cur,
  );

  /* ---------------------------------------------------------------- weekly retention cohorts (last 8 weeks) */
  const cohortRows = await many(
    `with c as (select u.id, date_trunc('week', (${day('u.created_at')})::timestamp)::date wk from auth.users u
                 where u.id in ${P} and u.created_at >= ${startTs('$1')} - interval '56 days'),
          a as (select distinct a.user_id, date_trunc('week', (${day('a.created_at')})::timestamp)::date wk
                  from public.attempts a where a.user_id in (select id from c))
     select to_char(c.wk, 'YYYY-MM-DD') wk, (select count(*) from c c2 where c2.wk = c.wk) size,
            (date_trunc('week', $1::date::timestamp)::date - c.wk) / 7 since,
            (a.wk - c.wk) / 7 k, count(distinct a.user_id) active
       from c left join a on a.user_id = c.id and a.wk >= c.wk
      group by c.wk, k order by c.wk, k`,
    [today],
  );
  const cohorts = new Map<string, { size: number; active: number[] }>();
  for (const r of cohortRows) {
    const wk = String(r.wk);
    const entry = cohorts.get(wk) ?? { size: n(r.size), active: Array.from({ length: n(r.since) + 1 }, () => 0) };
    if (r.k !== null && r.k !== undefined && n(r.k) < entry.active.length) entry.active[n(r.k)] = n(r.active);
    cohorts.set(wk, entry);
  }
  const retention = [...cohorts.entries()].map(([week_start, v]) => ({ week_start, size: v.size, active: v.active }));

  /* ---------------------------------------------------------------- engagement rankings (current period) */
  const ranked = async (keyExpr: string, labelExpr: string, joins: string, limit: number) =>
    (
      await many(
        `select ${keyExpr} as key, ${labelExpr} as label, count(*) attempts, count(distinct a.user_id) students,
                avg(case when a.is_correct then 1.0 when a.is_correct = false then 0.0 end) correct
           from public.attempts a ${joins}
          where a.user_id in ${P} and a.created_at >= ${startTs('$1')} and a.created_at < ${endTs('$2')}
          group by 1, 2 order by 3 desc, 1 limit ${limit}`,
        cur,
      )
    ).map((r) => ({ key: String(r.key), label: String(r.label), attempts: n(r.attempts), students: n(r.students), correct_rate: rate(r.correct) }));
  const topSubjects = await ranked(`coalesce(s.slug, 'none')`, `coalesce(s.name, 'No subject')`, 'left join public.subjects s on s.id = a.subject_id', 10);
  const topChapters = await ranked(
    `coalesce(ch.slug, 'none')`,
    `coalesce(ch.name, 'No chapter') || coalesce(' · ' || s.name, '')`,
    'left join public.chapters ch on ch.id = a.chapter_id left join public.subjects s on s.id = a.subject_id',
    10,
  );
  const topQuestions = await ranked(
    `coalesce(q.slug, 'removed')`,
    `concat_ws(' · ', s.name, ch.name, case when q.year is not null then q.year::text end)`,
    'left join public.questions q on q.id = a.question_id left join public.chapters ch on ch.id = q.chapter_id left join public.subjects s on s.id = q.subject_id',
    10,
  );
  const modes = await many(
    `select s.mode::text key, count(*) count from public.practice_sessions s
      where s.user_id in ${P} and s.created_at >= ${startTs('$1')} and s.created_at < ${endTs('$2')} group by 1 order by 2 desc`,
    cur,
  );
  const inProgress = await one(
    `select count(*) c from public.practice_sessions s where s.user_id in ${P} and s.paper_id is not null and s.status = 'ACTIVE'
        and coalesce(s.last_activity_at, s.created_at) >= $1::timestamptz - interval '24 hours'`,
    [at],
  );

  /* ---------------------------------------------------------------- revenue and Plus */
  const rev = await one(
    `select coalesce(sum(o.amount_paise) filter (where o.paid_at is not null), 0) gross,
            coalesce(sum(o.refunded_paise), 0) refunded,
            coalesce(sum(o.amount_paise) filter (where o.paid_at >= (date_trunc('month', $1::date::timestamp) at time zone '${TZ}')), 0) as month_paise,
            coalesce(sum(o.amount_paise) filter (where o.paid_at >= ((date_trunc('month', $1::date::timestamp) - interval '1 month') at time zone '${TZ}')
                                                   and o.paid_at < (date_trunc('month', $1::date::timestamp) at time zone '${TZ}')), 0) prev_month,
            count(distinct o.user_id) filter (where o.paid_at is not null) paying,
            count(*) filter (where o.status = 'CREATED') pending,
            max(o.failed_at) last_failed
       from public.billing_orders o where o.user_id in ${P}`,
    [today],
  );
  // Straight-line recognition: a paid pass earns its price evenly between its start and end dates. Orders without a
  // pass (none today) count in full. Refunds come off before spreading.
  const recog = await one(
    `select coalesce(sum(
              (o.amount_paise - coalesce(o.refunded_paise, 0)) *
              case when e.id is null then 1
                   else least(1, greatest(0, extract(epoch from ($1::timestamptz - e.starts_at)) / nullif(extract(epoch from (e.ends_at - e.starts_at)), 0)))
              end), 0) recognised,
            coalesce(sum(o.amount_paise - coalesce(o.refunded_paise, 0)), 0) net
       from public.billing_orders o left join public.billing_entitlements e on e.order_id = o.id and e.revoked_at is null
      where o.user_id in ${P} and o.paid_at is not null`,
    [at],
  );
  const plus = await one(
    `select count(distinct e.user_id) filter (where e.revoked_at is null and e.starts_at <= $1::timestamptz and e.ends_at > $1::timestamptz) active,
            count(distinct e.user_id) filter (where e.revoked_at is null and e.ends_at > $1::timestamptz and e.ends_at <= $1::timestamptz + interval '7 days') exp7,
            count(distinct e.user_id) filter (where e.revoked_at is null and e.ends_at > $1::timestamptz and e.ends_at <= $1::timestamptz + interval '30 days') exp30,
            count(*) filter (where e.revoked_at is not null) revoked
       from public.billing_entitlements e where e.user_id in ${P}`,
    [at],
  );
  const plusBySource = await many(
    `select e.source::text key, count(distinct e.user_id) count from public.billing_entitlements e
      where e.user_id in ${P} and e.revoked_at is null and e.starts_at <= $1::timestamptz and e.ends_at > $1::timestamptz group by 1 order by 2 desc`,
    [at],
  );
  const expiry = await many(
    `select to_char(${day('e.ends_at')}, 'YYYY-MM') key, count(*) count from public.billing_entitlements e
      where e.user_id in ${P} and e.revoked_at is null and e.ends_at > $1::timestamptz group by 1 order by 1`,
    [at],
  );
  const orderStatus = await many(`select o.status::text key, count(*) count from public.billing_orders o where o.user_id in ${P} group by 1 order by 1`);

  /* ---------------------------------------------------------------- content quality (whole bank) */
  const content = await one(
    `select count(*) total,
            count(*) filter (where publication_status = 'PUBLISHED') published,
            count(*) filter (where publication_status = 'PUBLISHED' and answer_key is not null and answer_key <> 'null'::jsonb) with_answer,
            count(*) filter (where publication_status = 'PUBLISHED' and (answer_key is null or answer_key = 'null'::jsonb)) without_answer,
            count(*) filter (where publication_status = 'PUBLISHED' and current_solution_id is null) without_solution,
            count(*) filter (where publication_status = 'PUBLISHED' and chapter_id is null) without_chapter,
            count(*) filter (where publication_status = 'PUBLISHED' and difficulty is null) without_difficulty,
            count(*) filter (where publication_status = 'PUBLISHED' and year is null) without_year
       from public.questions`,
  );
  const byExam = await many(
    `select e.name key, count(*) count from public.questions q join public.exams e on e.id = q.exam_id
      where q.publication_status = 'PUBLISHED' group by 1 order by 2 desc`,
  );
  const byChapter = await many(
    `select coalesce(s.name, '—') subject, coalesce(ch.name, 'No chapter') chapter,
            count(*) filter (where q.publication_status = 'PUBLISHED') published,
            count(*) filter (where q.publication_status = 'DRAFT') draft
       from public.questions q left join public.chapters ch on ch.id = q.chapter_id left join public.subjects s on s.id = q.subject_id
      group by 1, 2 order by 1, 3 desc, 2`,
  );

  const bucket = (rows: Row[]) => rows.map((r) => ({ key: String(r.key), count: n(r.count) }));
  const nul = (v: unknown, ok: boolean) => (ok ? n(v) : null);
  const recognised = n(recog.recognised);

  return {
    generated_at: at,
    timezone: TZ,
    range,
    exclude_staff: exclude,
    excluded_accounts: n(base.excluded),
    capabilities: { last_sign_in: signin, auth_sessions: sessionsCap, sign_in_providers: identities, login_events: false, question_views: false },
    today: {
      date: today,
      registrations: cmp('registrations'),
      active_users: cmp('active_users'),
      attempts: cmp('attempts'),
      papers_started: cmp('papers_started'),
      revenue_paise: cmp('revenue_paise'),
      visits: cmp('visits'),
      page_views: cmp('page_views'),
    },
    visits: {
      since: visitsSince.first ? String(visitsSince.first) : null,
      by_section: bucket(visitSections),
    },
    users: {
      total: n(users.total),
      total_at_range_start: n(users.before_range),
      signed_in_ever: nul(users.signed_ever, signin),
      never_signed_in: signin ? Math.max(0, n(users.total) - n(users.signed_ever)) : null,
      signed_in_today: nul(users.signed_today, signin),
      signed_in_7d: nul(users.signed_7d, signin),
      signed_in_30d: nul(users.signed_30d, signin),
      signed_in_in_range: nul(users.signed_range, signin),
      sessions_open: nul(users.sessions_open, sessionsCap),
      sessions_refreshed_60m: nul(users.sessions_60m, sessionsCap),
      answering_15m: n(users.answering),
      answered_ever: n(users.answered_ever),
      by_provider: bucket(providers),
    },
    active: {
      dau: { current: n(uniq.dau), previous: n(uniq.dau_prev) },
      wau: { current: n(uniq.wau), previous: n(uniq.wau_prev) },
      mau: { current: n(uniq.mau), previous: n(uniq.mau_prev) },
    },
    registrations: {
      d7: { current: n(regs.r7), previous: n(regs.r7_prev) },
      d30: { current: n(regs.r30), previous: n(regs.r30_prev) },
    },
    funnel: {
      registered: n(funnel.registered), onboarded: n(funnel.onboarded), answered_once: n(funnel.answered_once),
      answered_two_days: n(funnel.answered_two_days), submitted_paper: n(funnel.submitted_paper), paid: n(funnel.paid),
    },
    period: { current, previous },
    daily,
    retention,
    engagement: {
      top_subjects: topSubjects,
      top_chapters: topChapters,
      top_questions: topQuestions,
      sessions_by_mode: bucket(modes),
      papers_in_progress: n(inProgress.c),
    },
    revenue: {
      gross_paise_total: n(rev.gross),
      refunded_paise_total: n(rev.refunded),
      month_paise: n(rev.month_paise),
      prev_month_paise: n(rev.prev_month),
      recognised_paise_to_date: recognised,
      deferred_paise: Math.max(0, n(recog.net) - recognised),
      paying_users: n(rev.paying),
      plus_active: n(plus.active),
      plus_active_by_source: bucket(plusBySource),
      plus_expiring_7d: n(plus.exp7),
      plus_expiring_30d: n(plus.exp30),
      plus_revoked: n(plus.revoked),
      expiry_by_month: bucket(expiry),
      orders_by_status: bucket(orderStatus),
      pending_orders: n(rev.pending),
      last_failed_at: iso(rev.last_failed),
    },
    content: {
      total: n(content.total),
      published: n(content.published),
      by_exam: bucket(byExam),
      by_chapter: byChapter.map((r) => ({ subject: String(r.subject), chapter: String(r.chapter), published: n(r.published), draft: n(r.draft) })),
      published_with_answer: n(content.with_answer),
      published_without_answer: n(content.without_answer),
      published_without_solution: n(content.without_solution),
      published_without_chapter: n(content.without_chapter),
      published_without_difficulty: n(content.without_difficulty),
      published_without_year: n(content.without_year),
    },
  };
}
