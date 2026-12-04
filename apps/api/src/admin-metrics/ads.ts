/**
 * GET /admin/ads: AdSense earnings for the site (ADMIN only, read-only), from the AdSense Management API v2.
 *
 * The AdSense API does not accept service accounts, so the API reads it as the AdSense account owner through an OAuth
 * refresh token (scope adsense.readonly) created once with scripts/adsense-oauth.mjs and stored in Secret Manager:
 *   ADSENSE_OAUTH_CLIENT_ID, ADSENSE_OAUTH_CLIENT_SECRET, ADSENSE_OAUTH_REFRESH_TOKEN
 * Until those are set the route answers `available: false` with a note instead of failing. Cached for 15 minutes per
 * instance: AdSense estimates refresh through the day but not by the second.
 */
import type { OpenAPIHono } from '@hono/zod-openapi';
import { AdminAdsSchema, type AdminAds } from '@projectx/contracts';
import { deps, send, type AppEnv, type Ctx } from '../lib/http';
import { defineRoute, type Guards } from '../routes/define';

export const ADSENSE_ACCOUNT = 'accounts/pub-2970121715798701';
const API = 'https://adsense.googleapis.com/v2';
const METRICS = ['ESTIMATED_EARNINGS', 'PAGE_VIEWS', 'IMPRESSIONS', 'CLICKS', 'PAGE_VIEWS_RPM'] as const;

type Totals = AdminAds['today'];
type Report = { headers?: { name: string; currencyCode?: string }[]; rows?: { cells: { value?: string }[] }[]; totals?: { cells: { value?: string }[] } };

let cache: { at: number; value: AdminAds } | null = null;

const ZERO: Totals = { earnings: 0, page_views: 0, impressions: 0, clicks: 0, page_rpm: 0 };
const num = (v: string | undefined) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const money = (v: string | undefined) => Math.round(num(v) * 100) / 100;

export function emptyAds(now: Date, note: string): AdminAds {
  return {
    generated_at: now.toISOString(), available: false, note, account: ADSENSE_ACCOUNT, currency: 'INR', sites: [],
    today: ZERO, yesterday: ZERO, month_to_date: ZERO, last_30_days: ZERO, daily: [],
  };
}

/** Cells of one row (or the totals row) in METRICS order, after any leading dimension cells. */
export function totalsFrom(cells: { value?: string }[] | undefined, dims = 0): Totals {
  const c = (cells ?? []).slice(dims);
  if (c.length < METRICS.length) return ZERO;
  return { earnings: money(c[0]?.value), page_views: Math.round(num(c[1]?.value)), impressions: Math.round(num(c[2]?.value)), clicks: Math.round(num(c[3]?.value)), page_rpm: money(c[4]?.value) };
}

async function accessToken(): Promise<string> {
  const body = new URLSearchParams({
    client_id: process.env['ADSENSE_OAUTH_CLIENT_ID'] ?? '',
    client_secret: process.env['ADSENSE_OAUTH_CLIENT_SECRET'] ?? '',
    refresh_token: process.env['ADSENSE_OAUTH_REFRESH_TOKEN'] ?? '',
    grant_type: 'refresh_token',
  });
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body, signal: AbortSignal.timeout(8000) });
  if (r.status === 400 || r.status === 401) throw new Error('TOKEN');
  if (!r.ok) throw new Error(`oauth ${r.status}`);
  return ((await r.json()) as { access_token: string }).access_token;
}

async function get<T>(token: string, path: string): Promise<T> {
  const r = await fetch(`${API}/${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
  if (r.status === 401 || r.status === 403) throw new Error('PERMISSION');
  if (!r.ok) throw new Error(`adsense ${r.status}`);
  return (await r.json()) as T;
}

const report = (token: string, range: string, dims: string[] = []) => {
  const q = new URLSearchParams({ dateRange: range, reportingTimeZone: 'ACCOUNT_TIME_ZONE' });
  for (const m of METRICS) q.append('metrics', m);
  for (const d of dims) q.append('dimensions', d);
  return get<Report>(token, `${ADSENSE_ACCOUNT}/reports:generate?${q.toString()}`);
};

export async function adsPerformance(now: Date): Promise<AdminAds> {
  if (!process.env['ADSENSE_OAUTH_REFRESH_TOKEN'] || !process.env['ADSENSE_OAUTH_CLIENT_ID']) {
    return emptyAds(now, 'AdSense is not connected yet. Run scripts/adsense-oauth.mjs once as the AdSense account owner and add the three ADSENSE_OAUTH_* secrets to the API service.');
  }
  if (cache && now.getTime() - cache.at < 15 * 60_000) return cache.value;
  try {
    const token = await accessToken();
    const [sites, today, yesterday, mtd, last30] = await Promise.all([
      get<{ sites?: { domain?: string; state?: string }[] }>(token, `${ADSENSE_ACCOUNT}/sites`),
      report(token, 'TODAY'),
      report(token, 'YESTERDAY'),
      report(token, 'MONTH_TO_DATE'),
      report(token, 'LAST_30_DAYS', ['DATE']),
    ]);
    const currency = last30.headers?.find((h) => h.currencyCode)?.currencyCode ?? 'INR';
    const value: AdminAds = {
      generated_at: now.toISOString(),
      available: true,
      note: null,
      account: ADSENSE_ACCOUNT,
      currency,
      sites: (sites.sites ?? []).map((s) => ({ domain: s.domain ?? '', state: s.state ?? 'STATE_UNSPECIFIED' })),
      today: totalsFrom(today.totals?.cells ?? today.rows?.[0]?.cells),
      yesterday: totalsFrom(yesterday.totals?.cells ?? yesterday.rows?.[0]?.cells),
      month_to_date: totalsFrom(mtd.totals?.cells ?? mtd.rows?.[0]?.cells),
      last_30_days: totalsFrom(last30.totals?.cells, 1),
      daily: (last30.rows ?? [])
        .map((r) => {
          const t = totalsFrom(r.cells, 1);
          return { day: r.cells[0]?.value ?? '', earnings: t.earnings, page_views: t.page_views, impressions: t.impressions, clicks: t.clicks };
        })
        .sort((a, b) => a.day.localeCompare(b.day)),
    };
    cache = { at: now.getTime(), value };
    return value;
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    return emptyAds(
      now,
      msg === 'TOKEN'
        ? 'The AdSense connection was refused (refresh token expired or revoked). Run scripts/adsense-oauth.mjs again.'
        : msg === 'PERMISSION'
          ? 'The connected Google account cannot read this AdSense account. Connect it as the AdSense account owner.'
          : 'AdSense is temporarily unavailable.',
    );
  }
}

export function registerAdminAds(app: OpenAPIHono<AppEnv>, g: Guards): void {
  const route = defineRoute({
    method: 'get', path: '/admin/ads', summary: 'AdSense earnings (estimated) and site approval state',
    tags: ['admin'], access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN', data: AdminAdsSchema,
  })(g);
  app.openapi(route, async (c: Ctx) => send(c, 200, await adsPerformance(deps(c).clock())));
}
