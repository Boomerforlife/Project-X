/**
 * Estimates how much data the API reads from Postgres (the bulk of Supabase "Shared Pooler Egress").
 * Supabase has no public API for egress, so the admin page shows this estimate next to a link to the official figure.
 * Every query result is measured as the byte length of its JSON form (close to the wire size for text-heavy rows)
 * and added to an in-memory counter that is flushed into usage_counters (metric `db.read_bytes_est`) every few minutes.
 */
import type { Db, SqlTx } from '@projectx/db';

export const DB_READ_METRIC = 'db.read_bytes_est';

export interface DbMeter {
  db: Db;
  /** Bytes measured since the last flush (test hook). */
  pending(): number;
  /** Writes the pending total to usage_counters and resets it. Never throws. */
  flush(): Promise<void>;
  stop(): void;
}

function sizeOf(rows: unknown[]): number {
  if (rows.length === 0) return 0;
  try {
    return Buffer.byteLength(JSON.stringify(rows));
  } catch {
    return 0;
  }
}

export function meterDb(inner: Db, opts: { flushEveryMs?: number; onError?: (e: unknown) => void } = {}): DbMeter {
  let bytes = 0;
  const wrap = (tx: SqlTx): SqlTx => ({
    ...tx,
    query: async <T = Record<string, unknown>>(text: string, params?: readonly unknown[]) => {
      const r = await tx.query<T>(text, params);
      bytes += sizeOf(r.rows as unknown[]);
      return r;
    },
  });
  const db: Db = {
    withService: (fn) => inner.withService((tx) => fn(wrap(tx))),
    withUser: (claims, fn) => inner.withUser(claims, (tx) => fn(wrap(tx))),
    withAnon: (fn) => inner.withAnon((tx) => fn(wrap(tx))),
    close: () => inner.close(),
  };
  const flush = async () => {
    const n = bytes;
    if (n <= 0) return;
    bytes = 0;
    try {
      await inner.withService((tx) =>
        tx.query(
          `insert into public.usage_counters (day, metric, value)
           values ((now() at time zone 'Asia/Kolkata')::date, $1, $2)
           on conflict (day, metric) do update set value = public.usage_counters.value + excluded.value`,
          [DB_READ_METRIC, n],
        ),
      );
    } catch (e) {
      bytes += n;
      opts.onError?.(e);
    }
  };
  const timer = opts.flushEveryMs ? setInterval(() => void flush(), opts.flushEveryMs) : null;
  timer?.unref?.();
  return { db, pending: () => bytes, flush, stop: () => timer && clearInterval(timer) };
}
