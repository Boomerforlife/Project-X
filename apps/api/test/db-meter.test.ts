import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '@projectx/db/testing';
import { DB_READ_METRIC, meterDb } from '../src/lib/db-meter';
import { cycleBounds } from '../src/admin-metrics/limits';

let db: TestDb;
beforeAll(async () => { db = await createTestDb({ fixtures: true }); }, 120_000);
afterAll(async () => { await db.close(); });

describe('meterDb', () => {
  it('counts bytes read and flushes them into usage_counters', async () => {
    const m = meterDb(db);
    await m.db.withService((tx) => tx.query(`select name from public.chapters`));
    const n = m.pending();
    expect(n).toBeGreaterThan(100);
    await m.flush();
    expect(m.pending()).toBe(0);
    await m.flush();
    const r = await db.withService((tx) => tx.query<{ value: string }>(`select value::text from public.usage_counters where metric = $1`, [DB_READ_METRIC]));
    expect(Number(r.rows[0]!.value)).toBe(n);
  });
});

describe('cycleBounds', () => {
  it('uses the 13th as the billing cycle start', () => {
    const a = cycleBounds(new Date('2026-11-28T10:00:00Z'));
    expect(a.start.toISOString().slice(0, 10)).toBe('2026-11-13');
    expect(a.end.toISOString().slice(0, 10)).toBe('2026-12-13');
    const b = cycleBounds(new Date('2026-12-05T10:00:00Z'));
    expect(b.start.toISOString().slice(0, 10)).toBe('2026-11-13');
    const c = cycleBounds(new Date('2027-01-02T00:00:00Z'));
    expect(c.start.toISOString().slice(0, 10)).toBe('2026-12-13');
  });
});
