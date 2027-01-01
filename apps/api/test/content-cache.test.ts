import { describe, expect, it } from 'vitest';
import { createContentCache } from '../src/repositories/sql/content-cache';
import type { ContentRepo } from '../src/repositories/types';

function setup(maxBytes = 1_000_000) {
  let t = 1_000_000;
  let version: string | null = 'v1';
  const reads: Record<string, string[][]> = { summaries: [], options: [], assets: [], papers: [], bundle: [] };
  const db = { text: 'old', published: new Set(['a', 'b', 'c']) };
  let gate: Promise<void> = Promise.resolve();
  const rows = (kind: string, ids: string[]) => {
    reads[kind]!.push(ids);
    return ids.filter((id) => db.published.has(id)).map((id) => ({ id, text: db.text }));
  };
  const inner = {
    summaries: async (ids: string[]) => {
      const r = rows('summaries', ids);
      await gate;
      return r;
    },
    optionsByQuestionIds: async (ids: string[]) => {
      reads['options']!.push(ids);
      return ids.filter((id) => id !== 'c').flatMap((id) => [1, 2].map((n) => ({ id: `${id}${n}`, question_id: id, sort_order: n })));
    },
    assetsByIds: async (ids: string[]) => rows('assets', ids),
    papersByIds: async (ids: string[]) => rows('papers', ids),
    getPublishedById: async (id: string) => (rows('bundle', [id]).length ? { question: { id, text: db.text } } : null),
    getPublishedBySlug: async () => 'untouched',
  } as unknown as ContentRepo;
  const cache = createContentCache({ version: { peek: () => version }, ttlMs: 3_600_000, maxBytes, now: () => t });
  return {
    cache,
    repo: cache.wrap(inner),
    reads,
    db,
    tick: (ms: number) => (t += ms),
    setVersion: (v: string | null) => (version = v),
    hold: () => {
      let open!: () => void;
      gate = new Promise((r) => (open = r));
      return open;
    },
  };
}

describe('content cache', () => {
  it('reads only the ids it does not have, and answers in the order asked', async () => {
    const s = setup();
    await s.repo.summaries(['a', 'b']);
    const r = await s.repo.summaries(['c', 'b', 'a', 'a']);
    expect(r.map((x) => x.id)).toEqual(['c', 'b', 'a']);
    expect(s.reads['summaries']).toEqual([['a', 'b'], ['c']]);
    await s.repo.summaries(['a', 'b', 'c']);
    expect(s.reads['summaries']).toHaveLength(2);
  });

  it('keeps options per question, including questions that have none', async () => {
    const s = setup();
    const first = await s.repo.optionsByQuestionIds(['a', 'c']);
    expect(first.map((o) => o.id)).toEqual(['a1', 'a2']);
    expect(await s.repo.optionsByQuestionIds(['a', 'c'])).toEqual(first);
    expect(s.reads['options']).toHaveLength(1);
  });

  it('keeps bundles, assets and papers, and leaves other queries alone', async () => {
    const s = setup();
    for (let i = 0; i < 2; i++) {
      expect(await s.repo.getPublishedById('a')).toEqual({ question: { id: 'a', text: 'old' } });
      await s.repo.assetsByIds(['a']);
      await s.repo.papersByIds(['b']);
    }
    expect([s.reads['bundle'], s.reads['assets'], s.reads['papers']].map((x) => x!.length)).toEqual([1, 1, 1]);
    expect(await s.repo.getPublishedBySlug('x')).toBe('untouched');
  });

  it('shares one related list per topic, without the question itself, and matches the uncached answer', async () => {
    const all = Array.from({ length: 9 }, (_, i) => ({ id: `q${i}`, chapter_id: 'ch', topic_id: i % 2 ? 't1' : 't2' }));
    let reads = 0;
    const listRelated = async (q: { id: string; topic_id: string | null }, limit: number) => {
      reads++;
      const rank = (x: { topic_id: string }) => (x.topic_id === q.topic_id ? 0 : 1);
      return all.filter((x) => x.id !== q.id).sort((x, y) => rank(x) - rank(y) || x.id.localeCompare(y.id)).slice(0, limit);
    };
    const cache = createContentCache({ version: { peek: () => 'v1' }, ttlMs: 3_600_000, maxBytes: 1_000_000 });
    const repo = cache.wrap({ listRelated } as unknown as ContentRepo);
    for (const limit of [1, 4, 20]) {
      for (const q of all) expect(await repo.listRelated(q, limit)).toEqual(await listRelated(q, limit));
    }
    expect(reads).toBe(3 * 9 + 3 * 2); // the comparison's own reads, plus one per topic and limit
  });

  it('remembers single rows, but not missing ones', async () => {
    const s = setup();
    let reads = 0;
    const load = async () => (reads++ === 0 ? null : { code: 'NTA' });
    expect(await s.cache.remember('source', 's1', load)).toBeNull();
    expect(await s.cache.remember('source', 's1', load)).toEqual({ code: 'NTA' });
    expect(await s.cache.remember('source', 's1', load)).toEqual({ code: 'NTA' });
    expect(reads).toBe(2);
  });

  it('never remembers a missing row, so a newly published question appears at once', async () => {
    const s = setup();
    expect(await s.repo.getPublishedById('d')).toBeNull();
    expect(await s.repo.summaries(['d'])).toEqual([]);
    s.db.published.add('d');
    expect(await s.repo.getPublishedById('d')).not.toBeNull();
    expect(await s.repo.summaries(['d'])).toHaveLength(1);
  });

  it('drops everything when the content changes, on clear() and after its lifetime', async () => {
    const s = setup();
    const text = async () => (await s.repo.summaries(['a']))[0] as unknown as { text: string };
    await text();
    s.db.text = 'new';
    expect((await text()).text).toBe('old');
    s.setVersion('v2');
    expect((await text()).text).toBe('new');
    s.db.text = 'newer';
    s.cache.clear();
    expect((await text()).text).toBe('newer');
    s.db.text = 'newest';
    s.tick(3_600_000);
    expect((await text()).text).toBe('newest');
  });

  it('is bypassed while the version is unknown', async () => {
    const s = setup();
    s.setVersion(null);
    await s.repo.summaries(['a']);
    await s.repo.summaries(['a']);
    expect(s.reads['summaries']).toHaveLength(2);
    expect(s.cache.stats()).toEqual({ entries: 0, bytes: 0 });
  });

  it('does not store rows read before a clear', async () => {
    const s = setup();
    const open = s.hold();
    const running = s.repo.summaries(['a']);
    s.cache.clear();
    open();
    await running;
    expect(s.cache.stats().entries).toBe(0);
  });

  it('stays inside its size limit, dropping the least recently used', async () => {
    const one = JSON.stringify({ id: 'a', text: 'old' }).length;
    const s = setup(one * 2);
    await s.repo.summaries(['a']);
    await s.repo.summaries(['b']);
    await s.repo.summaries(['a']);
    await s.repo.summaries(['c']);
    expect(s.cache.stats()).toEqual({ entries: 2, bytes: one * 2 });
    await s.repo.summaries(['a', 'b', 'c']);
    expect(s.reads['summaries']!.at(-1)).toEqual(['b']);
  });
});
