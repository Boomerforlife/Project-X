import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { createContentVersion } from '../src/lib/content-version';
import { createResponseCache, sharedTtlMs } from '../src/lib/response-cache';

const CONTENT = 'public, max-age=60, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400';
const LIST = 'public, max-age=0, s-maxage=300, stale-while-revalidate=600';

function setup(over: { maxBytes?: number; maxEntryBytes?: number; longTtlMs?: number; longPaths?: string[] } = {}) {
  let t = 1_000_000;
  let fp = 'v1';
  let fpFails = false;
  let fpReads = 0;
  const calls: Record<string, number> = {};
  const cache = createResponseCache({
    prefixes: ['/api/v1/public/'],
    maxTtlMs: 3_600_000,
    maxBytes: over.maxBytes ?? 1_000_000,
    maxEntryBytes: over.maxEntryBytes ?? 100_000,
    ...(over.longTtlMs ? { longTtlMs: over.longTtlMs, longFromSMaxAgeSec: 3600 } : {}),
    ...(over.longPaths ? { longPaths: over.longPaths } : {}),
    version: createContentVersion({
      checkEveryMs: 10_000,
      fingerprint: async () => {
        fpReads++;
        if (fpFails) throw new Error('db down');
        return fp;
      },
      now: () => t,
    }),
    now: () => t,
  });
  const app = new Hono();
  // Outer middleware, like requestContext/CORS: must still run on cached answers.
  app.use('*', async (c, next) => {
    await next();
    c.res.headers.set('X-Request-Id', 'req-' + Math.random());
  });
  app.use('/api/v1/*', cache.middleware);
  const count = (k: string) => (calls[k] = (calls[k] ?? 0) + 1);
  app.get('/api/v1/public/chapters/:slug', (c) => {
    const n = count('chapter');
    const res = c.json({ data: { slug: c.req.param('slug'), q: c.req.query('page') ?? null, n } });
    res.headers.set('Cache-Control', CONTENT);
    res.headers.set('Cache-Tag', 'chslug-' + c.req.param('slug'));
    return res;
  });
  app.get('/api/v1/public/papers', (c) => {
    const res = c.json({ data: count('papers') });
    res.headers.set('Cache-Control', LIST);
    return res;
  });
  app.get('/api/v1/public/private', (c) => {
    const res = c.json({ data: count('private') });
    res.headers.set('Cache-Control', 'private, no-store');
    return res;
  });
  app.get('/api/v1/public/missing', (c) => {
    const res = c.json({ error: count('missing') }, 404);
    res.headers.set('Cache-Control', 'public, max-age=30, s-maxage=300');
    return res;
  });
  app.get('/api/v1/public/big', (c) => {
    const res = c.json({ data: 'x'.repeat(500), n: count('big') });
    res.headers.set('Cache-Control', CONTENT);
    return res;
  });
  app.get('/api/v1/users/me', (c) => {
    const res = c.json({ data: count('me') });
    res.headers.set('Cache-Control', CONTENT);
    return res;
  });
  const get = async (path: string, headers?: Record<string, string>) => {
    const r = await app.request(path, { headers });
    return { status: r.status, body: (await r.json()) as { data: unknown }, headers: r.headers };
  };
  return {
    cache,
    get,
    calls,
    tick: (ms: number) => (t += ms),
    setFp: (v: string) => (fp = v),
    failFp: (v: boolean) => (fpFails = v),
    fpReads: () => fpReads,
  };
}

