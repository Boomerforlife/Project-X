/**
 * In-memory cache of signed-out public GET responses (Supabase egress, 2026-12-14).
 *
 * Why: the API is served straight from Cloud Run, so the CDN headers it sets (s-maxage) are never used, and every web
 * render reads Postgres again. On 13 Dec 2026, 258 distinct chapter URLs were fetched 5,277 times (127 MB), which made
 * chapter pages about half of all API traffic. This cache answers those repeats from memory.
 *
 * What is cached: only GET requests under the given path prefixes, with no Authorization header and no
 * If-None-Match, whose response is a 200 JSON body marked `public` with an `s-maxage`. An entry lives for that
 * s-maxage, capped at `maxTtlMs`, so time-dependent lists keep their short lifetime. Content responses (s-maxage of
 * an hour or more) live `longTtlMs` (24 h since 2026-12-18: with 1 h most chapter pages were never asked for twice in
 * time, so the cache missed about half the time).
 *
 * Freshness: the content version (lib/content-version.ts) changes whenever public content may have changed (the API
 * uses Postgres's per-table write counters), so admin edits and the publishing jobs, which run in their own process,
 * are picked up within seconds on every instance. When it changes, or cannot be read, everything is dropped. `clear()` drops everything at once; the API calls it before purging the
 * web cache, so a page refetched right after an admin edit never gets the old copy from this instance.
 */
import type { MiddlewareHandler } from 'hono';
import type { Db } from '@projectx/db';
import type { AppEnv } from './http';
import type { ContentVersion } from './content-version';

/**
 * Tables that students' own activity writes to, and that no cached public response reads. Writes to them are left out
 * of the content fingerprint so ordinary use of the site does not empty the cache. Every other table in `public`
 * counts, so a table added later can only make the cache empty more often, never serve old content.
 */
export const ACTIVITY_TABLES = [
  'usage_counters', 'audit_log', 'analytics_daily', 'practice_sessions', 'attempts', 'user_chapter_stats',
  'daily_activity', 'user_family_status', 'mistakes', 'bookmarks', 'review_events', 'streaks', 'goals', 'profiles',
  'user_exam_preferences', 'user_exam_subjects', 'user_roles', 'study_plans', 'referrals', 'referral_codes',
  'billing_orders', 'billing_events', 'billing_entitlements', 'billing_full_paper_usage', 'billing_promo_redemptions',
  'billing_payment_links', 'ad_reward_claims', 'doubts', 'ai_runs', 'user_uploads', 'xp_events', 'user_xp', 'user_xp_weekly',
] as const;

/**
 * Total rows ever inserted, updated or deleted in the content tables, from Postgres's own statistics. Any write by any
 * process (the API, a publishing job, the SQL editor) changes it within about ten seconds of commit (Postgres flushes
 * table statistics at least that often); a statistics reset also changes it. The query returns one short number, so
 * reading it costs almost no egress.
 */
export function contentFingerprint(db: Db): Promise<string> {
  return db.withService(async (tx) => {
    const r = await tx.query<{ v: string }>(
      `select coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0)::text as v
         from pg_stat_user_tables
        where schemaname = 'public' and not (relname = any($1::text[]))`,
      [[...ACTIVITY_TABLES]],
    );
    return r.rows[0]?.v ?? '';
  });
}

export interface ResponseCacheOptions {
  /** Request paths that may be cached (e.g. `/api/v1/public/`). */
  prefixes: readonly string[];
  /** Upper bound on an entry's life, whatever its s-maxage says. */
  maxTtlMs: number;
  /**
   * Content responses (s-maxage of at least `longFromSMaxAgeSec`) live this long instead. Safe because the content
   * version empties the cache within seconds of any change; shorter s-maxage values (lists, search) keep their own.
   */
  longTtlMs?: number;
  longFromSMaxAgeSec?: number;
  /**
   * Exact paths that also live `longTtlMs` here although they send a short s-maxage: they are built from content
   * tables only, so the content version already drops them on any change. The header sent on is unchanged.
   */
  longPaths?: readonly string[];
  /** Total body bytes kept; the least recently used entries are dropped first. */
  maxBytes: number;
  /** Larger bodies are not kept. */
  maxEntryBytes: number;
  /** Changes whenever public content may have changed (lib/content-version.ts). null disables the cache. */
  version: ContentVersion;
  now?: () => number;
}

