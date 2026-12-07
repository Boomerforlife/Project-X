import { z } from '@hono/zod-openapi';
import { AccessTierSchema, DifficultySchema, PublicationStatusSchema, QuestionOriginSchema } from '../enums';
import { TsSchema } from '../primitives';
import { PracticeQuestionSchema, SessionSummarySchema } from './practice';

/**
 * CUET UG (migrations 0034-0036, apps/api/src/cuet). CUET runs on the shared engine: questions, sessions and attempts
 * are the ordinary ones (exam slug `cuet-ug`, subject slug `cuet-ug-<segment>`). These DTOs add the subject registry,
 * versioned syllabi, the official test pattern, subject mock tests, subject selection and the CUET dashboard.
 *
 * Honesty rules (CLAUDE.md §12, §18):
 *  - `content_status` is computed from published, verified questions; it is never stored or set by hand.
 *  - A syllabus whose `target_year` is later than its `official_year` is a provisional baseline (`provisional = true`).
 *  - Only PUBLISHED questions count; publishing requires HUMAN_VERIFIED or OFFICIAL_KEY_MATCHED (DB guard 0014).
 */

export const CuetCategorySchema = z.enum(['LANGUAGE', 'DOMAIN', 'GENERAL']).openapi('CuetCategory');
export type CuetCategory = z.infer<typeof CuetCategorySchema>;

/** NOT_STARTED: no published questions. IN_PROGRESS: some. READY: enough for full-length practice and at least one mock. */
export const CuetContentStatusSchema = z.enum(['NOT_STARTED', 'IN_PROGRESS', 'READY']).openapi('CuetContentStatus');
export type CuetContentStatus = z.infer<typeof CuetContentStatusSchema>;

export const CuetTestPatternSchema = z
  .object({
    year: z.int(),
    label: z.string(),
    questions_per_test: z.int(),
    questions_to_attempt: z.int().nullable(),
    duration_min: z.int(),
    marks_correct: z.number(),
    marks_wrong: z.number().openapi({ description: 'Marks deducted for a wrong answer, as a positive number.' }),
    max_subjects: z.int().nullable(),
    instructions: z.array(z.string()),
    source_url: z.string().nullable(),
    verified: z.boolean(),
  })
  .openapi('CuetTestPattern');
export type CuetTestPattern = z.infer<typeof CuetTestPatternSchema>;

export const CuetSyllabusRefSchema = z
  .object({
    label: z.string(),
    official_year: z.int(),
    target_year: z.int(),
    provisional: z.boolean(),
    verified: z.boolean(),
    source_url: z.string().nullable(),
    source_title: z.string().nullable(),
  })
  .openapi('CuetSyllabusRef');
export type CuetSyllabusRef = z.infer<typeof CuetSyllabusRefSchema>;

export const CuetSubjectSummarySchema = z
  .object({
    segment: z.string().openapi({ description: 'URL segment, e.g. "physics" (/cuet/physics/).' }),
    slug: z.string().openapi({ description: 'API subject slug, e.g. "cuet-ug-physics" (for POST /practice/sessions).' }),
    name: z.string(),
    official_code: z.string().nullable().openapi({ description: 'NTA paper code, e.g. "322".' }),
    category: CuetCategorySchema,
    syllabus: CuetSyllabusRefSchema.nullable(),
    unit_count: z.int(),
    topic_count: z.int(),
    published_questions: z.int(),
    free_questions: z.int(),
    mock_tests: z.int(),
    /**
     * Units a study-plan diagnostic can test (published questions with an answer key and a difficulty). 0: no plan yet.
     * Defaults to 0 so a web build that reaches an older API still renders CUET (it just offers no plan).
     */
    plan_units: z.int().default(0),
    content_status: CuetContentStatusSchema,
  })
  .openapi('CuetSubjectSummary');
export type CuetSubjectSummary = z.infer<typeof CuetSubjectSummarySchema>;

export const CuetOverviewSchema = z
  .object({
    exam: z.object({ slug: z.string(), name: z.string(), description: z.string().nullable() }),
    pattern: CuetTestPatternSchema.nullable(),
    subjects: z.array(CuetSubjectSummarySchema),
    totals: z.object({ subjects: z.int(), published_questions: z.int(), mock_tests: z.int(), subjects_with_questions: z.int() }),
  })
  .openapi('CuetOverview');
export type CuetOverview = z.infer<typeof CuetOverviewSchema>;

