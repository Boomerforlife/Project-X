import type {
  CuetContentStatus,
  CuetDashboard,
  CuetMockSummary,
  CuetOverview,
  CuetRecommendation,
  CuetSessionAnalysis,
  CuetSubjectDetail,
  CuetSubjectSummary,
  CuetTestPattern,
} from '@projectx/contracts';
import type { Db, SqlTx } from '@projectx/db';
import { ApiError, notFound, validation } from '../lib/errors';
import { iso } from '../lib/http';

/**
 * CUET UG on the shared engine (migrations 0034/0035). Questions, practice sessions and attempts are the ordinary ones;
 * this module adds the subject registry, syllabus, test pattern, subject mocks, subject selection and the dashboard.
 * Counts only ever include PUBLISHED questions with an answer key (publishing needs verification: DB guard 0014).
 */

export const CUET_EXAM_SLUG = 'cuet-ug';
/**
 * A question listed for practice, counts and mocks: its unit is active. Previous-year questions without a unit yet sit in
 * the subject's hidden "Not yet tagged" chapter (migration 0036) and are shown only inside their full past paper.
 */
export const LISTED_Q = 'exists (select 1 from public.chapters lc where lc.id = q.chapter_id and lc.is_active)';
/** A subject is READY with enough published questions for this many full-length tests and at least one mock. */
export const READY_TESTS = 3;
const FALLBACK_QUESTIONS_PER_TEST = 50;

type Tx = SqlTx;
const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

async function rows<T>(tx: Tx, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await tx.query<T>(sql, params)).rows;
}
async function one<T>(tx: Tx, sql: string, params: unknown[] = []): Promise<T | null> {
  return (await tx.query<T>(sql, params)).rows[0] ?? null;
}

export interface CuetExam {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}
export async function cuetExam(tx: Tx): Promise<CuetExam> {
  const e = await one<CuetExam>(tx, `select id, slug, name, description from public.exams where slug = $1 and is_active`, [CUET_EXAM_SLUG]);
  if (!e) throw notFound('Exam');
  return e;
}

// ----------------------------------------------------------------------------------------------------------- pattern
interface PatternRow {
  year: number;
  label: string;
  questions_per_test: number;
  questions_to_attempt: number | null;
  duration_min: number;
  marks_correct: string;
  marks_wrong: string;
  max_subjects: number | null;
  instructions: string[];
  source_url: string | null;
  verified: boolean;
}
const toPattern = (p: PatternRow): CuetTestPattern => ({
  year: Number(p.year),
  label: p.label,
  questions_per_test: Number(p.questions_per_test),
  questions_to_attempt: numOrNull(p.questions_to_attempt),
  duration_min: Number(p.duration_min),
  marks_correct: Number(p.marks_correct),
  marks_wrong: Number(p.marks_wrong),
  max_subjects: numOrNull(p.max_subjects),
  instructions: Array.isArray(p.instructions) ? p.instructions.map(String) : [],
  source_url: p.source_url,
  verified: p.verified,
});

/** The latest active pattern: the subject's own row if it has one, else the exam-wide default. */
export async function pattern(tx: Tx, examId: string, subjectId: string | null = null): Promise<CuetTestPattern | null> {
  const p = await one<PatternRow>(
    tx,
    `select year, label, questions_per_test, questions_to_attempt, duration_min, marks_correct, marks_wrong, max_subjects,
            instructions, source_url, verified
       from public.exam_test_configs
      where exam_id = $1 and is_active and (subject_id is null or subject_id = $2)
      order by (subject_id is not null) desc, year desc limit 1`,
    [examId, subjectId],
  );
  return p ? toPattern(p) : null;
}

// ---------------------------------------------------------------------------------------------------------- subjects
export interface SubjectRow {
  id: string;
  slug: string;
  segment: string;
  name: string;
  official_code: string | null;
  category: 'LANGUAGE' | 'DOMAIN' | 'GENERAL' | null;
  description: string | null;
  is_active: boolean;
  label: string | null;
  official_year: number | null;
  target_year: number | null;
  is_provisional: boolean | null;
  verified: boolean | null;
  source_url: string | null;
  source_title: string | null;
  notes: string | null;
  unit_count: string;
  topic_count: string;
  published: string;
  free: string;
  mocks: string;
  plan_units: string;
}