export interface ResponseCache {
  middleware: MiddlewareHandler<AppEnv>;
  /** Drop every entry. */
  clear(): void;
  stats(): { entries: number; bytes: number; hits: number; misses: number };
}

interface Entry {
  body: string;
  headers: [string, string][];
  expires: number;
  size: number;
}

/** Per-response headers that must not be replayed to another caller. */
const SKIP_HEADERS = new Set(['set-cookie', 'x-request-id', 'retry-after', 'date', 'content-length']);

/** Milliseconds an entry may live: s-maxage of a public response, capped; 0 when the response must not be shared. */
export function sharedTtlMs(
  cacheControl: string | null,
  maxTtlMs: number,
  long?: { ttlMs: number; fromSMaxAgeSec: number },
): number {
  if (!cacheControl) return 0;
  const cc = cacheControl.toLowerCase();
  if (!/(^|[\s,])public([\s,]|$)/.test(cc) || /no-store|private|no-cache/.test(cc)) return 0;
  const m = /(?:^|[\s,])s-maxage=(\d+)/.exec(cc);
  if (!m) return 0;
  const sMaxAge = Number(m[1]);
  if (long && sMaxAge >= long.fromSMaxAgeSec) return long.ttlMs;
  return Math.min(sMaxAge * 1000, maxTtlMs);
}

export function createResponseCache(opts: ResponseCacheOptions): ResponseCache {
  const now = opts.now ?? Date.now;
  const map = new Map<string, Entry>();
  let bytes = 0;
  let hits = 0;
  let misses = 0;
  /** Bumped on every clear, so a response computed before a clear is not stored after it. */
  let epoch = 0;
  let fp: string | null = null;
  const long = opts.longTtlMs ? { ttlMs: opts.longTtlMs, fromSMaxAgeSec: opts.longFromSMaxAgeSec ?? 3600 } : undefined;

  const clear = () => {
    map.clear();
    bytes = 0;
    epoch++;
  };
  const drop = (key: string) => {
    const e = map.get(key);
    if (!e) return;
    map.delete(key);
    bytes -= e.size;
  };

  /** True when the cache may be used; everything is dropped when the content version changes or cannot be read. */
  const ready = async (): Promise<boolean> => {
    const v = await opts.version.current();
    if (v !== fp) clear();
    fp = v;
    return v !== null;
  };

  const middleware: MiddlewareHandler<AppEnv> = async (c, next) => {
    const req = c.req;
    if (
      req.method !== 'GET' ||
      !opts.prefixes.some((p) => req.path.startsWith(p)) ||
      req.header('authorization') !== undefined ||
      req.header('if-none-match') !== undefined
    ) {
      return next();
    }
    if (!(await ready())) return next();

    const url = new URL(req.url);
    const key = url.pathname + url.search;
    const hit = map.get(key);
    if (hit && hit.expires > now()) {
      // Most recently used goes to the end of the Map's order.
      map.delete(key);
      map.set(key, hit);
      hits++;
      const headers = new Headers(hit.headers);
      headers.set('X-Api-Cache', 'HIT');
      return new Response(hit.body, { status: 200, headers });
    }
    if (hit) drop(key);
    misses++;

    const startEpoch = epoch;
    await next();
    const res = c.res;
    if (res.status !== 200 || res.headers.has('set-cookie')) return;
    if (!(res.headers.get('content-type') ?? '').includes('application/json')) return;
    let ttl = sharedTtlMs(res.headers.get('cache-control'), opts.maxTtlMs, long);
    if (ttl <= 0) return;
    if (long && opts.longPaths?.includes(url.pathname)) ttl = long.ttlMs;
    const body = await res.clone().text();
    const size = Buffer.byteLength(body);
    if (size > opts.maxEntryBytes || epoch !== startEpoch) return;
    const headers: [string, string][] = [];
    res.headers.forEach((v, k) => {
      if (!SKIP_HEADERS.has(k.toLowerCase())) headers.push([k, v]);
    });
    drop(key);
    map.set(key, { body, headers, expires: now() + ttl, size });
    bytes += size;
    while (bytes > opts.maxBytes) {
      const oldest = map.keys().next();
      if (oldest.done) break;
      drop(oldest.value);
    }
    try {
      res.headers.set('X-Api-Cache', 'MISS');
    } catch {
      // Immutable headers: the marker is only a debugging aid.
    }
  };

  return { middleware, clear, stats: () => ({ entries: map.size, bytes, hits, misses }) };
}
