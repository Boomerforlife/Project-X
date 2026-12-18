import { describe, expect, it } from 'vitest';
import { createContentVersion } from '../src/lib/content-version';
import { cachedTaxonomy } from '../src/repositories/sql/store';

describe('content version', () => {
  function setup() {
    let t = 1_000;
    let fp = 'a';
    let fail = false;
    let reads = 0;
    const v = createContentVersion({
      checkEveryMs: 10_000,
      now: () => t,
      fingerprint: async () => {
        reads++;
        if (fail) throw new Error('db down');
        return fp;
      },
    });
    return { v, tick: (ms: number) => (t += ms), set: (x: string) => (fp = x), fail: (x: boolean) => (fail = x), reads: () => reads };
  }

  it('reads at most every 10 s and shares concurrent reads', async () => {
    const s = setup();
    expect(s.v.peek()).toBeNull();
    expect(await Promise.all([s.v.current(), s.v.current()])).toEqual(['a', 'a']);
    expect(s.reads()).toBe(1);
    s.set('b');
    expect(await s.v.current()).toBe('a');
    s.tick(10_000);
    expect(await s.v.current()).toBe('b');
    expect(s.v.peek()).toBe('b');
  });

  it('reports null when the fingerprint cannot be read, and peek goes null when it is old', async () => {
    const s = setup();
    await s.v.current();
    s.tick(29_000);
    expect(s.v.peek()).toBe('a');
    s.tick(2_000);
    expect(s.v.peek()).toBeNull();
    s.fail(true);
    expect(await s.v.current()).toBeNull();
    expect(s.v.peek()).toBeNull();
  });
});

describe('cachedTaxonomy with a content version', () => {
  const tax = { exams: [], subjects: [], chapters: [], topics: [] };
  function setup() {
    let t = 0;
    let version: string | null = 'v1';
    const calls = { load: 0, counts: 0 };
    const inner = () => ({
      load: async () => { calls.load++; return tax; },
      publishedCounts: async () => { calls.counts++; return []; },
    });
    const wrap = cachedTaxonomy(inner as never, 5 * 60_000, () => t, { peek: () => version, ttlMs: 24 * 3_600_000 });
    return { wrap, calls, tick: (ms: number) => (t += ms), setVersion: (v: string | null) => (version = v) };
  }

  it('keeps the taxonomy for 24 h while the version is unchanged', async () => {
    const s = setup();
    await s.wrap({} as never).load();
    await s.wrap({} as never).publishedCounts();
    s.tick(23 * 3_600_000);
    await s.wrap({} as never).load();
    await s.wrap({} as never).publishedCounts();
    expect(s.calls).toEqual({ load: 1, counts: 1 });
    s.tick(2 * 3_600_000);
    await s.wrap({} as never).load();
    expect(s.calls.load).toBe(2);
  });

  it('reloads as soon as the version changes', async () => {
    const s = setup();
    await s.wrap({} as never).load();
    s.tick(1_000);
    s.setVersion('v2');
    await s.wrap({} as never).load();
    expect(s.calls.load).toBe(2);
  });

  it('falls back to the 5-minute lifetime while the version is unknown', async () => {
    const s = setup();
    await s.wrap({} as never).load();
    s.setVersion(null);
    s.tick(4 * 60_000);
    await s.wrap({} as never).load();
    expect(s.calls.load).toBe(1);
    s.tick(2 * 60_000);
    await s.wrap({} as never).load();
    expect(s.calls.load).toBe(2);
  });
});
