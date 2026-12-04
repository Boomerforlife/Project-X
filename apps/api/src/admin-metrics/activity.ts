/**
 * GET /admin/activity: a newest-first feed of platform events for the admin dashboard (ADMIN only, read-only),
 * paginated with a `before` timestamp cursor. Students appear only as an anonymous tag (S-xxxxx, a hash of the account
 * id) so the same person can be followed across events without showing a name, email or id.
 *
 * Sign-ins: only each account's latest sign-in is stored (auth.users.last_sign_in_at), so the feed shows that one
 * event per account; earlier sign-ins are not recorded anywhere.
 */
import type { OpenAPIHono } from '@hono/zod-openapi';
import { AdminActivityQuery, AdminActivitySchema, type AdminActivity } from '@projectx/contracts';
import { deps, send, valid, type AppEnv, type Ctx } from '../lib/http';
import { defineRoute, type Guards } from '../routes/define';
import { peopleSql } from './insights';

type Row = { at: string | Date; kind: AdminActivity['items'][number]['kind']; who: string | null; detail: string | null };

export function registerAdminActivity(app: OpenAPIHono<AppEnv>, g: Guards): void {
  const route = defineRoute({
    method: 'get', path: '/admin/activity', summary: 'Recent platform activity (anonymous tags, newest first)',
    tags: ['admin'], access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN', request: { query: AdminActivityQuery }, data: AdminActivitySchema,
  })(g);

  app.openapi(route, async (c: Ctx) => {
    const q = valid(c, 'query', AdminActivityQuery);
    const d = deps(c);
    const before = q.before ? new Date(q.before) : d.clock();
    const P = peopleSql(q.exclude_staff === 'true');
    const data = await d.db.withService(async (tx) => {
      const caps = (
        await tx.query<{ signin: boolean; identities: boolean }>(
          `select exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'last_sign_in_at') as signin,
                  to_regclass('auth.identities') is not null as identities`,
        )
      ).rows[0] ?? { signin: false, identities: false };
      const tag = (col: string) => `'S-' || left(md5(${col}::text), 5)`;
      const provider = caps.identities
        ? `(select string_agg(distinct initcap(i.provider), ' + ') from auth.identities i where i.user_id = u.id)`
        : 'null';
      const parts = [
        `select u.created_at as at, 'signup' as kind, ${tag('u.id')} as who,
                coalesce('Signed up with ' || ${provider}, 'Signed up') as detail
           from auth.users u where u.id in ${P} and u.created_at < $1`,
        caps.signin
          ? `select u.last_sign_in_at, 'last_sign_in', ${tag('u.id')}, 'Latest sign-in (earlier ones are not recorded)'
               from auth.users u where u.id in ${P} and u.last_sign_in_at < $1 and u.last_sign_in_at > u.created_at + interval '2 minutes'`
          : null,
        `select s.created_at, 'paper_started', ${tag('s.user_id')}, 'Started ' || coalesce(p.title, 'a full paper') ||
                case when s.ui_mode = 'test' then ' (timed)' else '' end
           from public.practice_sessions s left join public.exam_papers p on p.id = s.paper_id
          where s.paper_id is not null and s.user_id in ${P} and s.created_at < $1`,
        `select s.completed_at, 'paper_submitted', ${tag('s.user_id')}, 'Submitted ' || coalesce(p.title, 'a full paper') ||
                ' · ' || s.correct_count || ' correct of ' || s.attempted_count || ' answered'
           from public.practice_sessions s left join public.exam_papers p on p.id = s.paper_id
          where s.paper_id is not null and s.status = 'COMPLETED' and s.user_id in ${P} and s.completed_at < $1`,
        `select o.paid_at, 'order_paid', ${tag('o.user_id')}, 'Paid ₹' || to_char(o.amount_paise / 100.0, 'FM999G999D00') || ' · ' || o.plan_code
           from public.billing_orders o where o.user_id in ${P} and o.paid_at < $1`,
        `select o.failed_at, 'order_failed', ${tag('o.user_id')}, 'Payment failed · ' || o.plan_code
           from public.billing_orders o where o.user_id in ${P} and o.failed_at < $1`,
        `select e.created_at, 'plus_started', ${tag('e.user_id')},
                'Plus until ' || to_char((e.ends_at at time zone 'Asia/Kolkata')::date, 'DD Mon YYYY') || ' · ' ||
                case e.source::text when 'PURCHASE' then 'purchase' when 'PROMO' then 'promo code' else 'support grant' end
           from public.billing_entitlements e where e.user_id in ${P} and e.created_at < $1`,
        `select d.created_at, 'report', null, 'Question report: ' || substring(d.body from '^\\[REPORT:([^\\]]{1,40})\\]')
           from public.doubts d where d.body like '[REPORT:%' and d.created_at < $1`,
      ].filter(Boolean);
      const rows = (
        await tx.query<Row>(
          `select * from (${parts.join(' union all ')}) x where x.at is not null order by x.at desc limit $2`,
          [before.toISOString(), q.limit + 1],
        )
      ).rows;
      const page = rows.slice(0, q.limit).map((r) => ({
        at: new Date(r.at).toISOString(),
        kind: r.kind,
        who: r.who,
        detail: r.detail ?? '',
      }));
      const result: AdminActivity = { items: page, next_before: rows.length > q.limit ? (page.at(-1)?.at ?? null) : null };
      return result;
    });
    return send(c, 200, data);
  });
}