export const SUBJECT_SQL = `
  select s.id, s.slug, s.segment, s.name, s.official_code, s.category, s.description, s.is_active,
         v.label, v.official_year, v.target_year, v.is_provisional, v.verified, v.source_url, v.source_title, v.notes,
         (select count(*) from public.chapters c where c.subject_id = s.id and c.is_active) as unit_count,
         (select count(*) from public.topics t join public.chapters c on c.id = t.chapter_id
           where c.subject_id = s.id and c.is_active and t.is_active) as topic_count,
         (select count(*) from public.questions q
           where q.subject_id = s.id and q.publication_status = 'PUBLISHED' and q.answer_key is not null and ${LISTED_Q}) as published,
         (select count(*) from public.questions q
           where q.subject_id = s.id and q.publication_status = 'PUBLISHED' and q.answer_key is not null and q.access_tier = 'FREE' and ${LISTED_Q}) as free,
         (select count(*) from public.mock_tests m where m.subject_id = s.id and m.publication_status = 'PUBLISHED') as mocks,
         -- Same rule as the study-plan diagnostic (plans/service.ts resolveScope): a unit it can draw a question from.
         (select count(*) from public.chapters c where c.subject_id = s.id and c.is_active
             and exists (select 1 from public.questions q where q.chapter_id = c.id and q.publication_status = 'PUBLISHED'
                           and q.answer_key is not null and q.difficulty is not null)) as plan_units
    from public.subjects s
    left join public.syllabus_versions v on v.id = s.current_syllabus_id
   where s.exam_id = $1`;

export function contentStatus(published: number, mocks: number, questionsPerTest: number): CuetContentStatus {
  if (published <= 0) return 'NOT_STARTED';
  return published >= questionsPerTest * READY_TESTS && mocks >= 1 ? 'READY' : 'IN_PROGRESS';
}

export function toSummary(r: SubjectRow, questionsPerTest: number): CuetSubjectSummary {
  const published = num(r.published);
  const mocks = num(r.mocks);
  return {
    segment: r.segment,
    slug: r.slug,
    name: r.name,
    official_code: r.official_code,
    category: r.category ?? 'DOMAIN',
    syllabus: r.label
      ? {
          label: r.label,
          official_year: Number(r.official_year),
          target_year: Number(r.target_year),
          provisional: !!r.is_provisional,
          verified: !!r.verified,
          source_url: r.source_url,
          source_title: r.source_title,
        }
      : null,
    unit_count: num(r.unit_count),
    topic_count: num(r.topic_count),
    published_questions: published,
    free_questions: num(r.free),
    mock_tests: mocks,
    plan_units: num(r.plan_units),
    content_status: contentStatus(published, mocks, questionsPerTest),
  };
}

export async function overview(db: Db): Promise<CuetOverview> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const p = await pattern(tx, exam.id);
    const qpt = p?.questions_per_test ?? FALLBACK_QUESTIONS_PER_TEST;
    const list = await rows<SubjectRow>(tx, `${SUBJECT_SQL} and s.is_active order by s.sort_order, s.name`, [exam.id]);
    const subjects = list.map((r) => toSummary(r, qpt));
    return {
      exam: { slug: exam.slug, name: exam.name, description: exam.description },
      pattern: p,
      subjects,
      totals: {
        subjects: subjects.length,
        published_questions: subjects.reduce((a, s) => a + s.published_questions, 0),
        mock_tests: subjects.reduce((a, s) => a + s.mock_tests, 0),
        subjects_with_questions: subjects.filter((s) => s.published_questions > 0).length,
      },
    };
  });
}

async function subjectBySegment(tx: Tx, examId: string, segment: string, includeInactive = false): Promise<SubjectRow> {
  const r = await one<SubjectRow>(tx, `${SUBJECT_SQL} and s.segment = $2 ${includeInactive ? '' : 'and s.is_active'}`, [examId, segment]);
  if (!r) throw notFound('Subject');
  return r;
}

