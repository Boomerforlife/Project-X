/**
 * A cheap "has public content changed?" signal shared by the API's in-memory caches (Supabase egress, 2026-12-18).
 *
 * `current()` re-reads the fingerprint (lib/response-cache.ts `contentFingerprint`: Postgres's per-table write counters)
 * at most every `checkEveryMs`; concurrent callers share one read. The API calls it at the start of every request,
 * before any transaction opens, so the read never waits on a pool connection held by its own request. Code running
 * inside a transaction (the taxonomy cache) uses `peek()`, which never queries.
 */
export interface ContentVersion {
  /** The fingerprint, re-read if older than checkEveryMs. null when it cannot be read. */
  current(): Promise<string | null>;
  /** The last fingerprint read, or null if none was read successfully within the last 3 × checkEveryMs. */
  peek(): string | null;
}

export interface ContentVersionOptions {
  fingerprint: () => Promise<string>;
  checkEveryMs: number;
  now?: () => number;
  onError?: (e: unknown) => void;
}

export function createContentVersion(opts: ContentVersionOptions): ContentVersion {
  const now = opts.now ?? Date.now;
  let value: string | null = null;
  let checkedAt = 0;
  let reading: Promise<string | null> | null = null;

  const current = (): Promise<string | null> => {
    if (value !== null && now() - checkedAt < opts.checkEveryMs) return Promise.resolve(value);
    reading ??= (async () => {
      try {
        value = await opts.fingerprint();
        checkedAt = now();
        return value;
      } catch (e) {
        value = null;
        opts.onError?.(e);
        return null;
      } finally {
        reading = null;
      }
    })();
    return reading;
  };

  const peek = (): string | null => (value !== null && now() - checkedAt < 3 * opts.checkEveryMs ? value : null);

  return { current, peek };
}
