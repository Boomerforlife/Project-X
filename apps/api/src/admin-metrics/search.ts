/**
 * GET /admin/search: Google Search performance for the site (ADMIN only, read-only), from the Search Console API.
 * The API reads it with its own Cloud Run identity (metadata-server token with the webmasters.readonly scope), so the
 * service account must be added as a user (Restricted is enough) on the Search Console property, and the Search Console
 * API must be enabled on the project. Until then the route says so instead of failing. Cached for an hour per instance:
 * Search Console data only updates once a day and lags 2-3 days.
 */
import type { OpenAPIHono } from '@hono/zod-openapi';
import { AdminSearchSchema, type AdminSearch } from '@projectx/contracts';
import { deps, send, type AppEnv, type Ctx } from '../lib/http';
import { defineRoute, type Guards } from '../routes/define';

export const SEARCH_PROPERTY = 'sc-domain:tabbyprep.in';
const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const DAYS = 28;

let cache: { at: number; value: AdminSearch } | null = null;

type Row = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const round = (n: number, p = 3) => Math.round(n * 10 ** p) / 10 ** p;

export function emptySearch(now: Date, note: string, sa: string | null): AdminSearch {
  const end = new Date(now.getTime() - 2 * 86_400_000);
  const start = new Date(end.getTime() - (DAYS - 1) * 86_400_000);
  return {
    generated_at: now.toISOString(), available: false, note, property: SEARCH_PROPERTY, service_account: sa,
    range: { start: ymd(start), end: ymd(end) },
    totals: { clicks: 0, impressions: 0, ctr: 0, position: 0 },
    daily: [], queries: [], pages: [], devices: [], countries: [],
  };
}

async function metadata(path: string): Promise<string> {
  const r = await fetch(`http://metadata.google.internal/computeMetadata/v1/${path}`, { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(2000) });
  if (!r.ok) throw new Error(`metadata ${r.status}`);
  return r.text();
}

async function query(token: string, body: Record<string, unknown>): Promise<Row[]> {
  const url = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SEARCH_PROPERTY)}/searchAnalytics/query`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (r.status === 403 || r.status === 401) throw new Error('PERMISSION');
  if (!r.ok) throw new Error(`searchconsole ${r.status}`);
  return ((await r.json()) as { rows?: Row[] }).rows ?? [];
}

const toRow = (r: Row) => ({ key: r.keys?.[0] ?? '', clicks: Math.round(r.clicks), impressions: Math.round(r.impressions), ctr: round(r.ctr), position: round(r.position, 1) });

export async function searchPerformance(now: Date): Promise<AdminSearch> {
  if (!process.env['K_SERVICE']) return emptySearch(now, 'Search Console data is only read when the API runs on Cloud Run.', null);
  if (cache && now.getTime() - cache.at < 60 * 60_000) return cache.value;
  let sa: string | null = null;
  try {
    sa = await metadata('instance/service-accounts/default/email');
    const token = (JSON.parse(await metadata(`instance/service-accounts/default/token?scopes=${encodeURIComponent(SCOPE)}`)) as { access_token: string }).access_token;
    const base = emptySearch(now, '', sa);
    const range = { startDate: base.range.start, endDate: base.range.end };
    const [daily, queries, pages, devices, countries, total] = await Promise.all([
      query(token, { ...range, dimensions: ['date'], rowLimit: DAYS + 5 }),
      query(token, { ...range, dimensions: ['query'], rowLimit: 25 }),
      query(token, { ...range, dimensions: ['page'], rowLimit: 25 }),
      query(token, { ...range, dimensions: ['device'], rowLimit: 5 }),
      query(token, { ...range, dimensions: ['country'], rowLimit: 10 }),
      query(token, { ...range, rowLimit: 1 }),
    ]);
    const t = total[0];
    const value: AdminSearch = {
      ...base,
      available: true,
      note: null,
      totals: t ? { clicks: Math.round(t.clicks), impressions: Math.round(t.impressions), ctr: round(t.ctr), position: round(t.position, 1) } : base.totals,
      daily: daily.map((r) => ({ day: r.keys?.[0] ?? '', clicks: Math.round(r.clicks), impressions: Math.round(r.impressions) })).sort((a, b) => a.day.localeCompare(b.day)),
      queries: queries.map(toRow),
      pages: pages.map((r) => ({ ...toRow(r), key: (r.keys?.[0] ?? '').replace(/^https?:\/\/(www\.)?tabbyprep\.in/, '') || '/' })),
      devices: devices.map(toRow),
      countries: countries.map(toRow),
    };
    cache = { at: now.getTime(), value };
    return value;
  } catch (e) {
    const permission = e instanceof Error && e.message === 'PERMISSION';
    return emptySearch(
      now,
      permission
        ? `Add ${sa ?? 'the API service account'} as a user (Restricted) on the Search Console property ${SEARCH_PROPERTY}.`
        : 'Search Console is temporarily unavailable.',
      sa,
    );
  }
}

export function registerAdminSearch(app: OpenAPIHono<AppEnv>, g: Guards): void {
  const route = defineRoute({
    method: 'get', path: '/admin/search', summary: 'Google Search performance (Search Console, last 28 days)',
    tags: ['admin'], access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN', data: AdminSearchSchema,
  })(g);
  app.openapi(route, async (c: Ctx) => send(c, 200, await searchPerformance(deps(c).clock())));
}