// ------------------------------------------------------------------------------------------------------------- mocks
interface MockRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  subject_segment: string;
  subject_name: string;
  subject_id: string;
  duration_min: number;
  marks_correct: string;
  marks_wrong: string;
  instructions: string[];
  access_tier: 'FREE' | 'PREMIUM';
  publication_status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  question_count: string;
  created_at: string | Date;
  published_at: string | Date | null;
  sessions?: string;
}
export const MOCK_SQL = `
  select m.id, m.slug, m.title, m.description, s.segment as subject_segment, s.name as subject_name, m.subject_id,
         m.duration_min, m.marks_correct, m.marks_wrong, m.instructions, m.access_tier::text as access_tier,
         m.publication_status::text as publication_status, m.created_at, m.published_at,
         (select count(*) from public.mock_test_questions mq where mq.mock_test_id = m.id) as question_count
    from public.mock_tests m join public.subjects s on s.id = m.subject_id
   where m.exam_id = $1`;

export function toMock(m: MockRow, plus: boolean): CuetMockSummary {
  const n = num(m.question_count);
  return {
    slug: m.slug,
    title: m.title,
    description: m.description,
    subject: { segment: m.subject_segment, name: m.subject_name },
    question_count: n,
    duration_min: Number(m.duration_min),
    marks_correct: Number(m.marks_correct),
    marks_wrong: Number(m.marks_wrong),
    max_score: n * Number(m.marks_correct),
    instructions: Array.isArray(m.instructions) ? m.instructions.map(String) : [],
    access_tier: m.access_tier,
    locked: m.access_tier === 'PREMIUM' && !plus,
  };
}
export type { MockRow };

export async function listMocks(db: Db, plus: boolean, subject?: string): Promise<CuetMockSummary[]> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const params: unknown[] = [exam.id];
    let where = ` and m.publication_status = 'PUBLISHED' and s.is_active`;
    if (subject) {
      params.push(subject);
      where += ` and s.segment = $2`;
    }
    const list = await rows<MockRow>(tx, `${MOCK_SQL} ${where} order by s.sort_order, m.sort_order, m.created_at`, params);
    return list.map((m) => toMock(m, plus));
  });
}

export async function subjectDetail(db: Db, plus: boolean, segment: string): Promise<CuetSubjectDetail> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const s = await subjectBySegment(tx, exam.id, segment);
    const p = await pattern(tx, exam.id, s.id);
    const units = await rows<{ id: string; slug: string; segment: string; name: string; unit_number: number | null; n: string }>(
      tx,
      `select c.id, c.slug, c.segment, c.name, c.unit_number,
              (select count(*) from public.questions q where q.chapter_id = c.id and q.publication_status = 'PUBLISHED'
                  and q.answer_key is not null) as n
         from public.chapters c where c.subject_id = $1 and c.is_active order by c.sort_order, c.name`,
      [s.id],
    );
    const topics = await rows<{ chapter_id: string; slug: string; segment: string; name: string; n: string }>(
      tx,
      `select t.chapter_id, t.slug, t.segment, t.name,
              (select count(*) from public.questions q where q.topic_id = t.id and q.publication_status = 'PUBLISHED'
                  and q.answer_key is not null) as n
         from public.topics t join public.chapters c on c.id = t.chapter_id
        where c.subject_id = $1 and c.is_active and t.is_active order by t.sort_order, t.name`,
      [s.id],
    );
    const diff = await rows<{ d: 'EASY' | 'MEDIUM' | 'HARD'; n: string }>(
      tx,
      `select q.difficulty::text as d, count(*) as n from public.questions q
        where q.subject_id = $1 and q.publication_status = 'PUBLISHED' and q.answer_key is not null and q.difficulty is not null and ${LISTED_Q}
        group by 1`,
      [s.id],
    );
    const mocks = await rows<MockRow>(
      tx,
      `${MOCK_SQL} and m.subject_id = $2 and m.publication_status = 'PUBLISHED' order by m.sort_order, m.created_at`,
      [exam.id, s.id],
    );
    const counts = { EASY: 0, MEDIUM: 0, HARD: 0 };
    for (const d of diff) counts[d.d] = num(d.n);
    return {
      ...toSummary(s, p?.questions_per_test ?? FALLBACK_QUESTIONS_PER_TEST),
      description: s.description,
      syllabus_notes: s.notes,
      pattern: p,
      units: units.map((u) => ({
        segment: u.segment,
        slug: u.slug,
        name: u.name,
        unit_number: numOrNull(u.unit_number),
        published_questions: num(u.n),
        topics: topics.filter((t) => t.chapter_id === u.id).map((t) => ({ segment: t.segment, slug: t.slug, name: t.name, published_questions: num(t.n) })),
      })),
      mocks: mocks.map((m) => toMock(m, plus)),
      difficulty_counts: counts,
    };
  });
}

