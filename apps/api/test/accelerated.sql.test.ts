import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, createTestUser, type TestDb } from '@projectx/db/testing';
import { redactRazorpayEvent } from '../src/billing/service';
import { parseConfig } from '../src/config';
import { loadPatterns, loadPredictedPaper } from '../src/content/accelerated-learning';
import { createSqlStore } from '../src/repositories/sql/store';
import { makeHarness, SECRET, token, type Harness } from './helpers';

type J = { data?: any; meta?: any; error?: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const j = async (r: Response): Promise<J> => (await r.json()) as J;

const env = {
  APP_ENV: 'test', AUTH_MODE: 'test', TEST_JWT_SECRET: SECRET,
  SIGNING_SECRET: 'sign-secret-sign-secret-sign-secret-1234',
  IP_HASH_SECRET: 'ip-secret-ip-secret-ip-secret-ip-secret-1234',
  PUBLIC_ASSETS_BASE_URL: 'https://assets.test', FILES_BASE_URL: 'https://api.test/api/v1/files', CORS_ALLOWED_ORIGINS: 'https://app.test',
  // Payments on: the Free plan's limits apply (2 full papers a month).
  RAZORPAY_KEY_ID: 'rzp_test_dummy', RAZORPAY_KEY_SECRET: 'dummy-secret-dummy-secret', RAZORPAY_WEBHOOK_SECRET: 'whsec-dummy-whsec-dummy',
};
const FREE = 'test-predicted-01';
const PLUS = 'test-predicted-02';
const CHAPTER = 'jee-main-physics-electrostatics';
const MARK = 'zqxpredicted';

const paper = (slug: string, tier: 'FREE' | 'PREMIUM') => ({
  slug, title: `Test ${slug}`, code: slug, exam: 'jee-main', year: 2027, access_tier: tier, summary: 'About this paper',
  sections: [
    {
      subject: 'jee-main-physics',
      questions: [
        { n: 1, chapter: CHAPTER, topic: 'Charge', difficulty: 'EASY', type: 'SINGLE_MCQ', seconds: 60, stem: `${MARK} ${slug} one`, options: ['1', '2', '3', '4'], answer: 'B', steps: [{ title: 'Do', text: 'So.' }] },
        { n: 2, chapter: CHAPTER, topic: 'Field', difficulty: 'HARD', type: 'NUMERICAL', seconds: 120, stem: `${MARK} ${slug} two`, answer: 7, steps: [{ text: 'So.' }] },
      ],
    },
  ],
});

let db: TestDb;
let h: Harness;
let pyqs: string[] = [];
const sql = <T = Record<string, unknown>>(q: string, p: unknown[] = []) => db.withService(async (tx) => (await tx.query<T>(q, p)).rows);
async function user(plus?: 'active' | 'expired' | 'revoked') {
  const u = await createTestUser(db, { email: `a${Math.random().toString(36).slice(2, 10)}@test.local` });
  if (plus) {
    const [e] = await sql<{ id: string }>(
      `insert into billing_entitlements (user_id, source, starts_at, ends_at, note)
       values ($1, 'SUPPORT_GRANT', now() - interval '40 days', now() + make_interval(days => $2), 'test') returning id`,
      [u.id, plus === 'expired' ? -1 : 30],
    );
    if (plus === 'revoked') await sql(`update billing_entitlements set revoked_at = now() where id = $1`, [e!.id]);
  }
  return { id: u.id, t: await token(u.id) };
}
const start = (t: string | undefined, slug: string) =>
  h.req('/practice/sessions', { method: 'POST', ...(t ? { token: t } : {}), json: { client_request_id: crypto.randomUUID(), mode: 'PYQ_PAPER', exam: 'jee-main', paper: slug } });

beforeAll(async () => {
  db = await createTestDb({ fixtures: true });
  h = makeHarness({ store: createSqlStore(db), db });
  h.deps.config = parseConfig(env);
  await db.withService(async (tx) => {
    expect((await loadPredictedPaper(tx, paper(FREE, 'FREE'))).inserted).toBe(2);
    expect((await loadPredictedPaper(tx, paper(PLUS, 'PREMIUM'))).inserted).toBe(2);
    expect((await loadPredictedPaper(tx, paper(FREE, 'FREE'))).inserted).toBe(0);
  });
  // Six published past questions of one paper in one chapter, to hang patterns on.
  const [ref] = await sql<{ exam: string; subject: string; chapter: string; source: string }>(
    `select e.id as exam, s.id as subject, c.id as chapter, (select id from sources where code = 'PROJECTX_AI') as source
       from chapters c join subjects s on s.id = c.subject_id join exams e on e.id = s.exam_id where c.slug = $1`, [CHAPTER]);
  const [p] = await sql<{ id: string }>(`insert into exam_papers (exam_id, slug, title, year, paper_code) values ($1, 'test-pyq', 'Test PYQ', 2025, 'T1') returning id`, [ref!.exam]);
  for (let i = 0; i < 6; i++) {
    const key = JSON.stringify({ type: 'NUMERICAL', accepted_ranges: [{ min: String(i), max: String(i) }], display_value: String(i) });
    const [q] = await sql<{ id: string }>(
      `insert into questions (exam_id, subject_id, chapter_id, paper_id, origin, question_type, difficulty, year, question_number, question_text, structured_content, answer_key,
          answer_key_source, source_id, ingestion_status, verification_status)
       values ($1,$2,$3,$4,'PYQ','NUMERICAL','EASY',2025,$5,$6,'[{"type":"paragraph","text":"x"}]',$7::jsonb,'OFFICIAL',$8,'CHECKED','OFFICIAL_KEY_MATCHED') returning id`,
      [ref!.exam, ref!.subject, ref!.chapter, p!.id, String(i + 1), `Past question ${i}`, key, ref!.source]);
    const [s] = await sql<{ id: string }>(
      `insert into solution_versions (question_id, final_answer, steps, provenance, review_status) values ($1, $2::jsonb, '[]', 'AI_GENERATED', 'APPROVED') returning id`, [q!.id, key]);
    await sql(`update questions set current_solution_id = $2, publication_status = 'PUBLISHED' where id = $1`, [q!.id, s!.id]);
    pyqs.push(q!.id);
  }
  const pattern = (title: string, access_tier: string, questions: string[]) => ({
    title, asks: `asks ${title}`, concepts: ['c'], formulas: [{ name: 'f', latex: 'x' }], approach: ['do'], traps: ['trap'], access_tier, questions, representative: [questions[0]!],
  });
  await db.withService(async (tx) => {
    const file = { chapter: CHAPTER, patterns: [pattern('Open one', 'FREE', pyqs.slice(0, 3)), pattern('Locked one', 'PREMIUM', pyqs.slice(3)), pattern('Too rare', 'FREE', [crypto.randomUUID()])] };
    expect(await loadPatterns(tx, file)).toMatchObject({ patterns: 2, questions: 6, skipped: 1 });
    expect(await loadPatterns(tx, file)).toMatchObject({ patterns: 2, questions: 6 });
  });
});
afterAll(() => db.close());

describe('predicted papers', () => {
  it('are listed only when asked for, never among previous-year papers', async () => {
    const pyq = (await j(await h.req('/public/papers?exam=jee-main'))).data as { slug: string }[];
    expect(pyq.some((p) => p.slug === FREE || p.slug === PLUS)).toBe(false);
    const pred = (await j(await h.req('/public/papers?exam=jee-main&kind=PREDICTED'))).data as { slug: string; kind: string; access_tier: string; summary: string }[];
    expect(pred.map((p) => [p.slug, p.kind, p.access_tier]).sort()).toEqual([[FREE, 'PREDICTED', 'FREE'], [PLUS, 'PREDICTED', 'PREMIUM']]);
  });

  it('Paper 01 starts for a Free account and never uses the monthly allowance', async () => {
    const u = await user();
    for (let i = 0; i < 3; i++) {
      const r = await start(u.t, FREE);
      expect(r.status).toBe(201);
      const s = (await j(r)).data;
      expect(s.questions).toHaveLength(2);
      expect(JSON.stringify(s)).not.toContain('correct_option_ids');
      expect((await h.req(`/practice/sessions/${s.session.id}/complete`, { method: 'POST', token: u.t, json: {} })).status).toBeLessThan(300);
    }
    expect(await sql(`select 1 from billing_full_paper_usage where user_id = $1`, [u.id])).toHaveLength(0);
  });

  it.each([['logged out', undefined, 401], ['free', 'free', 403], ['expired', 'expired', 403], ['revoked (refunded)', 'revoked', 403], ['active Plus', 'active', 201]] as const)(
    'Paper 02, %s: %s -> %i', async (_n, who, status) => {
      const u = who ? await user(who === 'free' ? undefined : who) : undefined;
      const r = await start(u?.t, PLUS);
      expect(r.status).toBe(status);
      const body = await j(r);
      if (status === 403) expect(body.error.details).toMatchObject({ reason: 'PREMIUM_REQUIRED', feature: 'predicted_papers' });
      if (status !== 201) expect(JSON.stringify(body)).not.toContain(MARK);
    });

  it('questions never reach lists, search, question pages, the sitemap or chapter practice', async () => {
    const plus = await user('active');
    const qs = await sql<{ id: string; slug: string }>(`select id, slug from questions where paper_only`);
    expect(qs).toHaveLength(4);
    for (const path of [`/practice/questions?exam=jee-main&chapter=${CHAPTER}`, `/public/chapters/${CHAPTER}`, `/public/search?q=${MARK}`, '/public/sitemap/questions', '/public/exams/jee-main', `/public/papers/${FREE}/questions`, `/public/papers/${PLUS}/questions`]) {
      const res = await h.req(path, { token: plus.t });
      if (!path.includes('/papers/')) expect(res.status, path).toBe(200);
      const text = await res.text();
      expect(text).not.toContain(MARK);
      for (const q of qs) expect(text).not.toContain(q.slug);
    }
    const free = await user();
    for (const q of qs) {
      expect((await h.req(`/public/questions/${q.slug}`)).status).toBe(404);
      expect((await h.req(`/public/questions/${q.slug}`, { token: free.t })).status).toBe(404);
    }
    const s = (await j(await h.req('/practice/sessions', { method: 'POST', token: plus.t, json: { client_request_id: crypto.randomUUID(), mode: 'CHAPTER', exam: 'jee-main', chapter: CHAPTER, size: 50 } }))).data;
    expect(s.questions.length).toBeGreaterThan(0);
    expect(JSON.stringify(s)).not.toContain(MARK);
  });

  it('a Free account cannot answer a locked paper question to read its answer', async () => {
    const u = await user();
    const [q] = await sql<{ id: string }>(`select id from questions where paper_only and access_tier = 'PREMIUM' and question_type = 'NUMERICAL'`);
    const r = await h.req('/practice/attempts', { method: 'POST', token: u.t, json: { client_attempt_id: crypto.randomUUID(), question_id: q!.id, response: { type: 'NUMERICAL', value: '1' } } });
    expect(r.status).toBeGreaterThanOrEqual(403);
  });
});

describe('question patterns', () => {
  it('a visitor, a Free and an expired account see titles and counts only, even for a row stored as FREE', async () => {
    await sql(`update question_patterns set access_tier = 'FREE' where title = 'Open one'`);
    for (const t of [undefined, (await user()).t, (await user('expired')).t]) {
      const d = (await j(await h.req(`/patterns/${CHAPTER}`, t ? { token: t } : {}))).data;
      expect(d.patterns).toHaveLength(2);
      for (const p of d.patterns) expect(p).toMatchObject({ locked: true, count: 3, asks: null, approach: [], questions: [], sittings: [] });
      expect(JSON.stringify(d)).not.toContain('asks ');
    }
  });
  it('Plus sees everything, and the locked version is not cached for everyone', async () => {
    const u = await user('active');
    const r = await h.req(`/patterns/${CHAPTER}`, { token: u.t });
    expect(r.headers.get('cache-control') ?? '').not.toContain('public');
    expect((await j(r)).data.patterns.every((p: { locked: boolean }) => !p.locked)).toBe(true);
  });
  it('practising a pattern needs Plus and uses only its questions', async () => {
    const [open] = await sql<{ slug: string }>(`select slug from question_patterns where title = 'Open one'`);
    const go = (t: string) =>
      h.req('/practice/sessions', { method: 'POST', token: t, json: { client_request_id: crypto.randomUUID(), mode: 'CHAPTER', exam: 'jee-main', chapter: CHAPTER, pattern: open!.slug, size: 20 } });
    const no = await go((await user()).t);
    expect(no.status).toBe(403);
    expect((await j(no)).error.details.feature).toBe('pattern_notebook');
    const yes = await go((await user('active')).t);
    expect(yes.status).toBe(201);
    expect((await j(yes)).data.questions.map((q: { id: string }) => q.id).sort()).toEqual(pyqs.slice(0, 3).sort());
  });
  it('the index lists the chapter with no free patterns', async () => {
    const d = (await j(await h.req('/patterns?exam=jee-main'))).data;
    expect(d.chapters).toHaveLength(1);
    expect(d.chapters[0]).toMatchObject({ pattern_count: 2, free_count: 0, question_count: 6 });
    expect(d.coverage).toMatchObject({ questions: 6, papers: 1, years: [2025] });
  });
});

describe('pattern loader', () => {
  it('stores every pattern as Plus, whatever the file says', async () => {
    await db.withService((tx) => loadPatterns(tx, { chapter: CHAPTER, patterns: [{ title: 'Open one', asks: 'asks Open one', concepts: [], formulas: [], approach: ['do'], traps: [], access_tier: 'FREE', questions: pyqs.slice(0, 3), representative: [] }] }));
    expect(await sql(`select access_tier::text as t from question_patterns`)).toEqual([{ t: 'PREMIUM' }]);
  });
});

describe('sign-up declaration', () => {
  it('stores what was declared and when; a client cannot set the time', async () => {
    const u = await user();
    const r = await h.req('/users/me', { method: 'PATCH', token: u.t, json: { consent: { basis: 'GUARDIAN', terms_version: '2026-12' } } });
    expect(r.status).toBe(200);
    const [p] = await sql<{ consent_basis: string; terms_version: string; at: Date | null }>(`select consent_basis, terms_version, terms_accepted_at as at from profiles where id = $1`, [u.id]);
    expect(p).toMatchObject({ consent_basis: 'GUARDIAN', terms_version: '2026-12' });
    expect(p!.at).not.toBeNull();
    expect((await h.req('/users/me', { method: 'PATCH', token: u.t, json: { consent: { basis: 'NOPE', terms_version: 'x' } } })).status).toBeGreaterThanOrEqual(400);
  });

  it('accepts terms without a basis: consent_basis stays null, terms_version and time are saved', async () => {
    const u = await user();
    const r = await h.req('/users/me', { method: 'PATCH', token: u.t, json: { consent: { terms_version: '2026-12' } } });
    expect(r.status).toBe(200);
    const [p] = await sql<{ consent_basis: string | null; terms_version: string; at: Date | null }>(`select consent_basis, terms_version, terms_accepted_at as at from profiles where id = $1`, [u.id]);
    expect(p).toMatchObject({ consent_basis: null, terms_version: '2026-12' });
    expect(p!.at).not.toBeNull();
  });
});

it('a stored payment event keeps no contact or payment-instrument details', () => {
  const out = redactRazorpayEvent({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'o', amount: 100, email: 'a@b.c', contact: '+91', vpa: 'x@upi', card: { last4: '1111' }, notes: { user_id: 'u' } } } } });
  expect(out).toEqual({ event: 'payment.captured', created_at: null, payload: { payment: { entity: { id: 'pay_1', order_id: 'o', amount: 100 } } } });
});