export const CuetMockSummarySchema = z
  .object({
    slug: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    subject: z.object({ segment: z.string(), name: z.string() }),
    question_count: z.int(),
    duration_min: z.int(),
    marks_correct: z.number(),
    marks_wrong: z.number(),
    max_score: z.number(),
    instructions: z.array(z.string()),
    access_tier: AccessTierSchema,
    locked: z.boolean().openapi({ description: 'True when the viewer needs Tabby Plus to start it.' }),
  })
  .openapi('CuetMockSummary');
export type CuetMockSummary = z.infer<typeof CuetMockSummarySchema>;

export const CuetUnitSchema = z
  .object({
    segment: z.string(),
    slug: z.string().openapi({ description: 'API chapter slug (for POST /practice/sessions mode CHAPTER).' }),
    name: z.string(),
    unit_number: z.int().nullable(),
    published_questions: z.int(),
    topics: z.array(z.object({ segment: z.string(), slug: z.string(), name: z.string(), published_questions: z.int() })),
  })
  .openapi('CuetUnit');
export type CuetUnit = z.infer<typeof CuetUnitSchema>;

export const CuetSubjectDetailSchema = CuetSubjectSummarySchema.extend({
  description: z.string().nullable(),
  syllabus_notes: z.string().nullable(),
  pattern: CuetTestPatternSchema.nullable(),
  units: z.array(CuetUnitSchema),
  mocks: z.array(CuetMockSummarySchema),
  difficulty_counts: z.object({ EASY: z.int(), MEDIUM: z.int(), HARD: z.int() }),
}).openapi('CuetSubjectDetail');
export type CuetSubjectDetail = z.infer<typeof CuetSubjectDetailSchema>;

export const CuetSubjectParam = z.object({ segment: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60) });
export const CuetMockParam = z.object({ slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120) });
export const CuetMocksQuery = z.object({ subject: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60).optional() });

// ---------------------------------------------------------------------------------------------------------- student
export const CuetSelectSubjectsBody = z
  .object({ subjects: z.array(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60)).max(20) })
  .openapi('CuetSelectSubjectsBody');
export type CuetSelectSubjectsBody = z.infer<typeof CuetSelectSubjectsBody>;

export const CuetStartMockBody = z.object({ client_request_id: z.uuid() }).openapi('CuetStartMockBody');
export type CuetStartMockBody = z.infer<typeof CuetStartMockBody>;

export const CuetMockSessionSchema = z
  .object({ session: SessionSummarySchema, questions: z.array(PracticeQuestionSchema), mock: CuetMockSummarySchema })
  .openapi('CuetMockSession');
export type CuetMockSession = z.infer<typeof CuetMockSessionSchema>;

export const CuetSubjectStatsSchema = z
  .object({
    segment: z.string(),
    slug: z.string(),
    name: z.string(),
    category: CuetCategorySchema,
    content_status: CuetContentStatusSchema,
    published_questions: z.int(),
    attempted: z.int(),
    correct: z.int(),
    accuracy: z.number().nullable().openapi({ description: '0..1; null with no attempts.' }),
    last_practiced_at: TsSchema.nullable(),
  })
  .openapi('CuetSubjectStats');
export type CuetSubjectStats = z.infer<typeof CuetSubjectStatsSchema>;

export const CuetRecentTestSchema = z
  .object({
    session_id: z.uuid(),
    kind: z.enum(['MOCK', 'PRACTICE']),
    mock_slug: z.string().nullable().openapi({ description: 'Mock sessions: the mock, so an unfinished one can be resumed.' }),
    title: z.string(),
    subject: z.object({ segment: z.string(), name: z.string() }).nullable(),
    started_at: TsSchema,
    status: z.enum(['ACTIVE', 'COMPLETED', 'ABANDONED']),
    attempted: z.int(),
    correct: z.int(),
    total: z.int(),
    score: z.number(),
    max_score: z.number().nullable(),
  })
  .openapi('CuetRecentTest');
export type CuetRecentTest = z.infer<typeof CuetRecentTestSchema>;

export const CuetWeakTopicSchema = z
  .object({
    subject: z.object({ segment: z.string(), name: z.string() }),
    unit: z.object({ segment: z.string(), slug: z.string(), name: z.string() }),
    attempted: z.int(),
    accuracy: z.number(),
  })
  .openapi('CuetWeakTopic');