// ----------------------------------------------------------------------------------------------------------- student
export async function selectSubjects(db: Db, userId: string, segments: string[]): Promise<string[]> {
  const wanted = [...new Set(segments)];
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const p = await pattern(tx, exam.id);
    const max = p?.max_subjects ?? 5;
    if (wanted.length > max) {
      throw validation(`Choose at most ${max} CUET subjects`, [{ path: 'subjects', message: `at most ${max}` }]);
    }
    const found = await rows<{ id: string; segment: string }>(
      tx,
      `select id, segment from public.subjects where exam_id = $1 and is_active and segment = any($2::text[])`,
      [exam.id, wanted],
    );
    const unknown = wanted.filter((w) => !found.some((f) => f.segment === w));
    if (unknown.length) throw validation('Unknown CUET subject', unknown.map((u) => ({ path: 'subjects', message: `unknown subject "${u}"` })));
    await tx.query(`select pg_advisory_xact_lock(hashtext('cuet-subjects:' || $1::text))`, [userId]);
    await tx.query(`delete from public.user_exam_subjects where user_id = $1 and exam_id = $2 and not (subject_id = any($3::uuid[]))`, [
      userId,
      exam.id,
      found.map((f) => f.id),
    ]);
    for (const f of found) {
      await tx.query(
        `insert into public.user_exam_subjects (user_id, exam_id, subject_id) values ($1, $2, $3) on conflict (user_id, subject_id) do nothing`,
        [userId, exam.id, f.id],
      );
    }
    const order = await rows<{ segment: string }>(
      tx,
      `select s.segment from public.user_exam_subjects u join public.subjects s on s.id = u.subject_id
        where u.user_id = $1 and u.exam_id = $2 order by s.sort_order`,
      [userId, exam.id],
    );
    return order.map((o) => o.segment);
  });
}

