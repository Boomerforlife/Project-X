import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, createTestUser, type TestDb } from '@projectx/db/testing';
import { createSqlStore } from '../src/repositories/sql/store';
import { parseConfig } from '../src/config';
import { recommend } from '../src/cuet/service';
import { makeHarness, SECRET, token, type Harness } from './helpers';

type J = { data?: any; meta?: any; error?: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const j = async (r: Response): Promise<J> => (await r.json()) as J;

const env = {
  APP_ENV: 'test',
  AUTH_MODE: 'test',
  TEST_JWT_SECRET: SECRET,
  SIGNING_SECRET: 'sign-secret-sign-secret-sign-secret-1234',
  IP_HASH_SECRET: 'ip-secret-ip-secret-ip-secret-ip-secret-1234',
  PUBLIC_ASSETS_BASE_URL: 'https://assets.test',
  FILES_BASE_URL: 'https://api.test/api/v1/files',
  CORS_ALLOWED_ORIGINS: 'https://app.test',
};

let db: TestDb;
let h: Harness;
let adminT: string;
let reviewerT: string;
const sql = <T = Record<string, unknown>>(q: string, p: unknown[] = []) => db.withService(async (tx) => (await tx.query<T>(q, p)).rows);

async function student(): Promise<{ id: string; t: string }> {
  const u = await createTestUser(db, { email: `c${Math.random().toString(36).slice(2, 10)}@test.local` });
  return { id: u.id, t: await token(u.id) };
}
const item = (n: number, extra: Record<string, unknown> = {}) => ({
  unit: 'electrostatics',
  difficulty: 'EASY',
  stem: `[TEST] CUET physics question number ${n}: which option is correct?`,
  options: [`right ${n}`, `wrong a ${n}`, `wrong b ${n}`, `wrong c ${n}`],
  correct: 'A',
  explanation: [`Option A is right for ${n}.`],
  origin: 'EDITORIAL',
  ...extra,
});

/** Import, approve and publish questions through the real admin endpoints; returns their ids. */
async function publishQuestions(items: Record<string, unknown>[]): Promise<string[]> {
  const r = await j(await h.req('/admin/cuet/questions/import', { method: 'POST', token: adminT, json: { subject: 'physics', items } }));
  const ids: string[] = r.data.items.map((x: { question_id: string }) => x.question_id);
  for (const id of ids) {
    const [sol] = await sql<{ id: string }>(`select id from solution_versions where question_id = $1`, [id]);
    const q = await j(await h.req(`/admin/questions/${id}`, { token: reviewerT }));
    const ap = await h.req(`/admin/questions/${id}/approve`, {
      method: 'POST', token: reviewerT, json: { solution_version_id: sol!.id, expected_row_version: q.data.row_version },
    });
    expect(ap.status).toBe(200);
    const v = (await j(ap)).data.row_version;
    const pub = await h.req(`/admin/questions/${id}/publish`, { method: 'POST', token: adminT, json: { expected_row_version: v } });
    expect(pub.status).toBe(200);
  }
  return ids;
}
async function answerKey(qid: string): Promise<{ right: string; wrong: string }> {
  const [k] = await sql<{ k: { correct_option_ids: string[] } }>(`select answer_key as k from questions where id = $1`, [qid]);
  const right = k!.k.correct_option_ids[0]!;
  const [w] = await sql<{ id: string }>(`select id from question_options where question_id = $1 and id <> $2 limit 1`, [qid, right]);
  return { right, wrong: w!.id };
}

beforeAll(async () => {
  db = await createTestDb({ fixtures: true });
  h = makeHarness({ store: createSqlStore(db), db });
  h.deps.config = parseConfig(env);
  const a = await createTestUser(db, { email: 'cuet-admin@test.local', roles: ['ADMIN'] });
  const r = await createTestUser(db, { email: 'cuet-reviewer@test.local', roles: ['REVIEWER'] });
  adminT = await token(a.id);
  reviewerT = await token(r.id);
});
afterAll(() => db.close());

describe('CUET registry and syllabus', () => {
  it('lists all 37 official papers with codes, categories, provisional syllabi and no fake content', async () => {
    const r = await h.req('/cuet');
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toMatch(/public/);
    const d = (await j(r)).data;
    expect(d.subjects).toHaveLength(37);
    expect(d.subjects.filter((s: { category: string }) => s.category === 'LANGUAGE')).toHaveLength(13);
    expect(d.subjects.filter((s: { category: string }) => s.category === 'DOMAIN')).toHaveLength(23);
    expect(d.subjects.filter((s: { category: string }) => s.category === 'GENERAL').map((s: { official_code: string }) => s.official_code)).toEqual(['501']);
    for (const s of d.subjects) {
      expect(s.official_code).toMatch(/^\d{3}$/);
      expect(s.unit_count).toBeGreaterThan(0);
      expect(s.syllabus).toMatchObject({ label: 'CUET-UG-2026', official_year: 2026, target_year: 2027, provisional: true, verified: true });
      expect(s.syllabus.source_url).toMatch(/^https:\/\//);
      expect(s.content_status).toBe('NOT_STARTED');
      expect(s.published_questions).toBe(0);
    }
    expect(d.pattern).toMatchObject({ questions_per_test: 50, duration_min: 60, marks_correct: 5, marks_wrong: 1, max_subjects: 5, verified: true });
  });

  it('serves a subject with units and topics; unknown subjects 404', async () => {
    const d = (await j(await h.req('/cuet/subjects/physics'))).data;
    expect(d.official_code).toBe('322');
    expect(d.units.length).toBe(9);
    expect(d.units[0].slug).toBe(`cuet-ug-physics-${d.units[0].segment}`);
    expect(d.units.some((u: { topics: unknown[] }) => u.topics.length > 0)).toBe(true);
    expect((await h.req('/cuet/subjects/not-a-subject')).status).toBe(404);
  });

  it('keeps JEE untouched: JEE subjects keep their codes and the JEE exam is unaffected', async () => {
    const rows = await sql<{ code: string }>(`select s.code from subjects s join exams e on e.id = s.exam_id where e.slug = 'jee-main' order by s.sort_order`);
    expect(rows.map((r) => r.code)).toEqual(['PHYSICS', 'CHEMISTRY', 'MATHEMATICS']);
    expect((await h.req('/problems')).status).toBe(200);
  });
});

describe('CUET admin permissions', () => {
  it('students cannot read or write CUET admin; reviewers read but cannot write', async () => {
    const s = await student();
    expect((await h.req('/admin/cuet', { token: s.t })).status).toBe(403);
    expect((await h.req('/admin/cuet')).status).toBe(401);
    expect((await h.req('/admin/cuet', { token: reviewerT })).status).toBe(200);
    const imp = { subject: 'physics', items: [item(900)] };
    expect((await h.req('/admin/cuet/questions/import', { method: 'POST', token: s.t, json: imp })).status).toBe(403);
    expect((await h.req('/admin/cuet/questions/import', { method: 'POST', token: reviewerT, json: imp })).status).toBe(403);
    expect((await h.req('/admin/cuet/subjects/physics', { method: 'PATCH', token: reviewerT, json: { name: 'x y' } })).status).toBe(403);
  });
});

describe('CUET question import and verification', () => {
  it('validates, rejects unlicensed PYQs and duplicates, and imports drafts that stay hidden until verified', async () => {
    const dry = await j(await h.req('/admin/cuet/questions/import', {
      method: 'POST', token: adminT,
      json: {
        subject: 'physics', dry_run: true,
        items: [item(1), item(1), item(2, { unit: 'nope' }), item(3, { origin: 'PYQ', year: 2025, source_code: 'NTA' }), item(4, { correct: 'E' })],
      },
    }));
    expect(dry.data.items.map((x: { status: string }) => x.status)).toEqual(['VALID', 'DUPLICATE', 'INVALID', 'INVALID', 'INVALID']);
    expect(dry.data.created).toBe(0);
    expect(dry.data.items[3].message).toMatch(/not approved/);

    const real = await j(await h.req('/admin/cuet/questions/import', { method: 'POST', token: adminT, json: { subject: 'physics', items: [item(10)] } }));
    expect(real.data.created).toBe(1);
    const [q] = await sql<{ publication_status: string; verification_status: string; marks: string; negative_marks: string; origin: string }>(
      `select publication_status, verification_status, marks, negative_marks, origin from questions where id = $1`,
      [real.data.items[0].question_id],
    );
    expect(q).toMatchObject({ publication_status: 'DRAFT', verification_status: 'HUMAN_REVIEW_REQUIRED', origin: 'EDITORIAL' });
    expect(Number(q!.marks)).toBe(5);
    expect(Number(q!.negative_marks)).toBe(1);
    const again = await j(await h.req('/admin/cuet/questions/import', { method: 'POST', token: adminT, json: { subject: 'physics', items: [item(10)] } }));
    expect(again.data.items[0].status).toBe('DUPLICATE');
    expect((await j(await h.req('/cuet/subjects/physics'))).data.published_questions).toBe(0);
    const ov = (await j(await h.req('/admin/cuet', { token: adminT }))).data;
    expect(ov.content.awaiting_verification).toBeGreaterThanOrEqual(1);
  });

  it('the pilot draft file (research/cuet/pilot) passes a dry-run import against the real syllabus', async () => {
    const pilot = JSON.parse(readFileSync(new URL('../../../research/cuet/pilot/physics-pilot.json', import.meta.url), 'utf8'));
    expect(pilot.dry_run).toBe(true);
    const r = await j(await h.req('/admin/cuet/questions/import', { method: 'POST', token: adminT, json: pilot }));
    expect(r.data.items.filter((x: { status: string }) => x.status !== 'VALID')).toEqual([]);
    expect(r.data.created).toBe(0);
  });

  it('AI-generated imports carry an AI_GENERATED solution and origin', async () => {
    const r = await j(await h.req('/admin/cuet/questions/import', {
      method: 'POST', token: adminT, json: { subject: 'physics', items: [item(20, { origin: 'AI_GENERATED' })] },
    }));
    const id = r.data.items[0].question_id;
    const [row] = await sql<{ origin: string; provenance: string }>(
      `select q.origin, s.provenance from questions q join solution_versions s on s.question_id = q.id where q.id = $1`,
      [id],
    );
    expect(row).toEqual({ origin: 'AI_GENERATED', provenance: 'AI_GENERATED' });
  });
});

describe('CUET mocks, practice and dashboard', () => {
  let qids: string[] = [];
  beforeAll(async () => {
    qids = await publishQuestions([item(101), item(102, { difficulty: 'MEDIUM' }), item(103)]);
  });

  it('published questions count, and chapter practice works through the shared engine', async () => {
    const d = (await j(await h.req('/cuet/subjects/physics'))).data;
    expect(d.published_questions).toBe(3);
    expect(d.content_status).toBe('IN_PROGRESS');
    const s = await student();
    const unit = d.units.find((u: { segment: string }) => u.segment === 'electrostatics');
    const r = await h.req('/practice/sessions', {
      method: 'POST', token: s.t,
      json: { client_request_id: crypto.randomUUID(), mode: 'CHAPTER', exam: 'cuet-ug', subject: 'cuet-ug-physics', chapter: unit.slug, size: 10 },
    });
    expect(r.status).toBe(201);
    expect((await j(r)).data.questions).toHaveLength(3);
  });

  it('a study-plan diagnostic covers the units of the chosen CUET subjects only', async () => {
    const ov = (await j(await h.req('/cuet'))).data;
    const physics = ov.subjects.find((x: { segment: string }) => x.segment === 'physics');
    const chemistry = ov.subjects.find((x: { segment: string }) => x.segment === 'chemistry');
    // One unit (electrostatics) has published questions with an answer key and a difficulty; nothing else does yet.
    expect(physics.plan_units).toBe(1);
    expect(chemistry.plan_units).toBe(0);

    const s = await student();
    const r = await h.req('/plans/diagnostic', { method: 'POST', token: s.t, json: { client_request_id: crypto.randomUUID(), exam: 'cuet-ug', subjects: ['cuet-ug-physics'] } });
    expect(r.status).toBe(201);
    const d = (await j(r)).data;
    expect(d.questions).toHaveLength(1); // one question from each plannable unit
    expect(qids).toContain(d.questions[0].id);
    const [row] = await sql<{ slug: string }>(`select e.slug from practice_sessions ps join exams e on e.id = ps.exam_id where ps.id = $1`, [d.session.id]);
    expect(row!.slug).toBe('cuet-ug');

    // A CUET candidate takes up to 5 subjects: the diagnostic accepts that many (subjects with nothing to test are skipped).
    const five = ['physics', 'chemistry', 'biology', 'economics', 'english'].map((x) => `cuet-ug-${x}`);
    const r5 = await h.req('/plans/diagnostic', { method: 'POST', token: s.t, json: { client_request_id: crypto.randomUUID(), exam: 'cuet-ug', subjects: five } });
    expect(r5.status).toBe(201);
    // Only subjects with nothing plannable: a clear validation error, not an empty test.
    const none = await h.req('/plans/diagnostic', { method: 'POST', token: s.t, json: { client_request_id: crypto.randomUUID(), exam: 'cuet-ug', subjects: ['cuet-ug-chemistry'] } });
    expect(none.status).toBe(400);
  });

  it('creates, guards and publishes a mock; a student takes it with +5/-1 marking', async () => {
    const short = await h.req('/admin/cuet/mocks', { method: 'POST', token: adminT, json: { subject: 'physics', title: 'Auto mock' } });
    expect(short.status).toBe(422); // only 3 published questions; a full mock needs 50

    const created = await j(await h.req('/admin/cuet/mocks', {
      method: 'POST', token: adminT, json: { subject: 'physics', title: 'Practice mock 1', question_ids: qids },
    }));
    const slug = created.data.slug;
    // 3 questions at the pattern pace (60 min / 50) -> the 5-minute floor; instructions describe this mock, not the full paper.
    expect(created.data).toMatchObject({ publication_status: 'DRAFT', question_count: 3, duration_min: 5, marks_correct: 5, marks_wrong: 1 });
    expect(created.data.instructions[0]).toBe('3 questions, all compulsory, one correct option each.');
    expect((await j(await h.req('/cuet/mocks'))).data).toHaveLength(0);
    expect((await h.req(`/admin/cuet/mocks/${slug}/publish`, { method: 'POST', token: adminT })).status).toBe(200);
    const listed = (await j(await h.req('/cuet/mocks?subject=physics'))).data;
    expect(listed.map((m: { slug: string }) => m.slug)).toEqual([slug]);

    const s = await student();
    const crid = crypto.randomUUID();
    const st = await h.req(`/cuet/mocks/${slug}/sessions`, { method: 'POST', token: s.t, json: { client_request_id: crid } });
    expect(st.status).toBe(201);
    const body = (await j(st)).data;
    expect(body.session).toMatchObject({ ui_mode: 'test', time_limit_sec: 300, total: 3 });
    expect(JSON.stringify(body.questions)).not.toMatch(/answer_key|correct_option|final_answer/);
    const replay = await h.req(`/cuet/mocks/${slug}/sessions`, { method: 'POST', token: s.t, json: { client_request_id: crid } });
    expect(replay.status).toBe(200);
    expect((await j(replay)).data.session.id).toBe(body.session.id);

    const k1 = await answerKey(qids[0]!);
    const k2 = await answerKey(qids[1]!);
    for (const [qid, opt] of [[qids[0]!, k1.right], [qids[1]!, k2.wrong]] as const) {
      const a = await h.req('/practice/attempts', {
        method: 'POST', token: s.t,
        json: { client_attempt_id: crypto.randomUUID(), question_id: qid, session_id: body.session.id, response: { type: 'SINGLE_MCQ', option_id: opt } },
      });
      expect(a.status).toBe(201);
    }
    expect((await h.req(`/practice/sessions/${body.session.id}/complete`, { method: 'POST', token: s.t })).status).toBe(200);
    const an = (await j(await h.req(`/cuet/sessions/${body.session.id}/analysis`, { token: s.t }))).data;
    expect(an).toMatchObject({ total: 3, attempted: 2, correct: 1, wrong: 1, unanswered: 1, score: 4, max_score: 15, status: 'COMPLETED' });
    expect(an.mock.slug).toBe(slug);
    const other = await student();
    expect((await h.req(`/cuet/sessions/${body.session.id}/analysis`, { token: other.t })).status).toBe(404);

    // Unpublishing a question takes down the mock that contains it.
    await sql(`update questions set publication_status = 'DRAFT' where id = $1`, [qids[2]]);
    expect((await j(await h.req('/cuet/mocks'))).data).toHaveLength(0);
    const pub = await h.req(`/admin/cuet/mocks/${slug}/publish`, { method: 'POST', token: adminT });
    expect(pub.status).toBe(422);
    await sql(`update questions set publication_status = 'PUBLISHED' where id = $1`, [qids[2]]);
    expect((await h.req(`/admin/cuet/mocks/${slug}/publish`, { method: 'POST', token: adminT })).status).toBe(200);
  });

  it('a CUET past paper is listed at 60 minutes, runs as a full-paper session and its result names the paper', async () => {
    const slug = 'cuet-ug-2026-05-24-shift-1-physics';
    const [exam] = await sql<{ id: string }>(`select id from exams where slug = 'cuet-ug'`);
    const [p] = await sql<{ id: string }>(
      `insert into exam_papers (exam_id, slug, title, year, exam_date, shift, paper_code)
       values ($1, $2, 'CUET UG 2026 Physics (24 May 2026, Shift 1)', 2026, '2026-05-24', 1, 'CUET-322') returning id`,
      [exam!.id, slug],
    );
    await sql(`update questions set paper_id = $1 where id = any($2::uuid[])`, [p!.id, qids]);
    try {
      // NTA's key lists 4 questions but only 3 are here: not a complete paper (a copy that lost a page).
      await sql(`update exam_papers set expected_questions = 4 where id = $1`, [p!.id]);
      expect((await j(await h.req('/public/papers?exam=cuet-ug'))).data).toHaveLength(0);
      await sql(`update exam_papers set expected_questions = 3 where id = $1`, [p!.id]);
      const list = (await j(await h.req('/public/papers?exam=cuet-ug'))).data;
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({ slug, year: 2026, shift: 1, question_count: 3, duration_min: 60 });
      expect(list[0].sections[0].subject.slug).toBe('cuet-ug-physics');

      const s = await student();
      const st = await h.req('/practice/sessions', {
        method: 'POST', token: s.t,
        json: { client_request_id: crypto.randomUUID(), mode: 'PYQ_PAPER', exam: 'cuet-ug', paper: slug, ui_mode: 'test', time_limit_sec: 3600 },
      });
      expect(st.status).toBe(201);
      const body = (await j(st)).data;
      expect(body.questions).toHaveLength(3);
      expect(body.session).toMatchObject({ ui_mode: 'test', time_limit_sec: 3600 });
      expect((await h.req(`/practice/sessions/${body.session.id}/complete`, { method: 'POST', token: s.t })).status).toBe(200);
      const an = (await j(await h.req(`/cuet/sessions/${body.session.id}/analysis`, { token: s.t }))).data;
      expect(an).toMatchObject({ mock: null, paper: { slug, year: 2026 }, total: 3, attempted: 0, unanswered: 3, status: 'COMPLETED' });
    } finally {
      await sql(`update questions set paper_id = null where id = any($1::uuid[])`, [qids]);
    }
  });

  it('premium mocks need the student Plus pass; a professional-family pass does not unlock them', async () => {
    const m = await j(await h.req('/admin/cuet/mocks', {
      method: 'POST', token: adminT, json: { subject: 'physics', title: 'Plus mock', question_ids: qids, access_tier: 'PREMIUM' },
    }));
    await h.req(`/admin/cuet/mocks/${m.data.slug}/publish`, { method: 'POST', token: adminT });
    const s = await student();
    const start = () => h.req(`/cuet/mocks/${m.data.slug}/sessions`, { method: 'POST', token: s.t, json: { client_request_id: crypto.randomUUID() } });
    expect((await start()).status).toBe(403);
    await sql(
      `insert into billing_entitlements (user_id, source, starts_at, ends_at, note, product_family)
       values ($1, 'SUPPORT_GRANT', now() - interval '1 day', now() + interval '30 days', 'test', 'PROFESSIONAL')`,
      [s.id],
    );
    expect((await start()).status).toBe(403);
    expect((await j(await h.req('/entitlements', { token: s.t }))).data.tier).toBe('FREE');
    await sql(
      `insert into billing_entitlements (user_id, source, starts_at, ends_at, note) values ($1, 'SUPPORT_GRANT', now() - interval '1 day', now() + interval '30 days', 'test')`,
      [s.id],
    );
    expect((await start()).status).toBe(201);
  });

  it('a FREE mock never serves PREMIUM questions to free users', async () => {
    await sql(`update questions set access_tier = 'PREMIUM' where id = $1`, [qids[0]]);
    const bad = await h.req('/admin/cuet/mocks', { method: 'POST', token: adminT, json: { subject: 'physics', title: 'Free but premium q', question_ids: qids } });
    expect(bad.status).toBe(400);
    // A question that turns PREMIUM after a free mock was published locks the mock for free users.
    const free = await j(await h.req('/admin/cuet/mocks', {
      method: 'POST', token: adminT, json: { subject: 'physics', title: 'Free mock two', question_ids: [qids[1], qids[2]] },
    }));
    await h.req(`/admin/cuet/mocks/${free.data.slug}/publish`, { method: 'POST', token: adminT });
    await sql(`update questions set access_tier = 'PREMIUM' where id = $1`, [qids[1]]);
    const s = await student();
    const st = await h.req(`/cuet/mocks/${free.data.slug}/sessions`, { method: 'POST', token: s.t, json: { client_request_id: crypto.randomUUID() } });
    expect(st.status).toBe(403);
    expect((await j(st)).error.details.reason).toBe('PREMIUM_REQUIRED');
    await sql(`update questions set access_tier = 'FREE' where id = any($1::uuid[])`, [qids]);
  });

  it('subject selection is limited to the pattern maximum and drives the dashboard', async () => {
    const s = await student();
    const empty = (await j(await h.req('/me/cuet', { token: s.t }))).data;
    expect(empty.next.kind).toBe('SELECT_SUBJECTS');
    const six = ['english', 'physics', 'chemistry', 'mathematics', 'biology', 'general-aptitude-test'];
    expect((await h.req('/me/cuet/subjects', { method: 'PUT', token: s.t, json: { subjects: six } })).status).toBe(400);
    expect((await h.req('/me/cuet/subjects', { method: 'PUT', token: s.t, json: { subjects: ['physics', 'klingon'] } })).status).toBe(400);
    const ok = await j(await h.req('/me/cuet/subjects', { method: 'PUT', token: s.t, json: { subjects: ['physics', 'english'] } }));
    expect(ok.data.subjects).toEqual(['english', 'physics']);
    const d = (await j(await h.req('/me/cuet', { token: s.t }))).data;
    expect(d.selected.map((x: { segment: string }) => x.segment)).toEqual(['english', 'physics']);
    expect(d.max_subjects).toBe(5);
    expect(d.next.kind).toBe('START_SUBJECT');
    expect(d.next.subject.segment).toBe('physics');
    expect((await h.req('/me/cuet')).status).toBe(401);
    const ov = (await j(await h.req('/admin/cuet', { token: adminT }))).data;
    expect(ov.users.total).toBeGreaterThanOrEqual(1);
    expect(ov.subjects.find((x: { segment: string }) => x.segment === 'physics').selected_by).toBeGreaterThanOrEqual(1);
  });
});

describe('CUET recommendation', () => {
  const sub = (segment: string, published: number, attempted: number) => ({
    segment, slug: `cuet-ug-${segment}`, name: segment, category: 'DOMAIN' as const, content_status: 'IN_PROGRESS' as const,
    published_questions: published, attempted, correct: 0, accuracy: null, last_practiced_at: null,
  });
  it('never sends a student to a subject without questions', () => {
    expect(recommend([sub('history', 0, 0)], [], null).kind).toBe('BROWSE_SUBJECTS');
  });
  it('prefers a weak unit, then a mock after enough practice', () => {
    const weak = [{ subject: { segment: 'physics', name: 'Physics' }, unit: { segment: 'optics', slug: 'cuet-ug-physics-optics', name: 'Optics' }, attempted: 5, accuracy: 0.2 }];
    expect(recommend([sub('physics', 10, 5)], weak, null).kind).toBe('PRACTICE_UNIT');
    const mock = { slug: 'm', segment: 'physics', s_slug: 'cuet-ug-physics', name: 'Physics' };
    expect(recommend([sub('physics', 10, 25)], [], mock).kind).toBe('TAKE_MOCK');
    expect(recommend([sub('physics', 10, 2)], [], mock).kind).toBe('START_SUBJECT');
  });
});
