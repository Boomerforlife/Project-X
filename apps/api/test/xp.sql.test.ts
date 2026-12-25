/** XP over the API: awards on submit, the summary, and who sees what on the leaderboard. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LeaderboardSchema, XP_RULES, XpSummarySchema, levelForXp, levelStart } from '@projectx/contracts';
import { createTestDb, createTestUser, type TestDb } from '@projectx/db/testing';
import { ACTIVITY_TABLES } from '../src/lib/response-cache';
import { createSqlStore } from '../src/repositories/sql/store';
import { aliasFor, publicName, shortName } from '../src/xp/alias';
import { istDates } from '../src/xp/service';
import { makeHarness, token, type Harness } from './helpers';

type J = { data?: any; meta?: any; error?: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const j = async (r: Response): Promise<J> => (await r.json()) as J;

let db: TestDb;
let h: Harness;
const sql = <T = Record<string, unknown>>(q: string, p: unknown[] = []) => db.withService(async (tx) => (await tx.query<T>(q, p)).rows);

beforeAll(async () => {
  db = await createTestDb({ fixtures: true });
  h = makeHarness({ store: createSqlStore(db), db });
}, 120_000);
afterAll(() => db.close());

let n = 0;
async function student(name: string, xp: number, visibility = 'ALIAS') {
  const email = `xp${n++}@private.test`;
  const u = await createTestUser(db, { email });
  await sql(`update profiles set display_name=$2, leaderboard_visibility=$3 where id=$1`, [u.id, name, visibility]);
  if (xp) await sql(`select app_private.xp_award($1, 'OPENING', 'opening', $2, now() + ($3 || ' ms')::interval, null, null)`, [u.id, xp, n]);
  return { id: u.id, email, t: await token(u.id, { email }) };
}
const board = async (t: string, q = '') => j(await h.req(`/leaderboard${q}`, { token: t }));

describe('egress', () => {
  it('answers never change the public content fingerprint, so the 24 h response cache survives practice', async () => {
    // A student-owned table left out of ACTIVITY_TABLES empties every public cache whenever somebody answers.
    const owned = await sql<{ t: string }>(`select table_name as t from information_schema.columns where table_schema='public' and column_name='user_id'`);
    expect(owned.map((r) => r.t).filter((t) => !(ACTIVITY_TABLES as readonly string[]).includes(t))).toEqual([]);
  });
});

describe('names', () => {
  it('shows a first name and initial, and refuses anything that is not a name', () => {
    expect(shortName('Aarav Kumar Sharma')).toBe('Aarav S.');
    expect(shortName('आरव शर्मा')).toBe('आरव श.');
    expect(shortName('Zoya')).toBe('Zoya');
    for (const bad of ['http://x.io', '@handle', '9876543210', 'me@mail.com', '', null, 'a'.repeat(30)]) expect(shortName(bad)).toBeNull();
    expect(publicName('u1', 'www.spam.com', 'NAME')).toBe(aliasFor('u1'));
    expect(publicName('u1', 'Aarav S', 'ALIAS')).toBe(aliasFor('u1'));
    expect(aliasFor('u1')).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+ \d{3}$/);
  });
});

describe('levels and weeks', () => {
  it('level boundaries are exact', () => {
    for (let l = 1; l < 60; l++) {
      expect(levelForXp(levelStart(l)).level).toBe(l);
      expect(levelForXp(levelStart(l + 1) - 1)).toMatchObject({ level: l, toNext: 1 });
    }
  });
  it('the IST week starts on Monday', () => {
    expect(istDates(new Date('2026-12-06T18:00:00Z'))).toEqual({ today: '2026-12-06', weekStart: '2026-11-30' });
    expect(istDates(new Date('2026-12-06T18:30:00Z'))).toEqual({ today: '2026-12-07', weekStart: '2026-12-07' });
  });
});

describe('submitting answers', () => {
  it('returns what the answer earned, once, and the summary agrees', async () => {
    const u = await student('Solo Student', 0);
    const [q] = await sql<{ id: string; opt: string }>(
      `select q.id, (select o.id from question_options o where o.question_id=q.id and o.label = 'B') as opt from questions q where q.slug='demo-constant-acceleration-distance'`,
    );
    const submit = async (id = crypto.randomUUID()) =>
      j(await h.req('/practice/attempts', { method: 'POST', token: u.t, json: { client_attempt_id: id, question_id: q!.id, response: { type: 'SINGLE_MCQ', option_id: q!.opt }, time_spent_ms: 20_000 } }));
    const id = crypto.randomUUID();
    expect((await submit(id)).data.xp).toEqual({ earned: XP_RULES.correct, kind: 'CORRECT', goal_day: false });
    expect((await submit(id)).data.xp).toBeUndefined(); // network retry of the same answer
    expect((await submit()).data.xp).toEqual({ earned: 0, kind: null, goal_day: false }); // the same question again
    const s = XpSummarySchema.parse((await j(await h.req('/users/me/xp', { token: u.t }))).data);
    expect(s).toMatchObject({ total: 10, today: 10, this_week: 10, level: 1, goal_day: { answers: 1, needed: 10, earned: false } });
    expect(s.breakdown).toEqual([{ kind: 'CORRECT', xp: 10, count: 1 }]);
  });

  it('a finished session says what it earned, on completion and when reopened', async () => {
    const u = await student('Session Student', 0);
    const [q] = await sql<{ id: string; opt: string; ch: string; exam: string }>(
      `select q.id, c.slug as ch, e.slug as exam, (select o.id from question_options o where o.question_id=q.id and o.label = 'B') as opt
         from questions q join chapters c on c.id=q.chapter_id join exams e on e.id=q.exam_id where q.slug='demo-constant-acceleration-distance'`,
    );
    const made = await j(await h.req('/practice/sessions', { method: 'POST', token: u.t, json: { client_request_id: crypto.randomUUID(), mode: 'CHAPTER', exam: q!.exam, chapter: q!.ch, size: 5 } }));
    const id = made.data.id ?? made.data.session.id;
    await h.req('/practice/attempts', { method: 'POST', token: u.t, json: { client_attempt_id: crypto.randomUUID(), session_id: id, question_id: q!.id, response: { type: 'SINGLE_MCQ', option_id: q!.opt }, time_spent_ms: 20_000 } });
    expect((await j(await h.req(`/practice/sessions/${id}/complete`, { method: 'POST', token: u.t }))).data.xp_earned).toBe(XP_RULES.correct);
    expect((await j(await h.req(`/practice/sessions/${id}`, { token: u.t }))).data.xp_earned).toBe(XP_RULES.correct);
  });

  it('a new student has an empty summary, not an error', async () => {
    const u = await student('Fresh Start', 0);
    expect((await j(await h.req('/users/me/xp', { token: u.t }))).data).toMatchObject({ total: 0, level: 1, today: 0, this_week: 0, breakdown: [] });
    expect((await board(u.t)).data.me).toMatchObject({ rank: null, xp: 0, xp_to_next: null });
  });
});

describe('leaderboard', () => {
  it('needs an account', async () => {
    expect((await h.req('/leaderboard')).status).toBe(401);
  });

  it('ranks with shared places, hides who asked to be hidden, and leaks no identity', async () => {
    await sql('delete from user_xp');
    await sql('delete from user_xp_weekly');
    await sql('delete from xp_events');
    const top = await student('Meera Joshi', 500, 'NAME');
    const tieA = await student('Tie First', 300);
    const tieB = await student('Tie Second', 300);
    const low = await student('Low One', 100);
    const ghost = await student('Ghost Student', 900, 'HIDDEN');

    const res = await board(low.t);
    const d = LeaderboardSchema.parse(res.data);
    expect(d.rows.map((r) => [r.rank, r.xp])).toEqual([[1, 500], [2, 300], [2, 300], [4, 100]]);
    expect(d.rows[0]!.name).toBe('Meera J.');
    expect(d.rows[1]!.name).toBe(aliasFor(tieA.id));
    expect(d.rows[3]!.is_you).toBe(true);
    expect(d.total_ranked).toBe(4);
    expect(d.me).toMatchObject({ rank: 4, xp: 100, xp_to_next: 201, visibility: 'ALIAS' });
    const raw = JSON.stringify(res);
    for (const u of [top, tieA, tieB, low, ghost]) for (const s of [u.id, u.email]) expect(raw).not.toContain(s);
    expect(raw).not.toContain('Joshi');
    expect(raw).not.toContain('Tie');

    expect((await board(tieB.t)).data.me).toMatchObject({ rank: 2, xp_to_next: 201 });
    expect((await board(top.t)).data.me).toMatchObject({ rank: 1, xp_to_next: null });
    expect((await board(ghost.t)).data.me).toMatchObject({ rank: null, xp: 900, visibility: 'HIDDEN' });
  });

  it('visibility is changed through the profile and takes effect at once', async () => {
    const u = await student('Kabir Singh', 50);
    const r = await j(await h.req('/users/me', { method: 'PATCH', token: u.t, json: { leaderboard_visibility: 'NAME' } }));
    expect(r.data.leaderboard_visibility).toBe('NAME');
    expect((await board(u.t)).data.me.name).toBe('Kabir S.');
    expect((await h.req('/users/me', { method: 'PATCH', token: u.t, json: { leaderboard_visibility: 'EVERYONE' } })).status).toBe(400);
  });

  it('a chosen nickname replaces the generated one and can be undone', async () => {
    const a = await student('Nick One', 40);
    const b = await student('Nick Two', 40);
    const save = async (t: string, v: string | null) => h.req('/users/me', { method: 'PATCH', token: t, json: { leaderboard_alias: v } });
    const me = (await j(await h.req('/users/me', { token: a.t }))).data;
    expect(me).toMatchObject({ leaderboard_alias: null, leaderboard_default_alias: aliasFor(a.id) });
    expect((await j(await save(a.t, '  Night   Owl '))).data.leaderboard_alias).toBe('Night Owl');
    expect((await board(a.t)).data.me.name).toBe('Night Owl');
    expect((await board(b.t)).data.rows.map((r: { name: string }) => r.name)).toContain('Night Owl');
    // Any text goes, shared names included; only the length is cut.
    for (const v of ['Night Owl', 'x', '<b>hi</b>', '🐈 cat.exe', 'O\'Neil "99"']) expect((await j(await save(b.t, v))).data.leaderboard_alias).toBe(v);
    expect((await j(await save(b.t, 'z'.repeat(50)))).data.leaderboard_alias).toBe('z'.repeat(30));
    expect((await j(await save(b.t, '   '))).data.leaderboard_alias).toBeNull();
    await save(a.t, null);
    expect((await board(a.t)).data.me.name).toBe(aliasFor(a.id));
  });

  it('last week is not on this week’s board but stays in all time; pages do not overlap', async () => {
    const old = await student('Old Timer', 0);
    await sql(`select app_private.xp_award($1, 'OPENING', 'opening', 9999, now() - interval '8 days', null, null)`, [old.id]);
    expect((await board(old.t)).data.me.rank).toBeNull();
    expect((await board(old.t, '?period=all')).data.me.rank).toBe(1);
    for (let i = 0; i < 28; i++) await student(`P${i}`, 10);
    const p1 = (await board(old.t, '?period=all')).data;
    const p2 = (await board(old.t, '?period=all&page=2')).data;
    expect(p1.has_more).toBe(true);
    expect(p1.rows).toHaveLength(25);
    expect(p2.has_more).toBe(false);
    expect(p1.rows.length + p2.rows.length).toBe(p1.total_ranked);
    // A tie that crosses the page break keeps its shared rank.
    expect(p2.rows[0].rank).toBe(p1.rows[24].rank);
    expect((await h.req('/leaderboard?page=21', { token: old.t })).status).toBe(400);
  });
});

describe('seen release', () => {
  it('is saved on the account', async () => {
    const u = await student('Reader', 0);
    expect((await j(await h.req('/users/me', { token: u.t }))).data.last_seen_release).toBeNull();
    await h.req('/users/me', { method: 'PATCH', token: u.t, json: { last_seen_release: '2026-12' } });
    expect((await j(await h.req('/users/me', { token: u.t }))).data.last_seen_release).toBe('2026-12');
    expect((await h.req('/users/me', { method: 'PATCH', token: u.t, json: { last_seen_release: '<b>' } })).status).toBe(400);
  });
});
