/**
 * GET /admin/traffic: request volume, status classes, rate-limit (429) responses, latency and error-log counts per Cloud
 * Run service, from Cloud Monitoring (ADMIN only, read-only). Read with the API's own Cloud Run identity, which has
 * roles/monitoring.viewer. Recent error messages come from Cloud Logging and need roles/logging.viewer as well; without
 * it that part says so and the rest still works.
 *
 * Limits of the data: Cloud Run metrics carry no route, so there is no per-endpoint breakdown; days are IST days built
 * from 30-minute buckets (the newest half hour may be missing). Cached for five minutes per instance.
 */
import type { OpenAPIHono } from '@hono/zod-openapi';
import { AdminTrafficSchema, type AdminTraffic } from '@projectx/contracts';
import { deps, send, type AppEnv, type Ctx } from '../lib/http';
import { defineRoute, type Guards } from '../routes/define';

const DAYS = 14;
const STEP = 1800; // 30-minute buckets line up with IST (UTC+5:30) midnights
const IST_MS = 5.5 * 3_600_000;
const CACHE_MS = 5 * 60_000;

let cache: { at: number; value: AdminTraffic } | null = null;

type Point = { interval: { endTime: string }; value: { int64Value?: string; doubleValue?: number } };
type Series = { resource?: { labels?: Record<string, string> }; metric?: { labels?: Record<string, string> }; points?: Point[] };

const val = (p: Point) => Number(p.value.int64Value ?? p.value.doubleValue ?? 0);
/** IST calendar day of the bucket that ends at `endTime` (the bucket covers the half hour before it). */
export const istDay = (endTime: string) => new Date(Date.parse(endTime) - 1000 + IST_MS).toISOString().slice(0, 10);

export function emptyTraffic(now: Date, note: string): AdminTraffic {
  return { generated_at: now.toISOString(), available: false, note, services: [], daily: [], recent_errors: { available: false, note, items: [] } };
}

async function metadata(path: string): Promise<string> {
  const r = await fetch(`http://metadata.google.internal/computeMetadata/v1/${path}`, { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(2000) });
  if (!r.ok) throw new Error(`metadata ${r.status}`);
  return r.text();
}