export async function dashboard(db: Db, userId: string): Promise<CuetDashboard> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const p = await pattern(tx, exam.id);
    const qpt = p?.questions_per_test ?? FALLBACK_QUESTIONS_PER_TEST;
    const selectedRows = await rows<SubjectRow & { attempted: string; correct: string; last_at: string | Date | null }>(
      tx,
      `select x.*, coalesce(a.attempted, 0) as attempted, coalesce(a.correct, 0) as correct, a.last_at
         from (${SUBJECT_SQL} and s.is_active) x
         join public.user_exam_subjects u on u.subject_id = x.id and u.user_id = $2
         left join lateral (
           select count(*) as attempted, count(*) filter (where at.is_correct) as correct, max(at.submitted_at) as last_at
             from public.attempts at where at.user_id = $2 and at.subject_id = x.id
         ) a on true`,
      [exam.id, userId],
    );
    const selected = selectedRows.map((r) => {
      const sum = toSummary(r, qpt);
      const attempted = num(r.attempted);
      return {
        segment: sum.segment,
        slug: sum.slug,
        name: sum.name,
        category: sum.category,
        content_status: sum.content_status,
        published_questions: sum.published_questions,
        attempted,
        correct: num(r.correct),
        accuracy: attempted ? num(r.correct) / attempted : null,
        last_practiced_at: r.last_at ? iso(r.last_at) : null,
      };
    });
    const totals = await one<{ attempted: string; correct: string }>(
      tx,
      `select count(*) as attempted, count(*) filter (where is_correct) as correct from public.attempts where user_id = $1 and exam_id = $2`,
      [userId, exam.id],
    );
    const mocksDone = await one<{ n: string }>(
      tx,
      `select count(*) as n from public.practice_sessions where user_id = $1 and exam_id = $2 and mock_test_id is not null and status = 'COMPLETED'`,
      [userId, exam.id],
    );
    const recent = await rows<{
      id: string;
      mock_test_id: string | null;
      mock_title: string | null;
      mock_slug: string | null;
      mock_marks: string | null;
      subject_segment: string | null;
      subject_name: string | null;
      chapter_name: string | null;
      started_at: string | Date;
      status: 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
      attempted_count: number;
      correct_count: number;
      total: number;
      score: string;
    }>(
      tx,
      `select ps.id, ps.mock_test_id, m.title as mock_title, m.slug as mock_slug, m.marks_correct as mock_marks, s.segment as subject_segment,
              s.name as subject_name, c.name as chapter_name, ps.started_at, ps.status::text as status, ps.attempted_count,
              ps.correct_count, cardinality(ps.question_ids) as total, ps.score
         from public.practice_sessions ps
         left join public.mock_tests m on m.id = ps.mock_test_id
         left join public.subjects s on s.id = ps.subject_id
         left join public.chapters c on c.id = ps.chapter_id
        where ps.user_id = $1 and ps.exam_id = $2
        order by ps.started_at desc limit 8`,
      [userId, exam.id],
    );
    const weak = await rows<{ s_segment: string; s_name: string; c_segment: string; c_slug: string; c_name: string; attempted: string; correct: string }>(
      tx,
      `select s.segment as s_segment, s.name as s_name, c.segment as c_segment, c.slug as c_slug, c.name as c_name,
              count(*) as attempted, count(*) filter (where a.is_correct) as correct
         from public.attempts a join public.chapters c on c.id = a.chapter_id join public.subjects s on s.id = a.subject_id
        where a.user_id = $1 and a.exam_id = $2
        group by 1, 2, 3, 4, 5
       having count(*) >= 3
        order by (count(*) filter (where a.is_correct))::numeric / count(*) asc, count(*) desc
        limit 5`,
      [userId, exam.id],
    );
    const weak_units = weak.map((w) => ({
      subject: { segment: w.s_segment, name: w.s_name },
      unit: { segment: w.c_segment, slug: w.c_slug, name: w.c_name },
      attempted: num(w.attempted),
      accuracy: num(w.correct) / num(w.attempted),
    }));
    const untakenMock = selected.length
      ? await one<{ slug: string; segment: string; s_slug: string; name: string }>(
          tx,
          `select m.slug, s.segment, s.slug as s_slug, s.name from public.mock_tests m join public.subjects s on s.id = m.subject_id
            join public.user_exam_subjects u on u.subject_id = m.subject_id and u.user_id = $1
           where m.exam_id = $2 and m.publication_status = 'PUBLISHED'
             and not exists (select 1 from public.practice_sessions ps where ps.user_id = $1 and ps.mock_test_id = m.id)
           order by s.sort_order, m.sort_order limit 1`,
          [userId, exam.id],
        )
      : null;
    const attempted = num(totals?.attempted);
    return {
      max_subjects: p?.max_subjects ?? null,
      selected,
      totals: {
        attempted,
        correct: num(totals?.correct),
        accuracy: attempted ? num(totals?.correct) / attempted : null,
        mocks_completed: num(mocksDone?.n),
      },
      recent: recent.map((r) => ({
        session_id: r.id,
        kind: r.mock_test_id ? ('MOCK' as const) : ('PRACTICE' as const),
        mock_slug: r.mock_slug,
        title: r.mock_title ?? r.chapter_name ?? (r.subject_name ? `${r.subject_name} practice` : 'CUET practice'),
        subject: r.subject_segment ? { segment: r.subject_segment, name: r.subject_name ?? r.subject_segment } : null,
        started_at: iso(r.started_at),
        status: r.status,
        attempted: Number(r.attempted_count),
        correct: Number(r.correct_count),
        total: Number(r.total),
        score: Number(r.score),
        max_score: r.mock_marks !== null ? Number(r.total) * Number(r.mock_marks) : null,
      })),
      weak_units,
      next: recommend(selected, weak_units, untakenMock),
    };
  });
}

