import { OpenAPIHono, z } from '@hono/zod-openapi';
import {
  CuetAdminMockSchema,
  CuetAdminOverviewSchema,
  CuetCreateMockBody,
  CuetCreateSubjectBody,
  CuetDashboardSchema,
  CuetMockParam,
  CuetMockSessionSchema,
  CuetMockSummarySchema,
  CuetMocksQuery,
  CuetOverviewSchema,
  CuetPatchSubjectBody,
  CuetQuestionImportBody,
  CuetQuestionImportResultSchema,
  CuetSelectSubjectsBody,
  CuetSessionAnalysisSchema,
  CuetStartMockBody,
  CuetSubjectDetailSchema,
  CuetSubjectParam,
  CuetSyllabusImportBody,
  CuetSyllabusImportResultSchema,
  IdParam,
} from '@projectx/contracts';
import { cacheTags } from '@projectx/edge';
import { ApiError } from '../lib/errors';
import { deps, requireUser, send, store, valid, type AppEnv, type Ctx } from '../lib/http';
import { viewerPlus } from '../problems/access';
import { defineRoute, type Guards } from '../routes/define';
import { sessionQuestions, sessionSummary } from '../services/practice';
import * as admin from './admin';
import * as cuet from './service';

type App = OpenAPIHono<AppEnv>;
const body = <S extends z.ZodType>(schema: S) => ({ content: { 'application/json': { schema } }, required: true as const });

/** Cache tags for public CUET responses: the exam tag is purged when any CUET question is published or unpublished. */
async function publicTags(c: Ctx): Promise<string[]> {
  const id = await deps(c).db.withService(async (tx) => (await cuet.cuetExam(tx)).id);
  return [cacheTags.exam(id), cacheTags.qlist, 'cuet'];
}
function purgeCuet(c: Ctx, examId: string): void {
  const d = deps(c);
  d.waitUntil(d.cache.purgeTags([cacheTags.exam(examId), cacheTags.qlist, cacheTags.sitemap, 'cuet']).catch(() => undefined));
}
async function purgeAfter(c: Ctx): Promise<void> {
  const id = await deps(c).db.withService(async (tx) => (await cuet.cuetExam(tx)).id);
  purgeCuet(c, id);
}
const actor = (c: Ctx): admin.Actor => ({ userId: requireUser(c).id, requestId: c.get('requestId'), ipHash: c.get('ipHash') });

