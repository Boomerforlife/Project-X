/** XP triggers (0038): what is paid, once, and that packages/contracts describes the same rules. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { XP_RULES } from '../../packages/contracts/src/domain/xp';
import { asSuperuser, createTestDb, createTestUser, expectPgError, insertAttempt, makeQuestion, one } from './helpers';
import type { MadeQuestion, TestDb } from './helpers';

let db: TestDb;
const qs: MadeQuestion[] = [];
const OK = 30_000;

beforeAll(async () => {
  db = await createTestDb();
  for (let i = 0; i < 12; i++) qs.push(await makeQuestion(db, { stage: 'PUBLISHED', text: `XP test question number ${i} about uniform motion` }));
}, 120_000);
afterAll(() => db.close());

const total = async (u: string) => (await asSuperuser<{ t: number }>(db, `select total_xp as t from user_xp where user_id=$1`, [u]))[0]?.t ?? 0;
const events = (u: string) => asSuperuser<{ kind: string; xp: number }>(db, `select kind, xp from xp_events where user_id=$1 order by created_at, kind`, [u]);
const answer = (userId: string, i: number, correct: boolean, submittedAt: string, timeMs = OK) => insertAttempt(db, { userId, questionId: qs[i]!.id, correct, submittedAt, timeMs });

describe('question XP', () => {
  it('pays the first answer only: repeats, right or wrong, earn nothing', async () => {
    const u = (await createTestUser(db)).id;
    await answer(u, 0, true, '2026-12-01T05:00:00Z');
    expect(await total(u)).toBe(XP_RULES.correct);
    await answer(u, 0, true, '2026-12-01T05:01:00Z');
    await answer(u, 0, true, '2026-12-05T05:01:00Z');
    await answer(u, 0, false, '2026-12-06T05:01:00Z');
    await answer(u, 0, true, '2026-12-08T05:01:00Z');
    expect(await total(u)).toBe(XP_RULES.correct);
    await answer(u, 1, false, '2026-12-01T05:02:00Z');
    expect(await total(u)).toBe(XP_RULES.correct + XP_RULES.attempt);
  });

  it('a mistake pays once when fixed on a later IST day, never by re-entering the shown answer', async () => {
    const u = (await createTestUser(db, { timezone: 'America/Los_Angeles' })).id;
    await answer(u, 0, false, '2026-12-01T17:00:00Z'); // 22:30 IST
    await answer(u, 0, true, '2026-12-01T17:05:00Z');
    expect(await total(u)).toBe(XP_RULES.attempt);
    await answer(u, 1, false, '2026-12-01T17:00:00Z');
    await answer(u, 1, true, '2026-12-01T19:00:00Z'); // 00:30 IST the next day, still the same day in Los Angeles
    expect(await total(u)).toBe(2 * XP_RULES.attempt + XP_RULES.fixed);
    await answer(u, 1, false, '2026-12-03T17:00:00Z');
    await answer(u, 1, true, '2026-12-05T17:00:00Z');
    expect(await total(u)).toBe(2 * XP_RULES.attempt + XP_RULES.fixed);
  });

  it('rushed answers earn nothing, and an unknown time is not punished', async () => {
    const u = (await createTestUser(db)).id;
    await answer(u, 0, true, '2026-12-01T05:00:00Z', XP_RULES.minAnswerMs - 1);
    expect(await total(u)).toBe(0);
    await answer(u, 1, true, '2026-12-01T05:01:00Z', XP_RULES.minAnswerMs);
    expect(await total(u)).toBe(XP_RULES.correct);
  });

  it('the practice-day bonus is paid once, on the tenth earning answer', async () => {
    const u = (await createTestUser(db)).id;
    for (let i = 0; i < XP_RULES.goalDayAnswers - 1; i++) await answer(u, i, true, `2026-12-01T05:0${i}:00Z`);
    expect((await events(u)).some((e) => e.kind === 'GOAL_DAY')).toBe(false);
    await answer(u, 9, true, '2026-12-01T05:10:00Z');
    await answer(u, 10, true, '2026-12-01T05:11:00Z');
    expect((await events(u)).filter((e) => e.kind === 'GOAL_DAY')).toEqual([{ kind: 'GOAL_DAY', xp: XP_RULES.goalDay }]);
    expect(await total(u)).toBe(11 * XP_RULES.correct + XP_RULES.goalDay);
  });

  it('question XP stops at the daily cap; the next day pays again', async () => {
    const u = (await createTestUser(db)).id;
    await asSuperuser(db, `select app_private.xp_award($1, 'CORRECT', 'seed', $2, '2026-12-01T04:00:00Z', null, null)`, [u, XP_RULES.dailyQuestionCap - 5]);
    await answer(u, 0, true, '2026-12-01T05:00:00Z');
    expect(await total(u)).toBe(XP_RULES.dailyQuestionCap - 5);
    await answer(u, 1, true, '2026-12-02T05:00:00Z');
    expect(await total(u)).toBe(XP_RULES.dailyQuestionCap - 5 + XP_RULES.correct);
  });
});

describe('totals', () => {
  it('weeks run Monday to Sunday IST and the running totals equal the ledger', async () => {
    const u = (await createTestUser(db)).id;
    await answer(u, 0, true, '2026-12-06T18:00:00Z'); // Sunday 23:30 IST
    await answer(u, 1, true, '2026-12-06T19:00:00Z'); // Monday 00:30 IST
    const weeks = await asSuperuser<{ w: string; xp: number }>(db, `select week_start::text as w, xp from user_xp_weekly where user_id=$1 order by 1`, [u]);
    expect(weeks).toEqual([{ w: '2026-11-30', xp: 10 }, { w: '2026-12-07', xp: 10 }]);
    const drift = await asSuperuser(db, `select x.user_id from user_xp x where x.total_xp <> (select coalesce(sum(e.xp), 0) from xp_events e where e.user_id = x.user_id)`);
    expect(drift).toEqual([]);
  });

  it('a finished paper pays once per paper, and only with half of it answered', async () => {
    const u = (await createTestUser(db)).id;
    const paper = (await one<{ id: string }>(db, `insert into exam_papers (exam_id, year, slug, title) values ((select id from exams where slug='jee-main'), 2025, 'xp-test-paper', 'XP test paper') returning id`)).id;
    const sit = async (answered: number) => {
      const s = await one<{ id: string }>(
        db,
        `insert into practice_sessions (user_id, client_request_id, mode, exam_id, paper_id, question_ids, attempted_count)
         values ($1, gen_random_uuid(), 'PYQ_PAPER', (select id from exams where slug='jee-main'), $2, $3::uuid[], $4) returning id`,
        [u, paper, `{${qs.slice(0, 10).map((q) => q.id).join(',')}}`, answered],
      );
      await asSuperuser(db, `update practice_sessions set status='COMPLETED', completed_at=now() where id=$1`, [s.id]);
    };
    await sit(4);
    expect(await total(u)).toBe(0);
    await sit(5);
    expect(await total(u)).toBe(XP_RULES.paper);
    await sit(10);
    expect(await total(u)).toBe(XP_RULES.paper);
  });

  it('the opening balance equals what the app showed before (10 per correct, 2 per wrong)', async () => {
    const u = (await createTestUser(db)).id;
    for (const [d, a, c] of [['2026-03-01', 10, 7], ['2026-12-01', 4, 0]] as const) {
      await asSuperuser(db, `insert into daily_activity values ($1, $2::date, $3, $4, 0, now(), now())`, [u, d, a, c]);
    }
    const file = readFileSync(resolve(fileURLToPath(import.meta.url), '../../migrations/0038_xp_leaderboard.sql'), 'utf8');
    const backfill = file.slice(file.indexOf('-- Opening balances'), file.indexOf('-- Triggers fire in name order'));
    await asSuperuser(db, 'delete from xp_events');
    await asSuperuser(db, 'delete from user_xp');
    await asSuperuser(db, 'delete from user_xp_weekly');
    for (const stmt of backfill.replace(/^--.*$/gm, '').split(/;\s*\n/).filter((x) => x.trim())) await asSuperuser(db, stmt);
    expect(await total(u)).toBe(7 * 10 + 3 * 2 + 4 * 2);
  });
});

describe('access', () => {
  it('students cannot read or write XP tables directly, and can set their own visibility only to a known value', async () => {
    const u = await createTestUser(db);
    const as = (sql: string, p: unknown[] = []) => db.withUser({ sub: u.id, role: 'authenticated' }, (tx) => tx.query(sql, p));
    await expectPgError(as(`select * from xp_events`), { code: '42501' });
    await expectPgError(as(`update user_xp set total_xp = 99999 where user_id=$1`, [u.id]), { code: '42501' });
    await expectPgError(as(`insert into user_xp_weekly (week_start, user_id, xp) values (current_date, $1, 9999)`, [u.id]), { code: '42501' });
    await as(`update profiles set leaderboard_visibility='HIDDEN' where id=$1`, [u.id]);
    await expectPgError(as(`update profiles set leaderboard_visibility='ADMIN' where id=$1`, [u.id]), { code: '23514' });
  });
});