async function series(project: string, token: string, end: Date, o: { filter: string; aligner: string; reducer: string; groupBy: string[]; period: number; seconds: number }): Promise<Series[]> {
  const q = new URLSearchParams({
    filter: o.filter,
    'interval.startTime': new Date(end.getTime() - o.seconds * 1000).toISOString(),
    'interval.endTime': end.toISOString(),
    'aggregation.alignmentPeriod': `${o.period}s`,
    'aggregation.perSeriesAligner': o.aligner,
    'aggregation.crossSeriesReducer': o.reducer,
  });
  for (const g of o.groupBy) q.append('aggregation.groupByFields', g);
  const r = await fetch(`https://monitoring.googleapis.com/v3/projects/${project}/timeSeries?${q.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (r.status === 403) throw new Error('PERMISSION');
  if (!r.ok) throw new Error(`monitoring ${r.status}`);
  return ((await r.json()) as { timeSeries?: Series[] }).timeSeries ?? [];
}

async function recentErrors(project: string, token: string, now: Date): Promise<AdminTraffic['recent_errors']> {
  try {
    const r = await fetch('https://logging.googleapis.com/v2/entries:list', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        resourceNames: [`projects/${project}`],
        filter: `resource.type="cloud_run_revision" AND severity>=ERROR AND timestamp>="${new Date(now.getTime() - 7 * 86_400_000).toISOString()}"`,
        orderBy: 'timestamp desc',
        pageSize: 15,
      }),
    });
    if (r.status === 403) {
      return { available: false, note: 'Error messages need the roles/logging.viewer role on the API service account. Counts above come from Cloud Monitoring and work without it.', items: [] };
    }
    if (!r.ok) return { available: false, note: `Cloud Logging answered ${r.status}.`, items: [] };
    type Entry = { timestamp: string; resource?: { labels?: Record<string, string> }; textPayload?: string; jsonPayload?: Record<string, unknown>; httpRequest?: { status?: number; requestMethod?: string } };
    const entries = ((await r.json()) as { entries?: Entry[] }).entries ?? [];
    const items = entries.map((e) => {
      const j = e.jsonPayload ?? {};
      const msg = e.textPayload ?? (typeof j['message'] === 'string' ? (j['message'] as string) : typeof j['msg'] === 'string' ? (j['msg'] as string) : e.httpRequest ? `HTTP ${e.httpRequest.status ?? ''} ${e.httpRequest.requestMethod ?? ''}` : JSON.stringify(j));
      return { at: e.timestamp, service: e.resource?.labels?.['service_name'] ?? 'unknown', message: msg.replace(/\s+/g, ' ').trim().slice(0, 300) };
    });
    return { available: true, note: null, items };
  } catch {
    return { available: false, note: 'Cloud Logging is temporarily unavailable.', items: [] };
  }
}

export async function gcpTraffic(now: Date): Promise<AdminTraffic> {
  if (!process.env['K_SERVICE']) return emptyTraffic(now, 'Traffic is only read when the API runs on Cloud Run.');
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  try {
    const [project, tokenJson] = await Promise.all([metadata('project/project-id'), metadata('instance/service-accounts/default/token')]);
    const token = (JSON.parse(tokenJson) as { access_token: string }).access_token;
    const end = new Date(Math.floor(now.getTime() / (STEP * 1000)) * STEP * 1000);
    const run = 'resource.type="cloud_run_revision"';
    const span = DAYS * 86_400 + STEP;
    const [byClass, limited, mean, p95, errLogs, lastHour, errors] = await Promise.all([
      series(project, token, end, { filter: `metric.type="run.googleapis.com/request_count" AND ${run}`, aligner: 'ALIGN_SUM', reducer: 'REDUCE_SUM', groupBy: ['resource.label.service_name', 'metric.label.response_code_class'], period: STEP, seconds: span }),
      series(project, token, end, { filter: `metric.type="run.googleapis.com/request_count" AND ${run} AND metric.label.response_code="429"`, aligner: 'ALIGN_SUM', reducer: 'REDUCE_SUM', groupBy: ['resource.label.service_name'], period: 7 * 86_400, seconds: 7 * 86_400 }),
      series(project, token, now, { filter: `metric.type="run.googleapis.com/request_latencies" AND ${run}`, aligner: 'ALIGN_DELTA', reducer: 'REDUCE_MEAN', groupBy: ['resource.label.service_name'], period: 86_400, seconds: 86_400 }),
      series(project, token, now, { filter: `metric.type="run.googleapis.com/request_latencies" AND ${run}`, aligner: 'ALIGN_DELTA', reducer: 'REDUCE_PERCENTILE_95', groupBy: ['resource.label.service_name'], period: 86_400, seconds: 86_400 }),
      series(project, token, end, { filter: `metric.type="logging.googleapis.com/log_entry_count" AND ${run} AND metric.label.severity="ERROR"`, aligner: 'ALIGN_SUM', reducer: 'REDUCE_SUM', groupBy: ['resource.label.service_name'], period: STEP, seconds: span }),
      series(project, token, now, { filter: `metric.type="run.googleapis.com/request_count" AND ${run}`, aligner: 'ALIGN_SUM', reducer: 'REDUCE_SUM', groupBy: ['resource.label.service_name'], period: 3600, seconds: 3600 }),
      recentErrors(project, token, now),
    ]);

    const today = istDay(new Date(now.getTime() + 1000).toISOString());
    const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const weekStart = new Date(Date.parse(`${today}T00:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10);
    const firstDay = new Date(Date.parse(`${today}T00:00:00Z`) - (DAYS - 1) * 86_400_000).toISOString().slice(0, 10);
    type Svc = AdminTraffic['services'][number];
    const svcs = new Map<string, Svc>();
    const daily = new Map<string, AdminTraffic['daily'][number]>();
    const svc = (name: string): Svc => {
      let s = svcs.get(name);
      if (!s) {
        s = { name, requests_today: 0, requests_yesterday: 0, requests_last_hour: 0, requests_7d: 0, status_7d: { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 }, rate_limited_7d: 0, mean_ms_24h: null, p95_ms_24h: null };
        svcs.set(name, s);
      }
      return s;
    };
    const dayRow = (dayKey: string, service: string) => {
      const k = `${dayKey}|${service}`;
      let r = daily.get(k);
      if (!r) {
        r = { day: dayKey, service, requests: 0, s4xx: 0, s5xx: 0, error_logs: 0 };
        daily.set(k, r);
      }
      return r;
    };
    for (const s of byClass) {
      const name = s.resource?.labels?.['service_name'] || 'unknown';
      const cls = s.metric?.labels?.['response_code_class'] ?? '';
      const entry = svc(name);
      for (const p of s.points ?? []) {
        const v = Math.round(val(p));
        const dk = istDay(p.interval.endTime);
        const row = dayRow(dk, name);
        row.requests += v;
        if (cls === '4xx') row.s4xx += v;
        if (cls === '5xx') row.s5xx += v;
        if (dk === today) entry.requests_today += v;
        if (dk === yesterday) entry.requests_yesterday += v;
        if (dk >= weekStart) {
          entry.requests_7d += v;
          const key = `s${cls}` as keyof Svc['status_7d'];
          if (key in entry.status_7d) entry.status_7d[key] += v;
        }
      }
    }
    for (const s of errLogs) {
      const name = s.resource?.labels?.['service_name'] || 'unknown';
      for (const p of s.points ?? []) dayRow(istDay(p.interval.endTime), name).error_logs += Math.round(val(p));
    }
    for (const s of limited) svc(s.resource?.labels?.['service_name'] || 'unknown').rate_limited_7d = (s.points ?? []).reduce((a, p) => a + Math.round(val(p)), 0);
    for (const s of lastHour) svc(s.resource?.labels?.['service_name'] || 'unknown').requests_last_hour = (s.points ?? []).reduce((a, p) => a + Math.round(val(p)), 0);
    const ms = (v: number) => Math.round(v * 10) / 10;
    for (const s of mean) {
      const p = s.points?.[0];
      if (p) svc(s.resource?.labels?.['service_name'] || 'unknown').mean_ms_24h = ms(val(p));
    }
    for (const s of p95) {
      const p = s.points?.[0];
      if (p) svc(s.resource?.labels?.['service_name'] || 'unknown').p95_ms_24h = ms(val(p));
    }
    const value: AdminTraffic = {
      generated_at: now.toISOString(),
      available: true,
      note: null,
      services: [...svcs.values()].filter((s) => s.name !== 'unknown').sort((a, b) => a.name.localeCompare(b.name)),
      daily: [...daily.values()].filter((r) => r.service !== 'unknown' && r.day >= firstDay).sort((a, b) => a.day.localeCompare(b.day) || a.service.localeCompare(b.service)),
      recent_errors: errors,
    };
    cache = { at: Date.now(), value };
    return value;
  } catch (e) {
    const note = e instanceof Error && e.message === 'PERMISSION' ? 'The API service account needs roles/monitoring.viewer to read traffic.' : 'Cloud Monitoring is temporarily unavailable.';
    return emptyTraffic(now, note);
  }
}

export function registerAdminTraffic(app: OpenAPIHono<AppEnv>, g: Guards): void {
  const route = defineRoute({
    method: 'get', path: '/admin/traffic', summary: 'Request volume, status codes, 429s, latency and error logs per Cloud Run service',
    tags: ['admin'], access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN', data: AdminTrafficSchema,
  })(g);
  app.openapi(route, async (c: Ctx) => send(c, 200, await gcpTraffic(deps(c).clock())));
}