export const CuetRecommendationSchema = z
  .object({
    kind: z.enum(['SELECT_SUBJECTS', 'PRACTICE_UNIT', 'START_SUBJECT', 'TAKE_MOCK', 'BROWSE_SUBJECTS']),
    reason: z.string(),
    subject: z.object({ segment: z.string(), slug: z.string(), name: z.string() }).nullable(),
    unit: z.object({ segment: z.string(), slug: z.string(), name: z.string() }).nullable(),
    mock_slug: z.string().nullable(),
  })
  .openapi('CuetRecommendation');
export type CuetRecommendation = z.infer<typeof CuetRecommendationSchema>;

export const CuetDashboardSchema = z
  .object({
    max_subjects: z.int().nullable(),
    selected: z.array(CuetSubjectStatsSchema),
    totals: z.object({ attempted: z.int(), correct: z.int(), accuracy: z.number().nullable(), mocks_completed: z.int() }),
    recent: z.array(CuetRecentTestSchema),
    weak_units: z.array(CuetWeakTopicSchema),
    next: CuetRecommendationSchema,
  })
  .openapi('CuetDashboard');
export type CuetDashboard = z.infer<typeof CuetDashboardSchema>;

export const CuetSessionAnalysisSchema = z
  .object({
    session_id: z.uuid(),
    mock: CuetMockSummarySchema.nullable(),
    paper: z
      .object({ slug: z.string(), title: z.string(), year: z.int() })
      .nullable()
      .openapi({ description: 'The previous-year paper of a full-paper (PYQ_PAPER) session; null for mocks and practice.' }),
    status: z.enum(['ACTIVE', 'COMPLETED', 'ABANDONED']),
    started_at: TsSchema,
    total: z.int(),
    attempted: z.int(),
    correct: z.int(),
    wrong: z.int(),
    unanswered: z.int(),
    score: z.number(),
    max_score: z.number(),
    accuracy: z.number().nullable(),
    time_spent_ms: z.int(),
    by_unit: z.array(
      z.object({ segment: z.string(), name: z.string(), total: z.int(), attempted: z.int(), correct: z.int(), score: z.number() }),
    ),
  })
  .openapi('CuetSessionAnalysis');
export type CuetSessionAnalysis = z.infer<typeof CuetSessionAnalysisSchema>;

// ------------------------------------------------------------------------------------------------------------- admin
export const CuetAdminSubjectSchema = CuetSubjectSummarySchema.extend({
  is_active: z.boolean(),
  draft_questions: z.int(),
  awaiting_verification: z.int(),
  disputed: z.int(),
  draft_mocks: z.int(),
  selected_by: z.int().openapi({ description: 'Students who selected this subject.' }),
  syllabus_versions: z.int(),
}).openapi('CuetAdminSubject');
export type CuetAdminSubject = z.infer<typeof CuetAdminSubjectSchema>;

export const CuetAdminOverviewSchema = z
  .object({
    generated_at: TsSchema,
    users: z.object({
      total: z.int().openapi({ description: 'Students who selected a CUET subject or practised CUET.' }),
      active_7d: z.int(),
      active_30d: z.int(),
      plus: z.int().openapi({ description: 'CUET students with an active Tabby Plus (student) pass now.' }),
      paid_after_cuet: z.int().openapi({ description: 'CUET students with a paid order placed after their first CUET activity.' }),
    }),
    content: z.object({
      subjects: z.int(),
      subjects_ready: z.int(),
      subjects_in_progress: z.int(),
      subjects_not_started: z.int(),
      published_questions: z.int(),
      draft_questions: z.int(),
      awaiting_verification: z.int(),
      published_mocks: z.int(),
      draft_mocks: z.int(),
      provisional_syllabi: z.int(),
    }),
    activity: z.object({
      attempts_total: z.int(),
      attempts_7d: z.int(),
      accuracy: z.number().nullable(),
      mock_sessions: z.int(),
      mock_sessions_completed: z.int(),
    }),
    monitoring: z.object({
      note: z.string().openapi({ description: 'What is not measured per exam and where to look instead.' }),
    }),
    subjects: z.array(CuetAdminSubjectSchema),
  })
  .openapi('CuetAdminOverview');
export type CuetAdminOverview = z.infer<typeof CuetAdminOverviewSchema>;

export const CuetCreateSubjectBody = z
  .object({
    segment: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60),
    name: z.string().min(2).max(120),
    official_code: z.string().regex(/^[0-9]{3}$/).nullable(),
    category: CuetCategorySchema,
    description: z.string().max(2000).nullable().optional(),
  })
  .openapi('CuetCreateSubjectBody');
export type CuetCreateSubjectBody = z.infer<typeof CuetCreateSubjectBody>;

