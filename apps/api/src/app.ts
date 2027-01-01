import { OpenAPIHono } from '@hono/zod-openapi';
import { bodyLimit } from 'hono/body-limit';
import type { AppDeps } from './deps';
import type { AppEnv } from './lib/http';
import { corsMiddleware, errorResponse, onError, onNotFound, requestContext } from './middleware/core';
import { createRoleResolver } from './middleware/guards';
import { createSqlStore } from './repositories/sql/store';
import { registerAdminMetrics } from './admin-metrics/routes';
import { registerAdminLimits } from './admin-metrics/limits';
import { registerAdminSearch } from './admin-metrics/search';
import { registerAdminAds } from './admin-metrics/ads';
import { registerAdminInsights } from './admin-metrics/insights';
import { registerAdminActivity } from './admin-metrics/activity';
import { registerAdminTraffic } from './admin-metrics/traffic';
import { registerAnalytics } from './analytics/routes';
import { registerBilling } from './billing/routes';
import { registerClassify } from './classify/routes';
import { registerEntitlements } from './entitlements/routes';
import { registerRewards } from './rewards/routes';
import { registerReferrals } from './referrals/routes';
import { registerXp } from './xp/routes';
import { registerPlans } from './plans/routes';
import { registerProblems } from './problems/routes';
import { registerCuet } from './cuet/routes';
import { registerAdminRoutes } from './routes/admin/index';
import { registerPublic, registerSystem } from './routes/public';
import { contentFingerprint, createResponseCache } from './lib/response-cache';
import { createContentVersion } from './lib/content-version';
import { createContentCache } from './repositories/sql/content-cache';
import { registerPatterns } from './patterns/routes';
import { registerPractice, registerStudent } from './routes/student';

/** Largest JSON body any route accepts (admin content edits are the biggest, well under this). */
export const JSON_BODY_LIMIT = 1024 * 1024;

export function createApp(baseDeps: AppDeps): OpenAPIHono<AppEnv> {
  // "Has public content changed?" read from Postgres's write counters at most every 10 s (lib/content-version.ts).
  const version =
    baseDeps.config.APP_ENV === 'test'
      ? null
      : createContentVersion({
          fingerprint: () => contentFingerprint(baseDeps.db),
          checkEveryMs: 10_000,
          onError: (e) => baseDeps.logger.warn('content version unavailable; API caches fall back', { error: String(e) }),
        });
  // Signed-out public reads answered from memory outside tests (Supabase egress, 2026-12-14; see lib/response-cache.ts).
  const responseCache = version
    ? createResponseCache({
        prefixes: ['/api/v1/public/', '/api/v1/taxonomy/', '/api/v1/patterns'],
        maxTtlMs: 60 * 60_000,
        longTtlMs: 24 * 60 * 60_000,
        longFromSMaxAgeSec: 3600,
        // Lists built from content tables only: re-read every 5 minutes, they were about 15% of egress (2026-12-29).
        longPaths: ['/api/v1/public/papers', '/api/v1/public/sitemap/questions'],
        maxBytes: 96 * 1024 * 1024,
        maxEntryBytes: 2 * 1024 * 1024,
        version,
      })
    : null;
  // Question content read by id (practice sessions), kept while the content version is unchanged.
  const contentCache = version
    ? createContentCache({ version, ttlMs: 24 * 60 * 60_000, maxBytes: 24 * 1024 * 1024 })
    : undefined;
  // Every web-cache purge (admin edits) first empties this instance's caches, so the page the web refetches is new.
  const deps: AppDeps = responseCache
    ? { ...baseDeps, cache: { purgeTags: (tags) => (responseCache.clear(), contentCache?.clear(), baseDeps.cache.purgeTags(tags)) } }
    : baseDeps;
  // Taxonomy + chapter counts cached outside tests (Supabase egress): 24 h while the content version is unchanged,
  // 5 minutes while it is unknown.
  const store =
    deps.store ??
    createSqlStore(deps.db, {
      taxonomyCacheMs: deps.config.APP_ENV === 'test' ? 0 : 5 * 60_000,
      ...(version ? { taxonomyVersion: { peek: version.peek, ttlMs: 24 * 60 * 60_000 } } : {}),
      ...(contentCache ? { contentCache } : {}),
    });
  const root = new OpenAPIHono<AppEnv>();
  root.use('*', requestContext(deps, store));
  root.use('*', corsMiddleware(deps));
  // Global request-body cap for JSON routes (Cloud Run alone allows 32 MB). /uploads streams raw images with its own
  // 5 MiB check and the Razorpay webhook caps itself at 256 KB, both below or outside this limit.
  const capped = bodyLimit({ maxSize: JSON_BODY_LIMIT, onError: (c) => errorResponse(c as never, 'PAYLOAD_TOO_LARGE', 413, 'Request body too large') });
  root.use('/api/v1/*', (c, next) => (c.req.path === '/api/v1/uploads' ? next() : capped(c, next)));
  // Refresh the content version before any route opens a transaction, so the taxonomy cache's peek() is current.
  if (version) {
    root.use('/api/v1/*', async (_c, next) => {
      await version.current();
      return next();
    });
  }
  // Inside CORS and the request context, so cached answers still get fresh CORS, request-id and security headers.
  if (responseCache) root.use('/api/v1/*', responseCache.middleware);

  const v1 = new OpenAPIHono<AppEnv>({
    defaultHook: (result, c) => {
      if (result.success) return undefined;
      const issues = result.error.issues.map((i) => ({
        path: [result.target === 'json' ? 'body' : result.target, ...i.path.map(String)].join('.'),
        message: i.message,
      }));
      return errorResponse(c, 'VALIDATION_ERROR', 400, 'Request validation failed', issues);
    },
  });
  v1.openAPIRegistry.registerComponent('securitySchemes', 'Bearer', { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' });
  v1.onError(onError);

  const guards = { resolveRoles: createRoleResolver(store, deps.clock) };
  let doc: unknown;
  const getDoc = () =>
    (doc ??= v1.getOpenAPI31Document({
      openapi: '3.1.0',
      info: {
        title: 'ProjectX API',
        version: deps.config.API_VERSION,
        description: 'JEE/NEET question bank and practice API. Envelope: { data, meta? } | { error }. See docs/API_CONTRACTS.md.',
      },
      servers: [{ url: '/api/v1' }],
    }));
  registerSystem(v1, guards, getDoc);
  registerPublic(v1, guards);
  registerPractice(v1, guards);
  registerStudent(v1, guards);
  registerAdminRoutes(v1, guards);
  registerBilling(v1, guards);
  registerAnalytics(v1, guards);
  registerAdminMetrics(v1, guards);
  registerAdminLimits(v1, guards);
  registerAdminSearch(v1, guards);
  registerAdminAds(v1, guards);
  registerAdminInsights(v1, guards);
  registerAdminActivity(v1, guards);
  registerAdminTraffic(v1, guards);
  registerProblems(v1, guards);
  registerCuet(v1, guards);
  registerPlans(v1, guards);
  registerPatterns(v1, guards);
  registerEntitlements(v1, guards);
  registerRewards(v1, guards);
  registerReferrals(v1, guards);
  registerXp(v1, guards);
  registerClassify(v1, guards);

  root.route('/api/v1', v1);
  root.onError(onError);
  root.notFound(onNotFound);
  return root;
}