/** One clear next step (CLAUDE.md §8: practice is the primary action). Pure, so it is unit-tested directly. */
export function recommend(
  selected: CuetDashboard['selected'],
  weak: CuetDashboard['weak_units'],
  mock: { slug: string; segment: string; s_slug: string; name: string } | null,
): CuetRecommendation {
  const none = { subject: null, unit: null, mock_slug: null };
  if (selected.length === 0) {
    return { kind: 'SELECT_SUBJECTS', reason: 'Choose the CUET subjects you are taking to get a dashboard for them.', ...none };
  }
  const withContent = selected.filter((s) => s.published_questions > 0);
  if (withContent.length === 0) {
    return {
      kind: 'BROWSE_SUBJECTS',
      reason: 'Practice questions for your subjects are still being prepared and verified. Their syllabi are ready to review now.',
      ...none,
    };
  }
  const w = weak.find((x) => x.accuracy < 0.6 && withContent.some((s) => s.segment === x.subject.segment));
  if (w) {
    const s = withContent.find((x) => x.segment === w.subject.segment)!;
    return {
      kind: 'PRACTICE_UNIT',
      reason: `${Math.round(w.accuracy * 100)}% accuracy so far in ${w.unit.name}. A short focused set will help most.`,
      subject: { segment: s.segment, slug: s.slug, name: s.name },
      unit: w.unit,
      mock_slug: null,
    };
  }
  const fresh = [...withContent].sort((a, b) => a.attempted - b.attempted)[0]!;
  if (mock && fresh.attempted >= 20) {
    return {
      kind: 'TAKE_MOCK',
      reason: `You have practised enough ${mock.name} to try a timed mock under exam conditions.`,
      subject: { segment: mock.segment, slug: mock.s_slug, name: mock.name },
      unit: null,
      mock_slug: mock.slug,
    };
  }
  return {
    kind: 'START_SUBJECT',
    reason: fresh.attempted === 0 ? `Start ${fresh.name} with a short practice set.` : `Keep going with ${fresh.name}.`,
    subject: { segment: fresh.segment, slug: fresh.slug, name: fresh.name },
    unit: null,
    mock_slug: null,
  };
}

// --------------------------------------------------------------------------------------------------- mock sessions
export interface StartedMock {
  sessionId: string;
  created: boolean;
  mock: CuetMockSummary;
}

/**
 * Start a mock: an ordinary practice session (mode MIXED, ui_mode test) over the mock's questions in order, with the
 * mock's time limit set by the server. Idempotent on client_request_id. Premium mocks need Plus (403 PREMIUM_REQUIRED).
 */
export async function startMock(db: Db, userId: string, plus: boolean, slug: string, clientRequestId: string): Promise<StartedMock> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const m = await one<MockRow>(tx, `${MOCK_SQL} and m.slug = $2 and m.publication_status = 'PUBLISHED'`, [exam.id, slug]);
    if (!m) throw notFound('Mock test');
    const mock = toMock(m, plus);
    if (mock.locked) {
      throw new ApiError('FORBIDDEN', 'This mock test is part of Tabby Plus', { details: { reason: 'PREMIUM_REQUIRED' } });
    }
    const existing = await one<{ id: string; mock_test_id: string | null }>(
      tx,
      `select id, mock_test_id from public.practice_sessions where user_id = $1 and client_request_id = $2`,
      [userId, clientRequestId],
    );
    if (existing) {
      if (existing.mock_test_id !== m.id) throw new ApiError('IDEMPOTENCY_CONFLICT', 'client_request_id was used for another session');
      return { sessionId: existing.id, created: false, mock };
    }
    const ids = await rows<{ question_id: string; access_tier: string }>(
      tx,
      `select mq.question_id, q.access_tier::text as access_tier from public.mock_test_questions mq join public.questions q on q.id = mq.question_id
        where mq.mock_test_id = $1 and q.publication_status = 'PUBLISHED' and q.answer_key is not null order by mq.position`,
      [m.id],
    );
    if (ids.length === 0) throw new ApiError('VALIDATION_ERROR', 'This mock has no questions', { status: 422, details: { reason: 'NO_QUESTIONS' } });
    // A question that became PREMIUM after the mock was built still needs Plus: never serve premium content to free users.
    if (!plus && ids.some((i) => i.access_tier === 'PREMIUM')) {
      throw new ApiError('FORBIDDEN', 'This mock test includes Tabby Plus questions', { details: { reason: 'PREMIUM_REQUIRED' } });
    }
    const ins = await one<{ id: string }>(
      tx,
      `insert into public.practice_sessions
         (user_id, client_request_id, mode, exam_id, subject_id, filters, question_ids, status, ui_mode, time_limit_sec, mock_test_id)
       values ($1, $2, 'MIXED', $3, $4, $5::jsonb, $6::uuid[], 'ACTIVE', 'test', $7, $8)
       on conflict (user_id, client_request_id) do nothing returning id`,
      [userId, clientRequestId, exam.id, m.subject_id, JSON.stringify({ mock: m.slug }), ids.map((i) => i.question_id), Number(m.duration_min) * 60, m.id],
    );
    if (!ins) throw new ApiError('CONFLICT', 'Could not start the mock; try again');
    return { sessionId: ins.id, created: true, mock };
  });
}