export const CuetPatchSubjectBody = z
  .object({
    name: z.string().min(2).max(120).optional(),
    description: z.string().max(2000).nullable().optional(),
    official_code: z.string().regex(/^[0-9]{3}$/).nullable().optional(),
    category: CuetCategorySchema.optional(),
    is_active: z.boolean().optional(),
  })
  .openapi('CuetPatchSubjectBody');
export type CuetPatchSubjectBody = z.infer<typeof CuetPatchSubjectBody>;

export const CuetSyllabusImportBody = z
  .object({
    label: z.string().regex(/^[A-Z0-9][A-Z0-9-]{2,40}$/),
    official_year: z.int().min(2000).max(2100),
    target_year: z.int().min(2000).max(2100),
    source_url: z.url().startsWith('https://').nullable(),
    source_title: z.string().max(300).nullable().optional(),
    verified: z.boolean(),
    notes: z.string().max(4000).nullable().optional(),
    make_current: z.boolean().default(true),
    units: z
      .array(z.object({ title: z.string().min(1).max(200), topics: z.array(z.string().min(1).max(200)).max(80) }))
      .min(1)
      .max(60),
  })
  .openapi('CuetSyllabusImportBody');
export type CuetSyllabusImportBody = z.infer<typeof CuetSyllabusImportBody>;

export const CuetSyllabusImportResultSchema = z
  .object({
    label: z.string(),
    provisional: z.boolean(),
    units_created: z.int(),
    units_updated: z.int(),
    units_retired: z.int().openapi({ description: 'Units missing from this syllabus, set inactive (never deleted).' }),
    topics_created: z.int(),
  })
  .openapi('CuetSyllabusImportResult');

const ImportText = z.string().min(1).max(8000);
export const CuetQuestionImportItem = z
  .object({
    unit: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80).openapi({ description: 'Unit (chapter) segment.' }),
    topic: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80).optional(),
    difficulty: DifficultySchema,
    stem: ImportText.openapi({ description: 'Plain text; $…$ inline and $$…$$ display TeX are allowed.' }),
    options: z.array(z.string().min(1).max(2000)).min(2).max(5),
    correct: z.enum(['A', 'B', 'C', 'D', 'E']),
    explanation: z.array(z.string().min(1).max(4000)).min(1).max(20).openapi({ description: 'Solution steps, in order.' }),
    origin: QuestionOriginSchema.openapi({
      description: 'PYQ only with an approved, reuse-permitted source and a year; AI_GENERATED is always labelled as such.',
    }),
    year: z.int().min(2022).max(2100).optional(),
    source_code: z.string().max(40).optional(),
    access_tier: AccessTierSchema.default('FREE'),
  })
  .openapi('CuetQuestionImportItem');
export type CuetQuestionImportItem = z.infer<typeof CuetQuestionImportItem>;

export const CuetQuestionImportBody = z
  .object({ subject: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60), dry_run: z.boolean().default(false), items: z.array(CuetQuestionImportItem).min(1).max(200) })
  .openapi('CuetQuestionImportBody');
export type CuetQuestionImportBody = z.infer<typeof CuetQuestionImportBody>;

export const CuetQuestionImportResultSchema = z
  .object({
    dry_run: z.boolean(),
    created: z.int(),
    rejected: z.int(),
    items: z.array(
      z.object({
        index: z.int(),
        status: z.enum(['CREATED', 'VALID', 'DUPLICATE', 'INVALID']),
        question_id: z.uuid().nullable(),
        message: z.string().nullable(),
      }),
    ),
  })
  .openapi('CuetQuestionImportResult');
export type CuetQuestionImportResult = z.infer<typeof CuetQuestionImportResultSchema>;

export const CuetCreateMockBody = z
  .object({
    subject: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60),
    title: z.string().min(3).max(160),
    description: z.string().max(2000).nullable().optional(),
    access_tier: AccessTierSchema.default('FREE'),
    question_ids: z.array(z.uuid()).min(1).max(300).optional().openapi({
      description: 'Exact questions in order. Omit to auto-pick the pattern count from published questions, spread across units.',
    }),
  })
  .openapi('CuetCreateMockBody');
export type CuetCreateMockBody = z.infer<typeof CuetCreateMockBody>;

export const CuetAdminMockSchema = CuetMockSummarySchema.omit({ locked: true })
  .extend({ publication_status: PublicationStatusSchema, created_at: TsSchema, published_at: TsSchema.nullable(), sessions: z.int() })
  .openapi('CuetAdminMock');
export type CuetAdminMock = z.infer<typeof CuetAdminMockSchema>;
