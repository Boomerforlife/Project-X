/**
 * CUET UG API client (contract: packages/contracts/src/dto/cuet.ts; server: apps/api/src/cuet).
 *
 * - Public calls (`cuetOverview`, `cuetSubject`, `cuetMocks`) send no token, so SSR pages stay cacheable; `tags` feed
 *   Next's cache tags.
 * - Student and admin calls are browser-only and use the signed-in token. The API enforces every role and entitlement;
 *   nothing here is a security check.
 * - CUET practice runs on the shared engine: start with `startCuetPractice` (POST /practice/sessions with exam
 *   `cuet-ug`), answer with `submitAttempt` from ./student, finish with `completeSession`.
 */
import { z } from "zod";
import {
  AttemptResultSchema,
  CuetAdminMockSchema,
  CuetAdminOverviewSchema,
  CuetDashboardSchema,
  CuetMockSessionSchema,
  CuetMockSummarySchema,
  CuetOverviewSchema,
  CuetQuestionImportResultSchema,
  CuetSessionAnalysisSchema,
  CuetSubjectDetailSchema,
  CuetSyllabusImportResultSchema,
  SessionCreatedSchema,
  type CuetCreateMockBody,
  type CuetCreateSubjectBody,
  type CuetPatchSubjectBody,
  type CuetQuestionImportBody,
  type CuetSyllabusImportBody,
} from "@projectx/contracts";
import { getToken } from "./auth";
import { ApiError } from "./errors";
import { apiFetch, type ApiFetchOptions } from "./http";

export const CUET_EXAM = "cuet-ug";
/** API subject slug for a CUET subject URL segment ("physics" -> "cuet-ug-physics"). */
export const cuetSubjectSlug = (segment: string) => `${CUET_EXAM}-${segment}`;

const enc = encodeURIComponent;

// ------------------------------------------------------------------------------------------------------------ public
export async function cuetOverview() {
  const r = await apiFetch("/cuet", { schema: CuetOverviewSchema });
  return { data: r.data, tags: r.tags };
}

/** 404 -> ApiError with status 404 (render notFound()). */
export async function cuetSubject(segment: string) {
  const r = await apiFetch(`/cuet/subjects/${enc(segment)}`, { schema: CuetSubjectDetailSchema });
  return { data: r.data, tags: r.tags };
}

export async function cuetMocks(subject?: string) {
  const r = await apiFetch(`/cuet/mocks${subject ? `?subject=${enc(subject)}` : ""}`, { schema: z.array(CuetMockSummarySchema) });
  return { data: r.data, tags: r.tags };
}

// ----------------------------------------------------------------------------------------------------------- student
type AuthedOptions<S extends z.ZodType> = Omit<ApiFetchOptions<S>, "token" | "base">;
async function authed<S extends z.ZodType>(path: string, opts: AuthedOptions<S>) {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  return apiFetch(path, { ...opts, token, base: "browser" });
}

/** Subject detail as the signed-in viewer (mock `locked` flags reflect their Plus pass). */
export async function cuetSubjectForViewer(segment: string) {
  return (await authed(`/cuet/subjects/${enc(segment)}`, { schema: CuetSubjectDetailSchema })).data;
}
export async function cuetMocksForViewer(subject?: string) {
  return (await authed(`/cuet/mocks${subject ? `?subject=${enc(subject)}` : ""}`, { schema: z.array(CuetMockSummarySchema) })).data;
}

export async function cuetDashboard() {
  return (await authed("/me/cuet", { schema: CuetDashboardSchema })).data;
}

/** Replaces the selection. 400 VALIDATION_ERROR above the pattern's maximum (5) or for unknown subjects. */
export async function setCuetSubjects(subjects: string[]) {
  return (await authed("/me/cuet/subjects", { schema: z.object({ subjects: z.array(z.string()) }), method: "PUT", body: { subjects } })).data
    .subjects;
}

/**
 * Chapter/topic/subject practice through the shared engine. 422 NO_QUESTIONS when nothing is published yet.
 * `ui_mode: "learning"` gives immediate feedback after each answer.
 */