/** Result analysis for any CUET session of this user (mock or practice). */
export async function sessionAnalysis(db: Db, userId: string, plus: boolean, sessionId: string): Promise<CuetSessionAnalysis> {
  return db.withService(async (tx) => {
    const exam = await cuetExam(tx);
    const s = await one<{
      id: string; status: CuetSessionAnalysis['status']; started_at: string | Date; question_ids: string[]; mock_test_id: string | null;
      paper_slug: string | null; paper_title: string | null; paper_year: number | null;
    }>(
      tx,
      `select ps.id, ps.status::text as status, ps.started_at, ps.question_ids, ps.mock_test_id,
              p.slug as paper_slug, p.title as paper_title, p.year as paper_year
         from public.practice_sessions ps left join public.exam_papers p on p.id = ps.paper_id
        where ps.id = $1 and ps.user_id = $2 and ps.exam_id = $3`,
      [sessionId, userId, exam.id],
    );
    if (!s) throw notFound('Session');
    const qs = await rows<{ id: string; marks: string; c_segment: string; c_name: string; a_correct: boolean | null; a_score: string | null; a_time: number | null }>(
      tx,
      `select q.id, q.marks, c.segment as c_segment, c.name as c_name, a.is_correct as a_correct, a.score as a_score, a.time_spent_ms as a_time
         from unnest($1::uuid[]) with ordinality as x(qid, ord)
         join public.questions q on q.id = x.qid
         join public.chapters c on c.id = q.chapter_id
         left join public.attempts a on a.session_id = $2 and a.question_id = q.id
        order by x.ord`,
      [s.question_ids, s.id],
    );
    const m = s.mock_test_id ? await one<MockRow>(tx, `${MOCK_SQL} and m.id = $2`, [exam.id, s.mock_test_id]) : null;
    const byUnit = new Map<string, { segment: string; name: string; total: number; attempted: number; correct: number; score: number }>();
    let attempted = 0;
    let correct = 0;
    let score = 0;
    let max = 0;
    let time = 0;
    for (const q of qs) {
      const u = byUnit.get(q.c_segment) ?? { segment: q.c_segment, name: q.c_name, total: 0, attempted: 0, correct: 0, score: 0 };
      u.total++;
      max += Number(q.marks);
      if (q.a_correct !== null) {
        attempted++;
        u.attempted++;
        if (q.a_correct) {
          correct++;
          u.correct++;
        }
        score += Number(q.a_score);
        u.score += Number(q.a_score);
        time += Number(q.a_time ?? 0);
      }
      byUnit.set(q.c_segment, u);
    }
    return {
      session_id: s.id,
      mock: m ? toMock(m, plus) : null,
      paper: s.paper_slug && s.paper_title && s.paper_year ? { slug: s.paper_slug, title: s.paper_title, year: Number(s.paper_year) } : null,
      status: s.status,
      started_at: iso(s.started_at),
      total: qs.length,
      attempted,
      correct,
      wrong: attempted - correct,
      unanswered: qs.length - attempted,
      score,
      max_score: max,
      accuracy: attempted ? correct / attempted : null,
      time_spent_ms: time,
      by_unit: [...byUnit.values()],
    };
  });
}
