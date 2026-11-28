/**
 * GET /admin/limits: usage against the plan limits of each service (ADMIN only, read-only).
 * - Supabase (Free plan): database size and MAU from Postgres; egress is the API's own estimate (lib/db-meter.ts)
 *   because Supabase has no public usage API. The page links to the official dashboard for the exact figure.
 * - Google Cloud: Cloud Run requests / instance time and bucket sizes from Cloud Monitoring, read with the service's
 *   own identity (metadata server). Needs roles/monitoring.viewer on the API service account; without it the panel
 *   says so instead of failing.
 */
import type { OpenAPIHono } from '@hono/zod-openapi';
import { AdminLimitsSchema, type AdminLimits } from '@projectx/contracts';
import { DB_READ_METRIC } from '../lib/db-meter';
import { deps, send, type AppEnv, type Ctx } from '../lib/http';
import { defineRoute, type Guards } from '../routes/define';

const MB = 1024 * 1024;
const GB = 1024 * MB;
/** Supabase Free plan quotas (supabase.com/pricing, checked 2026-11-28). */
export const SUPABASE_FREE = { dbBytes: 500 * MB, egressBytes: 5 * GB, mau: 50_000 } as const;
/** The organisation's billing cycle starts on the 13th (Supabase usage page: "13 Nov 2026 - 13 Dec 2026"). */
export const SUPABASE_CYCLE_DAY = 13;
const CLOUD_RUN_FREE = { requests: 2_000_000, vcpuSeconds: 180_000 } as const;

export function cycleBounds(now: Date, day = SUPABASE_CYCLE_DAY): { start: Date; end: Date } {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const start = now.getUTCDate() >= day ? new Date(Date.UTC(y, m, day)) : new Date(Date.UTC(y, m - 1, day));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, day));
  return { start, end };
}

type Gcp = AdminLimits['gcp'];
let gcpCache: { at: number; value: Gcp } | null = null;

async function metadata(path: string): Promise<string> {
  const r = await fetch(`http://metadata.google.internal/computeMetadata/v1/${path}`, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(2000),
  });
  if (!r.ok) throw new Error(`metadata ${r.status}`);
  return r.text();
}

type Point = { interval: { endTime: string }; value: { int64Value?: string; doubleValue?: number } };
type Series = { resource?: { labels?: Record<string, string> }; points?: Point[] };

