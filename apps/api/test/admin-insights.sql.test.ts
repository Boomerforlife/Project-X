/**
 * GET /admin/insights, /admin/activity and /admin/traffic against real migrations (PGlite): admin-only, numbers follow
 * the data (unique users counted once, IST days, previous period), no emails or user ids, and nothing is written.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, createTestUser, type TestDb } from '@projectx/db/testing';
import { createSqlStore } from '../src/repositories/sql/store';
import { addDays, periodsFor } from '../src/admin-metrics/insights';
import { istDay } from '../src/admin-metrics/traffic';
import { allKeys, makeHarness, token, type Harness } from './helpers';

type J = { data?: any; error?: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
let db: TestDb;
let h: Harness;
let adminT: string;
let studentT: string;
let adminId: string;
let studentId: string;
let student2Id: string;
// 2026-11-28 11:30 IST. "Today" is 2026-11-28 in IST, "yesterday" 2026-11-27.
const now = new Date('2026-11-28T06:00:00Z');
const sql = <T = Record<string, unknown>>(q: string, p: unknown[] = []) => db.withService(async (tx) => (await tx.query<T>(q, p)).rows);
const hex64 = (i: number) => i.toString(16).padStart(64, '0');

async function attempt(userId: string, at: string, correct: boolean, i: number) {
  const q = (await sql<{ id: string; exam_id: string; subject_id: string; chapter_id: string }>(
    `select id, exam_id, subject_id, chapter_id from public.questions where publication_status = 'PUBLISHED' and chapter_id is not null order by id limit 1 offset $1`,
    [i % 3],
  ))[0]!;
  await sql(
    `insert into public.attempts (user_id, question_id, client_attempt_id, request_hash, response, is_correct, score, exam_id, subject_id, chapter_id, activity_date, submitted_at, created_at)
     values ($1, $2, gen_random_uuid(), $3, '{}'::jsonb, $4, $5, $6, $7, $8, ($9::timestamptz at time zone 'Asia/Kolkata')::date, $9, $9)`,
    [userId, q.id, hex64(i), correct, correct ? 4 : -1, q.exam_id, q.subject_id, q.chapter_id, at],
  );
}

beforeAll(async () => {
  db = await createTestDb({ fixtures: true });
  h = makeHarness({ store: createSqlStore(db), db, clock: () => now });
  const a = await createTestUser(db, { email: 'insights-admin@test.local', roles: ['ADMIN'] });
  adminId = a.id;
  adminT = await token(a.id);
  const s = await createTestUser(db, { email: 'insights-student@test.local' });
  studentId = s.id;
  studentT = await token(s.id);
  const s2 = await createTestUser(db, { email: 'insights-old@test.local' });
  student2Id = s2.id;
  // Registration days: admin + student today (IST), student2 40 days ago.
  await sql(`update auth.users set created_at = '2026-11-28T02:00:00Z' where id in ($1, $2)`, [adminId, studentId]);
  await sql(`update auth.users set created_at = '2026-10-19T10:00:00Z' where id = $1`, [student2Id]);
  // Every other account the fixtures made counts as registered long ago, so the numbers below are exact.
  await sql(`update auth.users set created_at = '2026-09-01T00:00:00Z' where id not in ($1, $2, $3)`, [adminId, studentId, student2Id]);
  // student: 3 answers today (one person, three answers); student2: 1 answer yesterday (IST) and 1 today.
  await attempt(studentId, '2026-11-28T03:00:00Z', true, 1);
  await attempt(studentId, '2026-11-28T03:05:00Z', false, 2);
  await attempt(studentId, '2026-11-28T03:10:00Z', true, 3);
  await attempt(student2Id, '2026-11-27T17:00:00Z', true, 4); // 22:30 IST on the 27th
  await attempt(student2Id, '2026-11-27T19:00:00Z', false, 5); // 00:30 IST on the 28th
}, 120_000);
afterAll(async () => {
  await db.close();
});

describe('helpers', () => {
  it('builds current and previous periods on IST calendar days', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(periodsFor('7d', '2026-11-28', '2026-01-01')).toEqual({ cur: ['2026-11-22', '2026-11-28'], prev: ['2026-11-15', '2026-11-21'] });
    expect(periodsFor('all', '2026-11-28', '2026-11-16')).toEqual({ cur: ['2026-11-16', '2026-11-28'], prev: null });
    expect(periodsFor('all', '2026-11-28', null).cur).toEqual(['2026-11-28', '2026-11-28']);
  });
  it('maps a Cloud Monitoring bucket to the IST day it covers', () => {
    expect(istDay('2026-11-27T18:30:00Z')).toBe('2026-11-27'); // bucket 18:00–18:30 UTC = 23:30–00:00 IST
    expect(istDay('2026-11-27T19:00:00Z')).toBe('2026-11-28');
  });
});

describe('GET /admin/insights', () => {
  it('is admin only and validates the range', async () => {
    expect((await h.req('/admin/insights')).status).toBe(401);
    expect((await h.req('/admin/insights', { token: studentT })).status).toBe(403);
    expect((await h.req('/admin/insights?range=5d', { token: adminT })).status).toBe(400);
  });

  it('counts registrations, unique active students and answers by IST day', async () => {
    const before = await sql<{ n: string }>(`select count(*)::text n from public.audit_log`);
    const r = await h.req('/admin/insights?range=7d', { token: adminT });
    expect(r.status).toBe(200);
    const m = (await r.json() as J).data;
    const total = Number((await sql<{ n: string }>(`select count(*)::text n from auth.users`))[0]!.n);

    expect(m.timezone).toBe('Asia/Kolkata');
    expect(m.today.date).toBe('2026-11-28');
    expect(m.users.total).toBe(total);
    expect(m.today.registrations).toEqual({ current: 2, previous: 0 });
    // Today: student (3 answers) + student2 (00:30 IST) = 2 unique people, 4 answers. Yesterday: student2 once.
    expect(m.today.active_users).toEqual({ current: 2, previous: 1 });
    expect(m.today.attempts).toEqual({ current: 4, previous: 1 });
    expect(m.active.dau).toEqual({ current: 2, previous: 1 });
    expect(m.active.wau.current).toBe(2); // not 3: student2 is one person across two days
    expect(m.registrations.d7).toEqual({ current: 2, previous: 0 });
    expect(m.registrations.d30).toEqual({ current: 2, previous: 1 }); // student2 registered 40 days ago
    expect(m.period.current).toMatchObject({ start: '2026-11-22', end: '2026-11-28', registrations: 2, active_users: 2, new_active: 1, returning_active: 1, attempts: 5 });
    expect(m.period.previous).toMatchObject({ start: '2026-11-15', end: '2026-11-21', registrations: 0, active_users: 0 });
    expect(m.daily).toHaveLength(7);
    expect(m.daily.at(-1)).toMatchObject({ day: '2026-11-28', registrations: 2, active_users: 2, new_active: 1, returning_active: 1, attempts: 4 });
    expect(m.users.total_at_range_start).toBe(total - 2);
    expect(m.users.answered_ever).toBe(2);
    // Funnel for people who registered in the range: admin + student, of whom only student answered.
    expect(m.funnel).toMatchObject({ registered: 2, answered_once: 1, answered_two_days: 0 });
    expect(m.engagement.top_subjects[0].attempts).toBeGreaterThan(0);
    expect(m.engagement.top_questions.length).toBeGreaterThan(0);
    // The test database has no sign-in times: those fields are null, never guessed.
    expect(m.capabilities).toMatchObject({ last_sign_in: false, login_events: false, question_views: false });
    expect(m.users.signed_in_today).toBeNull();
    expect(m.users.never_signed_in).toBeNull();
    expect(m.content.published).toBe(Number((await sql<{ n: string }>(`select count(*)::text n from public.questions where publication_status = 'PUBLISHED'`))[0]!.n));
    // Retention: this week's cohort (admin + student) has one person who answered in week 0.
    const thisWeek = m.retention.find((c: { week_start: string }) => c.week_start === '2026-11-23');
    expect(thisWeek).toMatchObject({ size: 2, active: [1] });

    const text = JSON.stringify(m);
    expect(text).not.toContain('@test.local');
    expect(text).not.toContain(studentId);
    expect([...allKeys(m)].some((k) => /user_id|email$/.test(k))).toBe(false);
    const after = await sql<{ n: string }>(`select count(*)::text n from public.audit_log`);
    expect(after[0]!.n).toBe(before[0]!.n);
  });

  it('reports site visits per day from the anonymous counters, posted through /analytics/events', async () => {
    const empty = (await (await h.req('/admin/insights?range=7d', { token: adminT })).json() as J).data;
    expect(empty.visits).toEqual({ since: null, by_section: [] });
    expect(empty.today.visits).toEqual({ current: 0, previous: 0 });

    // Yesterday (IST) straight into the table; today through the public endpoint the browser uses.
    await sql(`insert into public.analytics_daily (day, event, dim, count) values ('2026-11-27', 'visit', 'home', 3), ('2026-11-27', 'page_view', 'home', 7)`);
    const events = [
      { event: 'page_view', dim: 'cuet' }, { event: 'page_view', dim: 'cuet' }, { event: 'visit', dim: 'cuet' },
      { event: 'new_visitor' }, { event: 'page_view', dim: 'home' }, { event: 'visit', dim: 'home' },
      { event: 'not_an_event', dim: 'home' },
    ];
    const post = await h.req('/analytics/events', { method: 'POST', body: JSON.stringify({ events }), headers: { 'content-type': 'text/plain' } });
    expect(post.status).toBe(204);

    const m = (await (await h.req('/admin/insights?range=7d', { token: adminT })).json() as J).data;
    expect(m.today.visits).toEqual({ current: 2, previous: 3 });
    expect(m.today.page_views).toEqual({ current: 3, previous: 7 });
    expect(m.daily.at(-1)).toMatchObject({ day: '2026-11-28', visits: 2, page_views: 3, new_visitors: 1 });
    expect(m.daily.at(-2)).toMatchObject({ day: '2026-11-27', visits: 3, page_views: 7, new_visitors: 0 });
    expect(m.visits.since).toBe('2026-11-27');
    expect(m.visits.by_section).toEqual([{ key: 'home', count: 4 }, { key: 'cuet', count: 1 }]);
    const unknown = await sql(`select 1 from public.analytics_daily where event = 'not_an_event'`);
    expect(unknown).toHaveLength(0);
    await sql(`delete from public.analytics_daily where event in ('visit', 'page_view', 'new_visitor')`);
  });

  it('counts the acquisition channel events by code and ignores unknown events in the same batch', async () => {
    const events = [
      { event: 'visit_source', dim: 'search_google' }, { event: 'visit_source', dim: 'search_google' },
      { event: 'signup_source', dim: 'ai_chatgpt' }, { event: 'practice_source', dim: 'direct' },
      { event: 'other_source', dim: 'direct' },
    ];
    const post = await h.req('/analytics/events', { method: 'POST', body: JSON.stringify({ events }), headers: { 'content-type': 'text/plain' } });
    expect(post.status).toBe(204);

    const rows = await sql(`select event, dim, count::int as count from public.analytics_daily
                             where event like '%\\_source' order by event`);
    expect(rows).toEqual([
      { event: 'practice_source', dim: 'direct', count: 1 },
      { event: 'signup_source', dim: 'ai_chatgpt', count: 1 },
      { event: 'visit_source', dim: 'search_google', count: 2 },
    ]);
    await sql(`delete from public.analytics_daily where event like '%\\_source'`);
  });

  it('can leave staff accounts out', async () => {
    const m = (await (await h.req('/admin/insights?range=7d&exclude_staff=true', { token: adminT })).json() as J).data;
    expect(m.exclude_staff).toBe(true);
    expect(m.excluded_accounts).toBeGreaterThanOrEqual(1);
    expect(m.today.registrations.current).toBe(1); // the admin no longer counts
  });

  it('has no previous period for all time', async () => {
    const m = (await (await h.req('/admin/insights?range=all', { token: adminT })).json() as J).data;
    expect(m.period.previous).toBeNull();
    expect(m.period.current.start).toBe('2026-09-01');
  });
});

describe('GET /admin/activity', () => {
  it('is admin only', async () => {
    expect((await h.req('/admin/activity', { token: studentT })).status).toBe(403);
  });

  it('lists events newest first with anonymous tags and pages with a cursor', async () => {
    const r = await h.req('/admin/activity?limit=2', { token: adminT });
    expect(r.status).toBe(200);
    const a = (await r.json() as J).data;
    expect(a.items).toHaveLength(2);
    expect(a.items[0].at >= a.items[1].at).toBe(true);
    expect(a.items[0].kind).toBe('signup');
    expect(a.items[0].who).toMatch(/^S-[0-9a-f]{5}$/);
    expect(a.next_before).toBe(a.items[1].at);
    const page2 = (await (await h.req(`/admin/activity?limit=2&before=${encodeURIComponent(a.next_before)}`, { token: adminT })).json() as J).data;
    expect(page2.items.every((i: { at: string }) => i.at < a.next_before)).toBe(true);
    const text = JSON.stringify(a);
    expect(text).not.toContain('@test.local');
    expect(text).not.toContain(studentId);
  });
});

describe('GET /admin/traffic', () => {
  it('says it is unavailable off Cloud Run instead of failing', async () => {
    expect((await h.req('/admin/traffic', { token: studentT })).status).toBe(403);
    const t = (await (await h.req('/admin/traffic', { token: adminT })).json() as J).data;
    expect(t.available).toBe(false);
    expect(t.note).toMatch(/Cloud Run/);
    expect(t.services).toEqual([]);
  });
});
