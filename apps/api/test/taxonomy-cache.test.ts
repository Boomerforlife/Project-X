import { describe, expect, it } from 'vitest';
import { cachedTaxonomy } from '../src/repositories/sql/store';

describe('cachedTaxonomy', () => {
  const tax = { exams: [], subjects: [], chapters: [], topics: [] };
  function setup(ttl: number) {
    let t = 0;
    const calls = { load: 0, counts: 0 };
    let fail = false;
    const inner = () => ({
      load: async () => { calls.load++; if (fail) throw new Error('db down'); return tax; },
      publishedCounts: async () => { calls.counts++; return [{ chapter_id: 'c', topic_id: null, n: calls.counts }]; },
    });
    const wrap = cachedTaxonomy(inner as never, ttl, () => t);
    return { wrap, calls, tick: (ms: number) => (t += ms), setFail: (v: boolean) => (fail = v) };
  }

  it('shares one load across requests until the TTL passes', async () => {
    const s = setup(1000);
    await s.wrap({} as never).load();
    await Promise.all([s.wrap({} as never).load(), s.wrap({} as never).load()]);
    expect(s.calls.load).toBe(1);
    s.tick(1001);
    await s.wrap({} as never).load();
    expect(s.calls.load).toBe(2);
    expect((await s.wrap({} as never).publishedCounts())[0]!.n).toBe(1);
    expect((await s.wrap({} as never).publishedCounts())[0]!.n).toBe(1);
  });

  it('does not cache failures and is a pass-through when the TTL is 0', async () => {
    const s = setup(1000);
    s.setFail(true);
    await expect(s.wrap({} as never).load()).rejects.toThrow('db down');
    s.setFail(false);
    await s.wrap({} as never).load();
    expect(s.calls.load).toBe(2);
    const z = setup(0);
    await z.wrap({} as never).load();
    await z.wrap({} as never).load();
    expect(z.calls.load).toBe(2);
  });
});