export async function startCuetPractice(opts: {
  clientRequestId: string;
  subject: string; // URL segment
  unitSlug?: string; // API chapter slug
  topicSlug?: string; // API topic slug
  difficulty?: ("EASY" | "MEDIUM" | "HARD")[];
  size?: number;
  excludeCorrect?: boolean;
}) {
  const mode = opts.topicSlug ? "TOPIC" : opts.unitSlug ? "CHAPTER" : "SUBJECT";
  const body = {
    client_request_id: opts.clientRequestId,
    mode,
    exam: CUET_EXAM,
    subject: cuetSubjectSlug(opts.subject),
    ...(opts.unitSlug ? { chapter: opts.unitSlug } : {}),
    ...(opts.topicSlug ? { topic: opts.topicSlug } : {}),
    size: opts.size ?? 10,
    ui_mode: "learning" as const,
    filters: {
      ...(opts.difficulty?.length ? { difficulty: opts.difficulty } : {}),
      exclude_correct: opts.excludeCorrect ?? true,
    },
  };
  return (await authed("/practice/sessions", { schema: SessionCreatedSchema, method: "POST", body })).data;
}

/**
 * Re-practise your CUET mistakes (unresolved) or bookmarks, in learning mode. The engine filters MISTAKES/BOOKMARKS
 * sessions by exam, so only CUET questions are included. 422 NO_QUESTIONS when there are none.
 */
export async function startCuetReview(kind: "MISTAKES" | "BOOKMARKS", clientRequestId: string, size = 20) {
  const body = { client_request_id: clientRequestId, mode: kind, exam: CUET_EXAM, size, ui_mode: "learning" as const, filters: { exclude_correct: false } };
  return (await authed("/practice/sessions", { schema: SessionCreatedSchema, method: "POST", body })).data;
}

/** Same client_request_id replays the same mock session. 403 PREMIUM_REQUIRED for a Plus mock without the pass. */
export async function startCuetMock(slug: string, clientRequestId: string) {
  return (
    await authed(`/cuet/mocks/${enc(slug)}/sessions`, { schema: CuetMockSessionSchema, method: "POST", body: { client_request_id: clientRequestId } })
  ).data;
}

export async function cuetSessionAnalysis(sessionId: string) {
  return (await authed(`/cuet/sessions/${enc(sessionId)}/analysis`, { schema: CuetSessionAnalysisSchema })).data;
}

export { AttemptResultSchema };

// ------------------------------------------------------------------------------------------------------------- admin
export async function adminCuetOverview() {
  return (await authed("/admin/cuet", { schema: CuetAdminOverviewSchema, retry: 1 })).data;
}
export async function adminCreateCuetSubject(body: CuetCreateSubjectBody) {
  return (await authed("/admin/cuet/subjects", { schema: z.object({ segment: z.string() }), method: "POST", body })).data;
}
export async function adminPatchCuetSubject(segment: string, body: CuetPatchSubjectBody) {
  return (await authed(`/admin/cuet/subjects/${enc(segment)}`, { schema: z.object({ ok: z.literal(true) }), method: "PATCH", body })).data;
}
export async function adminImportCuetSyllabus(segment: string, body: CuetSyllabusImportBody) {
  return (await authed(`/admin/cuet/subjects/${enc(segment)}/syllabus`, { schema: CuetSyllabusImportResultSchema, method: "POST", body })).data;
}
export async function adminImportCuetQuestions(body: CuetQuestionImportBody) {
  return (await authed("/admin/cuet/questions/import", { schema: CuetQuestionImportResultSchema, method: "POST", body })).data;
}
export async function adminCuetMocks() {
  return (await authed("/admin/cuet/mocks", { schema: z.array(CuetAdminMockSchema), retry: 1 })).data;
}
export async function adminCreateCuetMock(body: CuetCreateMockBody) {
  return (await authed("/admin/cuet/mocks", { schema: CuetAdminMockSchema, method: "POST", body })).data;
}
export async function adminSetCuetMockPublished(slug: string, publish: boolean) {
  return (await authed(`/admin/cuet/mocks/${enc(slug)}/${publish ? "publish" : "unpublish"}`, { schema: CuetAdminMockSchema, method: "POST" })).data;
}