export function registerCuet(app: App, g: Guards): void {
  const T = ['cuet'];

  // ------------------------------------------------------------------------------------------------------- public
  const ov = defineRoute({
    method: 'get', path: '/cuet', summary: 'CUET UG: test pattern and every subject with syllabus and content status', tags: T,
    access: 'public', cache: 'PUBLIC_LIST', rl: 'RL_PUBLIC', data: CuetOverviewSchema,
  })(g);
  app.openapi(ov, async (c: Ctx) => send(c, 200, await cuet.overview(deps(c).db), { cache: 'PUBLIC_LIST', tags: await publicTags(c) }));

  const subj = defineRoute({
    method: 'get', path: '/cuet/subjects/{segment}', summary: 'One CUET subject: syllabus units and topics, counts, mock tests', tags: T,
    access: 'optional', cache: 'PUBLIC_LIST', rl: 'RL_PUBLIC', request: { params: CuetSubjectParam }, data: CuetSubjectDetailSchema,
  })(g);
  app.openapi(subj, async (c: Ctx) => {
    const user = c.get('user');
    const { segment } = valid(c, 'param', CuetSubjectParam);
    const plus = await viewerPlus(c, user?.id);
    const data = await cuet.subjectDetail(deps(c).db, plus, segment);
    return user ? send(c, 200, data) : send(c, 200, data, { cache: 'PUBLIC_LIST', tags: await publicTags(c) });
  });

  const mocks = defineRoute({
    method: 'get', path: '/cuet/mocks', summary: 'Published CUET mock tests (optionally one subject)', tags: T,
    access: 'optional', cache: 'PUBLIC_LIST', rl: 'RL_PUBLIC', request: { query: CuetMocksQuery }, data: z.array(CuetMockSummarySchema),
  })(g);
  app.openapi(mocks, async (c: Ctx) => {
    const user = c.get('user');
    const { subject } = valid(c, 'query', CuetMocksQuery);
    const plus = await viewerPlus(c, user?.id);
    const data = await cuet.listMocks(deps(c).db, plus, subject);
    return user ? send(c, 200, data) : send(c, 200, data, { cache: 'PUBLIC_LIST', tags: await publicTags(c) });
  });

  // ------------------------------------------------------------------------------------------------------ student
  const dash = defineRoute({
    method: 'get', path: '/me/cuet', summary: 'Your CUET dashboard: selected subjects, accuracy, recent tests, weak units, next step', tags: T,
    access: 'user', cache: 'PRIVATE', rl: 'RL_PUBLIC', data: CuetDashboardSchema,
  })(g);
  app.openapi(dash, async (c: Ctx) => send(c, 200, await cuet.dashboard(deps(c).db, requireUser(c).id)));

  const sel = defineRoute({
    method: 'put', path: '/me/cuet/subjects', summary: 'Set the CUET subjects you are preparing for (at most the pattern maximum)', tags: T,
    access: 'user', cache: 'PRIVATE', rl: 'RL_PUBLIC', request: { body: body(CuetSelectSubjectsBody) }, data: z.object({ subjects: z.array(z.string()) }),
  })(g);
  app.openapi(sel, async (c: Ctx) => {
    const b = valid(c, 'json', CuetSelectSubjectsBody);
    return send(c, 200, { subjects: await cuet.selectSubjects(deps(c).db, requireUser(c).id, b.subjects) });
  });

  const start = defineRoute({
    method: 'post', path: '/cuet/mocks/{slug}/sessions', summary: 'Start a timed CUET mock (a test-mode practice session)', tags: T,
    description:
      'Idempotent on client_request_id. Answer with POST /practice/attempts (session_id) and finish with the session complete endpoint; ' +
      'GET /cuet/sessions/{id}/analysis gives the CUET-marked result. Premium mocks: 403 PREMIUM_REQUIRED.',
    access: 'user', cache: 'PRIVATE', rl: 'RL_PUBLIC', status: 201, replay200: true,
    request: { params: CuetMockParam, body: body(CuetStartMockBody) }, data: CuetMockSessionSchema,
  })(g);
  app.openapi(start, async (c: Ctx) => {
    const user = requireUser(c);
    const { slug } = valid(c, 'param', CuetMockParam);
    const b = valid(c, 'json', CuetStartMockBody);
    const plus = await viewerPlus(c, user.id);
    const started = await cuet.startMock(deps(c).db, user.id, plus, slug, b.client_request_id);
    const data = await store(c).service(async (r) => {
      const s = await r.practice.getSession(user.id, started.sessionId);
      if (!s) throw new ApiError('NOT_FOUND', 'Session not found');
      return { session: sessionSummary(s), questions: await sessionQuestions(r, deps(c), s.question_ids), mock: started.mock };
    });
    return started.created ? send(c, 201, data) : send(c, 200, data, { meta: { replayed: true } as never });
  });

  const analysis = defineRoute({
    method: 'get', path: '/cuet/sessions/{id}/analysis', summary: 'CUET-marked result of one of your CUET sessions, by unit', tags: T,
    access: 'user', cache: 'PRIVATE', rl: 'RL_PUBLIC', request: { params: IdParam }, data: CuetSessionAnalysisSchema,
  })(g);
  app.openapi(analysis, async (c: Ctx) => {
    const user = requireUser(c);
    const { id } = valid(c, 'param', IdParam);
    return send(c, 200, await cuet.sessionAnalysis(deps(c).db, user.id, await viewerPlus(c, user.id), id));
  });

  // -------------------------------------------------------------------------------------------------------- admin
  const A = ['admin', 'cuet'];
  const rev = { access: 'reviewer', cache: 'PRIVATE', rl: 'RL_ADMIN', tags: A } as const;
  const adm = { access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN', tags: A } as const;

  const aov = defineRoute({ method: 'get', path: '/admin/cuet', summary: 'CUET metrics, content completeness and per-subject status', ...rev, data: CuetAdminOverviewSchema })(g);
  app.openapi(aov, async (c: Ctx) => send(c, 200, await admin.adminOverview(deps(c).db, deps(c).clock())));

  const asub = defineRoute({
    method: 'post', path: '/admin/cuet/subjects', summary: 'Add a CUET subject', ...adm, status: 201,
    request: { body: body(CuetCreateSubjectBody) }, data: z.object({ segment: z.string() }),
  })(g);
  app.openapi(asub, async (c: Ctx) => {
    const out = await admin.createSubject(deps(c).db, actor(c), valid(c, 'json', CuetCreateSubjectBody));
    await purgeAfter(c);
    return send(c, 201, out);
  });

  const psub = defineRoute({
    method: 'patch', path: '/admin/cuet/subjects/{segment}', summary: 'Edit a CUET subject (name, code, category, active)', ...adm,
    request: { params: CuetSubjectParam, body: body(CuetPatchSubjectBody) }, data: z.object({ ok: z.literal(true) }),
  })(g);
  app.openapi(psub, async (c: Ctx) => {
    const { segment } = valid(c, 'param', CuetSubjectParam);
    await admin.patchSubject(deps(c).db, actor(c), segment, valid(c, 'json', CuetPatchSubjectBody));
    await purgeAfter(c);
    return send(c, 200, { ok: true as const });
  });

  const syl = defineRoute({
    method: 'post', path: '/admin/cuet/subjects/{segment}/syllabus', summary: 'Import a syllabus version (units and topics)', ...adm,
    description: 'Upserts units/topics by name; units missing from the new syllabus are set inactive, never deleted.',
    request: { params: CuetSubjectParam, body: body(CuetSyllabusImportBody) }, data: CuetSyllabusImportResultSchema,
  })(g);
  app.openapi(syl, async (c: Ctx) => {
    const { segment } = valid(c, 'param', CuetSubjectParam);
    const out = await admin.importSyllabus(deps(c).db, actor(c), segment, valid(c, 'json', CuetSyllabusImportBody));
    await purgeAfter(c);
    return send(c, 200, out);
  });

  const imp = defineRoute({
    method: 'post', path: '/admin/cuet/questions/import', summary: 'Import CUET questions as drafts awaiting human verification', ...adm,
    description:
      'Creates DRAFT questions (HUMAN_REVIEW_REQUIRED) with a PENDING solution. Verify and publish them with POST /admin/questions/{id}/approve ' +
      'and /publish. dry_run validates only. Duplicates (same stem and options in CUET) are skipped.',
    request: { body: body(CuetQuestionImportBody) }, data: CuetQuestionImportResultSchema,
  })(g);
  app.openapi(imp, async (c: Ctx) => send(c, 200, await admin.importQuestions(deps(c).db, actor(c), valid(c, 'json', CuetQuestionImportBody))));

  const lm = defineRoute({ method: 'get', path: '/admin/cuet/mocks', summary: 'All CUET mock tests (any status)', ...rev, data: z.array(CuetAdminMockSchema) })(g);
  app.openapi(lm, async (c: Ctx) => send(c, 200, await admin.listAdminMocks(deps(c).db)));

  const cm = defineRoute({
    method: 'post', path: '/admin/cuet/mocks', summary: 'Create a draft CUET mock from published questions', ...adm, status: 201,
    request: { body: body(CuetCreateMockBody) }, data: CuetAdminMockSchema,
  })(g);
  app.openapi(cm, async (c: Ctx) => send(c, 201, await admin.createMock(deps(c).db, actor(c), valid(c, 'json', CuetCreateMockBody))));

  for (const publish of [true, false]) {
    const r = defineRoute({
      method: 'post', path: `/admin/cuet/mocks/{slug}/${publish ? 'publish' : 'unpublish'}`,
      summary: publish ? 'Publish a CUET mock (all its questions must be published)' : 'Unpublish a CUET mock', ...adm,
      request: { params: CuetMockParam }, data: CuetAdminMockSchema,
    })(g);
    app.openapi(r, async (c: Ctx) => {
      const { slug } = valid(c, 'param', CuetMockParam);
      const out = await admin.setMockStatus(deps(c).db, actor(c), slug, publish);
      await purgeAfter(c);
      return send(c, 200, out);
    });
  }
}
