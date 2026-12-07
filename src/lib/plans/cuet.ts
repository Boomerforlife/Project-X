/**
 * CUET UG study plans: the same /plans API and @projectx/plans algorithm as JEE and NEET (one active plan per exam, so a
 * CUET plan sits beside a JEE plan), scoped to the subjects the student takes. Only the web side differs: CUET questions
 * run in the CUET players (the exam shell for timed work, the learning player otherwise), and a CUET student does not
 * need the JEE/NEET onboarding.
 */
import { DiagnosticCreatedSchema, DiagnosticReportSchema, PlanItemStartedSchema, StudyPlanSchema, type DiagnosticReport, type PlanItem, type StudyPlan } from "@projectx/contracts";
import type { z } from "zod";
import { CUET_ROUTES } from "@/components/cuet/meta";
import { getToken } from "@/lib/api/auth";
import { CUET_EXAM, cuetSubjectSlug } from "@/lib/api/cuet";
import { ApiError, isApiError } from "@/lib/api/errors";
import { apiFetch } from "@/lib/api/http";
import { PlusRequiredError } from "@/lib/plans";

const enc = encodeURIComponent;
/** Which CUET diagnostic this browser started (a pointer only; the server holds the session). Separate from JEE/NEET's. */
const LAST = "projectx-last-diagnostic:cuet";

async function authed<S extends z.ZodType>(path: string, schema: S, method: "GET" | "POST" = "GET", body?: unknown): Promise<z.infer<S>> {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  try {
    return (await apiFetch(path, { schema, token, base: "browser", method, body })).data;
  } catch (e) {
    if (isApiError(e) && (e.details as { reason?: string } | undefined)?.reason === "PREMIUM_REQUIRED") throw new PlusRequiredError();
    throw e;
  }
}

export function lastCuetDiagnostic(): string | null {
  try {
    return localStorage.getItem(LAST);
  } catch {
    return null;
  }
}
export function forgetCuetDiagnostic(): void {
  try {
    localStorage.removeItem(LAST);
  } catch {
    /* convenience only */
  }
}

/** Where a CUET plan session opens: timed work in the exam shell (back to the plan after submitting), the rest in the learning player. */
export function cuetSessionHref(sessionId: string, timed: boolean): string {
  return timed ? `/cbt/cuet/?session=${enc(sessionId)}&from=plan` : `${CUET_ROUTES.practice}?session=${enc(sessionId)}`;
}

/** Starts a diagnostic: one question from every unit of these subjects that has a question with a difficulty. */
export async function startCuetDiagnostic(segments: string[]): Promise<{ sessionId: string; questions: number; shortBy: number }> {
  const r = await authed("/plans/diagnostic", DiagnosticCreatedSchema, "POST", {
    client_request_id: crypto.randomUUID(),
    exam: CUET_EXAM,
    subjects: segments.map(cuetSubjectSlug),
  });
  try {
    localStorage.setItem(LAST, r.session.id);
  } catch {
    /* the report is still reachable from the results page */
  }
  return { sessionId: r.session.id, questions: r.questions.length, shortBy: r.short_by };
}

export async function cuetDiagnosticReport(sessionId: string): Promise<DiagnosticReport> {
  return authed(`/plans/diagnostic/${enc(sessionId)}/report`, DiagnosticReportSchema);
}

export async function createCuetPlan(diagnosticId: string, days: 7 | 14 | 30, dailyMinutes: 30 | 60 | 90 | 120): Promise<StudyPlan> {
  return authed("/plans", StudyPlanSchema, "POST", { client_request_id: crypto.randomUUID(), diagnostic_session_id: diagnosticId, daily_minutes: dailyMinutes, days });
}

/** The active CUET plan, or null when there is none. */
export async function currentCuetPlan(): Promise<StudyPlan | null> {
  try {
    return await authed(`/plans/current?exam=${CUET_EXAM}`, StudyPlanSchema);
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null;
    throw e;
  }
}

/** Starts a plan item and says where to go (null: nothing to open). */
export async function startCuetItem(plan: StudyPlan, item: PlanItem): Promise<string | null> {
  const r = await authed(`/plans/${enc(plan.id)}/items/${enc(item.key)}/start`, PlanItemStartedSchema, "POST");
  if (item.kind === "REVIEW_DIAGNOSTIC") return CUET_ROUTES.results(plan.diagnostic_session_id);
  if (!r.session) return null;
  return cuetSessionHref(r.session.session.id, item.kind === "TIMED" || item.kind === "CHECKPOINT");
}

/** "cuet-ug-economics" -> "economics". */
export const segmentOf = (slug: string) => slug.replace(/^cuet-ug-/, "");