async function series(project: string, token: string, filter: string, aligner: string, periodSec: number, groupBy: string, days = 30): Promise<Series[]> {
  const end = new Date();
  const start = new Date(end.getTime() - days * 86_400_000);
  const q = new URLSearchParams({
    filter,
    'interval.startTime': start.toISOString(),
    'interval.endTime': end.toISOString(),
    'aggregation.alignmentPeriod': `${periodSec}s`,
    'aggregation.perSeriesAligner': aligner,
    'aggregation.crossSeriesReducer': 'REDUCE_SUM',
    'aggregation.groupByFields': groupBy,
  });
  const r = await fetch(`https://monitoring.googleapis.com/v3/projects/${project}/timeSeries?${q.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (r.status === 403) throw new Error('PERMISSION');
  if (!r.ok) throw new Error(`monitoring ${r.status}`);
  return ((await r.json()) as { timeSeries?: Series[] }).timeSeries ?? [];
}

const val = (p: Point | undefined) => (p ? Number(p.value.int64Value ?? p.value.doubleValue ?? 0) : 0);

async function gcpUsage(): Promise<Gcp> {
  const base = {
    services: [] as Gcp['services'],
    buckets: [] as Gcp['buckets'],
    free_requests_per_month: CLOUD_RUN_FREE.requests,
    free_vcpu_seconds_per_month: CLOUD_RUN_FREE.vcpuSeconds,
  };
  if (!process.env['K_SERVICE']) return { ...base, available: false, note: 'Google Cloud usage is only read when the API runs on Cloud Run.' };
  if (gcpCache && Date.now() - gcpCache.at < 10 * 60_000) return gcpCache.value;
  try {
    const [project, tokenJson] = await Promise.all([metadata('project/project-id'), metadata('instance/service-accounts/default/token')]);
    const token = (JSON.parse(tokenJson) as { access_token: string }).access_token;
    const run = 'resource.type="cloud_run_revision"';
    const [daily, inst, buckets] = await Promise.all([
      series(project, token, `metric.type="run.googleapis.com/request_count" AND ${run}`, 'ALIGN_SUM', 86_400, 'resource.label.service_name'),
      series(project, token, `metric.type="run.googleapis.com/container/billable_instance_time" AND ${run}`, 'ALIGN_SUM', 30 * 86_400, 'resource.label.service_name'),
      series(project, token, 'metric.type="storage.googleapis.com/storage/total_bytes"', 'ALIGN_MEAN', 86_400, 'resource.label.bucket_name', 2),
    ]);
    const services = daily.map((s) => {
      const name = s.resource?.labels?.['service_name'] ?? 'unknown';
      const pts = (s.points ?? []).map((p) => ({ day: p.interval.endTime.slice(0, 10), count: Math.round(val(p)) })).reverse();
      const instS = (inst.find((x) => x.resource?.labels?.['service_name'] === name)?.points ?? []).reduce((a, p) => a + val(p), 0);
      return { name, requests_30d: pts.reduce((a, p) => a + p.count, 0), instance_seconds_30d: Math.round(instS), daily_requests: pts };
    });
    const bucketList = buckets
      .map((b) => ({ name: b.resource?.labels?.['bucket_name'] ?? 'unknown', bytes: Math.round(val(b.points?.[0])) }))
      .sort((a, b) => b.bytes - a.bytes);
    const value: Gcp = { ...base, available: true, note: null, services, buckets: bucketList };
    gcpCache = { at: Date.now(), value };
    return value;
  } catch (e) {
    const note =
      e instanceof Error && e.message === 'PERMISSION'
        ? 'The API service account needs roles/monitoring.viewer to read Google Cloud usage.'
        : 'Google Cloud usage is temporarily unavailable.';
    return { ...base, available: false, note };
  }
}

export function registerAdminLimits(app: OpenAPIHono<AppEnv>, g: Guards): void {
  const route = defineRoute({
    method: 'get', path: '/admin/limits', summary: 'Service usage against plan limits (Supabase, Cloud Run, Cloud Storage)',
    tags: ['admin'], access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN', data: AdminLimitsSchema,
  })(g);
  app.openapi(route, async (c: Ctx) => {
    const d = deps(c);
    const now = d.clock();
    const { start, end } = cycleBounds(now);
    const [sb, gcp] = await Promise.all([
      d.db.withService(async (tx) => {
        const one = async (sql: string, p: unknown[] = []) => (await tx.query<Record<string, unknown>>(sql, p)).rows[0] ?? {};
        const caps = await one(`select to_regclass('auth.sessions') is not null as sessions,
          exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'last_sign_in_at') as signin`);
        const size = await one(`select pg_database_size(current_database())::text as n`);
        const mau = await one(
          `select greatest(
             ${caps.signin ? `(select count(*) from auth.users where last_sign_in_at >= $1::timestamptz)` : '0'},
             ${caps.sessions ? `(select count(distinct user_id) from auth.sessions where coalesce(refreshed_at, updated_at, created_at) >= $1::timestamptz)` : '0'},
             (select count(distinct user_id) from public.attempts where created_at >= $1::timestamptz)
           )::text as n`,
          [start.toISOString()],
        );
        const daily = (
          await tx.query<{ day: string; bytes: string }>(
            `select to_char(day, 'YYYY-MM-DD') as day, value::text as bytes from public.usage_counters
              where metric = $1 and day >= ($2::timestamptz at time zone 'Asia/Kolkata')::date order by day`,
            [DB_READ_METRIC, start.toISOString()],
          )
        ).rows.map((r) => ({ day: r.day, bytes: Number(r.bytes) }));
        return { size: Number(size.n ?? 0), mau: Number(mau.n ?? 0), daily };
      }),
      gcpUsage(),
    ]);
    const data: AdminLimits = {
      generated_at: now.toISOString(),
      supabase: {
        plan: 'Free',
        cycle_start: start.toISOString().slice(0, 10),
        cycle_end: end.toISOString().slice(0, 10),
        db_size_bytes: sb.size,
        db_limit_bytes: SUPABASE_FREE.dbBytes,
        mau: sb.mau,
        mau_limit: SUPABASE_FREE.mau,
        egress_limit_bytes: SUPABASE_FREE.egressBytes,
        read_bytes_est_cycle: sb.daily.reduce((a, r) => a + r.bytes, 0),
        read_bytes_est_daily: sb.daily,
        dashboard_url: 'https://supabase.com/dashboard/org/hzmepzbqbpvbpjfswntg/usage',
      },
      gcp,
    };
    return send(c, 200, data);
  });
}