describe('sharedTtlMs', () => {
  it('uses s-maxage of public responses, capped', () => {
    expect(sharedTtlMs(CONTENT, 3_600_000)).toBe(3_600_000);
    expect(sharedTtlMs(LIST, 3_600_000)).toBe(300_000);
    expect(sharedTtlMs('public, max-age=300, s-maxage=86400', 3_600_000)).toBe(3_600_000);
  });
  it('gives content responses the long lifetime and keeps short lists short', () => {
    const long = { ttlMs: 86_400_000, fromSMaxAgeSec: 3600 };
    expect(sharedTtlMs(CONTENT, 3_600_000, long)).toBe(86_400_000);
    expect(sharedTtlMs('public, max-age=300, s-maxage=86400', 3_600_000, long)).toBe(86_400_000);
    expect(sharedTtlMs(LIST, 3_600_000, long)).toBe(300_000);
    expect(sharedTtlMs('private, no-store', 3_600_000, long)).toBe(0);
  });
  it('refuses anything not meant for shared caches', () => {
    expect(sharedTtlMs(null, 1000)).toBe(0);
    expect(sharedTtlMs('private, no-store', 1000)).toBe(0);
    expect(sharedTtlMs('no-store', 1000)).toBe(0);
    expect(sharedTtlMs('private, max-age=300', 1000)).toBe(0);
    expect(sharedTtlMs('public, max-age=60', 1000)).toBe(0);
  });
});

