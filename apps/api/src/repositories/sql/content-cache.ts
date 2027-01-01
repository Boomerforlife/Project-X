/**
 * In-memory cache of published question content read by id (Supabase egress, 2026-12-31).
 *
 * Why: opening or resuming a practice session reads every question of it, with options, pictures and (once answered)
 * solutions, about 0.5 to 1 MB for a full paper, and the web reloads a student's recent sessions on every page load.
 * That was about 30% of a day's database egress, all of it content that had not changed.
 *
 * What is kept: question rows, options, pictures, papers and whole question bundles, which are the same for every
 * student. Nothing about a student (attempts, sessions, entitlements) goes through here.
 *
 * Public question pages (2027-01-02: crawlers opening every page once were about 40% of a day's reads) share their paper,
 * source and related-question rows here, so a page reads only its own question.
 *
 * Freshness: the same content version as the response and taxonomy caches (lib/content-version.ts). Everything is
 * dropped when it changes, the cache is bypassed while it is unknown, and `clear()` empties it right after an admin
 * edit. Rows that were not found are never remembered, so a newly published question is seen at once.
 */
import type { ContentRepo } from '../types';

/** Matches no row: asks `listRelated` for a topic's list without leaving any question out. */
const NO_QUESTION = '00000000-0000-0000-0000-000000000000';

/** Returns the remembered value for `kind` + `id`, or loads and remembers it. null is never remembered. */
export type Remember = <V>(kind: 'paper' | 'source', id: string, load: () => Promise<V | null>) => Promise<V | null>;

export interface ContentCacheOptions {
  /** Must not query: called inside a transaction (see lib/content-version.ts). */
  version: { peek(): string | null };
  /** Everything is dropped after this long even if the version has not changed. */
  ttlMs: number;
  /** Total JSON size kept; the least recently used entries go first. */
  maxBytes: number;
  now?: () => number;
}

export interface ContentCache {
  wrap(inner: ContentRepo): ContentRepo;
  remember: Remember;
  clear(): void;
  stats(): { entries: number; bytes: number };
}

export function createContentCache(opts: ContentCacheOptions): ContentCache {
  const now = opts.now ?? Date.now;
  const map = new Map<string, { value: unknown; size: number }>();
  let bytes = 0;
  let version: string | null = null;
  let since = 0;
  /** Bumped on every clear, so rows read before a clear are not stored after it. */
  let epoch = 0;

  const clear = () => {
    map.clear();
    bytes = 0;
    since = now();
    epoch++;
  };

  /** True when the cache may be used for this call. */
  const ready = (): boolean => {
    const v = opts.version.peek();
    if (v !== version || now() - since >= opts.ttlMs) clear();
    version = v;
    return v !== null;
  };

  const get = (key: string): { value: unknown } | undefined => {
    const e = map.get(key);
    if (!e) return undefined;
    map.delete(key);
    map.set(key, e);
    return e;
  };
  const put = (key: string, value: unknown) => {
    const size = JSON.stringify(value).length;
    const old = map.get(key);
    if (old) {
      map.delete(key);
      bytes -= old.size;
    }
    map.set(key, { value, size });
    bytes += size;
    for (const [k, e] of map) {
      if (bytes <= opts.maxBytes) break;
      map.delete(k);
      bytes -= e.size;
    }
  };

  /** Reads the ids that are not cached in one query. `split` turns its rows into one value per id. */
  const many = async <V>(kind: string, ids: string[], load: (missing: string[]) => Promise<Map<string, V>>): Promise<V[]> => {
    const unique = [...new Set(ids)];
    if (!ready()) return [...(await load(unique)).values()];
    const startEpoch = epoch;
    const found = new Map<string, V>();
    const missing: string[] = [];
    for (const id of unique) {
      const hit = get(`${kind}:${id}`);
      if (hit) found.set(id, hit.value as V);
      else missing.push(id);
    }
    if (missing.length > 0) {
      for (const [id, v] of await load(missing)) {
        found.set(id, v);
        if (epoch === startEpoch) put(`${kind}:${id}`, v);
      }
    }
    return unique.flatMap((id) => (found.has(id) ? [found.get(id)!] : []));
  };
  const byId = <R extends { id: string }>(rows: R[]) => new Map(rows.map((r) => [r.id, r]));

  const one = async <V>(kind: string, id: string, load: () => Promise<V | null>): Promise<V | null> =>
    (
      await many<V>(kind, [id], async () => {
        const v = await load();
        return new Map(v === null ? [] : [[id, v]]);
      })
    )[0] ?? null;

  const wrap = (inner: ContentRepo): ContentRepo => ({
    ...inner,
    // The order depends only on the chapter and topic, so every question of a topic shares one list: one row more than
    // asked for, with the question itself taken out afterwards.
    listRelated: async (q, limit) => {
      const top = await one('related', `${q.chapter_id}:${q.topic_id}:${limit}`, () =>
        inner.listRelated({ id: NO_QUESTION, chapter_id: q.chapter_id, topic_id: q.topic_id }, limit + 1),
      );
      return (top ?? []).filter((x) => x.id !== q.id).slice(0, limit);
    },
    getPublishedById: (id) => one('bundle', id, () => inner.getPublishedById(id)),
    summaries: (ids) => many('question', ids, async (m) => byId(await inner.summaries(m))),
    optionsByQuestionIds: async (ids) =>
      (
        await many('options', ids, async (m) => {
          // A question without options (numerical) is remembered as an empty list.
          const out = new Map<string, Awaited<ReturnType<ContentRepo['optionsByQuestionIds']>>>(m.map((id) => [id, []]));
          for (const o of await inner.optionsByQuestionIds(m)) out.get(o.question_id)?.push(o);
          return out;
        })
      ).flat(),
    assetsByIds: (ids) => many('asset', ids, async (m) => byId(await inner.assetsByIds(m))),
    papersByIds: (ids) => many('paper', ids, async (m) => byId(await inner.papersByIds(m))),
  });

  return { wrap, remember: one, clear, stats: () => ({ entries: map.size, bytes }) };
}