describe('response cache', () => {
  it('answers repeats from memory with the same body and headers, and outer middleware still runs', async () => {
    const s = setup();
    const a = await s.get('/api/v1/public/chapters/optics');
    const b = await s.get('/api/v1/public/chapters/optics');
    expect(s.calls['chapter']).toBe(1);
    expect(b.body).toEqual(a.body);
    expect(a.headers.get('X-Api-Cache')).toBe('MISS');
    expect(b.headers.get('X-Api-Cache')).toBe('HIT');
    expect(b.headers.get('Cache-Control')).toBe(CONTENT);
    expect(b.headers.get('Cache-Tag')).toBe('chslug-optics');
    expect(b.headers.get('Content-Type')).toContain('application/json');
    expect(b.headers.get('X-Request-Id')).not.toBe(a.headers.get('X-Request-Id'));
  });

  it('keeps content responses for the long lifetime while the version is unchanged', async () => {
    const s = setup({ longTtlMs: 86_400_000 });
    await s.get('/api/v1/public/chapters/optics');
    s.tick(23 * 3_600_000);
    await s.get('/api/v1/public/chapters/optics');
    expect(s.calls['chapter']).toBe(1);
    await s.get('/api/v1/public/papers');
    s.tick(301_000);
    await s.get('/api/v1/public/papers'); // lists keep their 5 minutes
    expect(s.calls['papers']).toBe(2);
    s.tick(2 * 3_600_000);
    await s.get('/api/v1/public/chapters/optics');
    expect(s.calls['chapter']).toBe(2);
  });

  it('keeps the listed paths for the long lifetime, with their own header, until the content changes', async () => {
    const s = setup({ longTtlMs: 86_400_000, longPaths: ['/api/v1/public/papers'] });
    await s.get('/api/v1/public/papers');
    s.tick(23 * 3_600_000);
    const hit = await s.get('/api/v1/public/papers');
    expect(s.calls['papers']).toBe(1);
    expect(hit.headers.get('cache-control')).toBe(LIST);
    s.setFp('v2');
    s.tick(10_000);
    await s.get('/api/v1/public/papers');
    expect(s.calls['papers']).toBe(2);
  });

  it('keys on path and query string', async () => {
    const s = setup();
    await s.get('/api/v1/public/chapters/optics');
    const p2 = await s.get('/api/v1/public/chapters/optics?page=2');
    await s.get('/api/v1/public/chapters/waves');
    expect(s.calls['chapter']).toBe(3);
    expect(p2.body).toMatchObject({ data: { q: '2' } });
  });

  it('expires entries after their s-maxage', async () => {
    const s = setup();
    await s.get('/api/v1/public/papers');
    s.tick(299_000);
    s.setFp('v1');
    await s.get('/api/v1/public/papers');
    expect(s.calls['papers']).toBe(1);
    s.tick(2_000);
    await s.get('/api/v1/public/papers');
    expect(s.calls['papers']).toBe(2);
  });

  it('empties when the content fingerprint changes, checking at most every 10 s', async () => {
    const s = setup();
    await s.get('/api/v1/public/chapters/optics');
    s.setFp('v2');
    await s.get('/api/v1/public/chapters/optics');
    expect(s.calls['chapter']).toBe(1); // not re-read yet
    expect(s.fpReads()).toBe(1);
    s.tick(10_000);
    const r = await s.get('/api/v1/public/chapters/optics');
    expect(s.fpReads()).toBe(2);
    expect(s.calls['chapter']).toBe(2);
    expect(r.headers.get('X-Api-Cache')).toBe('MISS');
    await s.get('/api/v1/public/chapters/optics');
    expect(s.calls['chapter']).toBe(2);
  });

  it('clear() drops everything at once', async () => {
    const s = setup();
    await s.get('/api/v1/public/chapters/optics');
    s.cache.clear();
    await s.get('/api/v1/public/chapters/optics');
    expect(s.calls['chapter']).toBe(2);
  });

  it('is bypassed, and emptied, while the fingerprint cannot be read', async () => {
    const s = setup();
    await s.get('/api/v1/public/chapters/optics');
    s.tick(10_000);
    s.failFp(true);
    const r = await s.get('/api/v1/public/chapters/optics');
    expect(r.status).toBe(200);
    expect(r.headers.get('X-Api-Cache')).toBeNull();
    expect(s.calls['chapter']).toBe(2);
    s.failFp(false);
    await s.get('/api/v1/public/chapters/optics');
    expect(s.calls['chapter']).toBe(3);
    expect(s.cache.stats().entries).toBe(1);
  });

  it('never caches signed-in or conditional requests, private or error responses, or other paths', async () => {
    const s = setup();
    await s.get('/api/v1/public/chapters/optics', { Authorization: 'Bearer x' });
    await s.get('/api/v1/public/chapters/optics', { Authorization: 'Bearer x' });
    expect(s.calls['chapter']).toBe(2);
    await s.get('/api/v1/public/chapters/optics', { 'If-None-Match': '"e"' });
    expect(s.calls['chapter']).toBe(3);
    await s.get('/api/v1/public/private');
    await s.get('/api/v1/public/private');
    expect(s.calls['private']).toBe(2);
    await s.get('/api/v1/public/missing');
    await s.get('/api/v1/public/missing');
    expect(s.calls['missing']).toBe(2);
    await s.get('/api/v1/users/me');
    await s.get('/api/v1/users/me');
    expect(s.calls['me']).toBe(2);
    expect(s.cache.stats().entries).toBe(0);
  });

  it('skips oversized bodies and drops least recently used entries past the byte cap', async () => {
    const big = setup({ maxEntryBytes: 200 });
    await big.get('/api/v1/public/big');
    await big.get('/api/v1/public/big');
    expect(big.calls['big']).toBe(2);

    const s = setup({ maxBytes: 80 }); // room for two ~36-byte bodies
    await s.get('/api/v1/public/chapters/a');
    await s.get('/api/v1/public/chapters/b');
    await s.get('/api/v1/public/chapters/a'); // hit: a is now the most recent
    await s.get('/api/v1/public/chapters/c'); // over the cap: b, the least recent, goes
    expect(s.calls['chapter']).toBe(3);
    expect(s.cache.stats()).toMatchObject({ entries: 2 });
    expect(s.cache.stats().bytes).toBeLessThanOrEqual(80);
    await s.get('/api/v1/public/chapters/a');
    await s.get('/api/v1/public/chapters/c');
    expect(s.calls['chapter']).toBe(3);
    await s.get('/api/v1/public/chapters/b');
    expect(s.calls['chapter']).toBe(4);
  });

  it('does not store a response computed before a clear', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const cache = createResponseCache({
      prefixes: ['/p/'],
      maxTtlMs: 3_600_000,
      maxBytes: 1_000_000,
      maxEntryBytes: 100_000,
      version: createContentVersion({ checkEveryMs: 10_000, fingerprint: async () => 'v' }),
    });
    const app = new Hono();
    app.use('*', cache.middleware);
    app.get('/p/x', async (c) => {
      await gate;
      const res = c.json({ data: 1 });
      res.headers.set('Cache-Control', CONTENT);
      return res;
    });
    const inflight = app.request('/p/x');
    await new Promise((r) => setTimeout(r, 0));
    cache.clear();
    release();
    expect((await inflight).status).toBe(200);
    expect(cache.stats().entries).toBe(0);
  });
});
