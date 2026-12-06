/**
 * Question review client (existing admin endpoints; contracts in packages/contracts/src/{dto/admin,routes/requests}.ts).
 * Reads need REVIEWER or ADMIN; publish / unpublish / archive need ADMIN. The API enforces this, and also re-checks the
 * publication guard on publish. Browser-only.
 */
import {
  AdminQuestionListItemSchema,
  AdminQuestionSchema,
  SolutionVersionFullSchema,
  type ApproveBody,
  type CreateSolutionBody,
  type PatchQuestionBody,
  type PublishBody,
  type RejectBody,
  type TransitionBody,
} from "@projectx/contracts";
import { z } from "zod";
import { getToken } from "./auth";
import { ApiError } from "./errors";
import { apiFetch } from "./http";

const enc = encodeURIComponent;

async function authed<S extends z.ZodType>(path: string, opts: { schema: S; method?: "GET" | "POST" | "PATCH"; body?: unknown; retry?: number }) {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  return apiFetch(path, { ...opts, token, base: "browser" });
}

export type ReviewListFilter = {
  exam: string;
  subject?: string; // API slug, e.g. cuet-ug-physics
  publication_status?: string; // csv
  verification_status?: string; // csv
  origin?: string;
  cursor?: string | null;
  limit?: number;
};

export async function adminListQuestions(f: ReviewListFilter) {
  const q = new URLSearchParams({ exam: f.exam, limit: String(f.limit ?? 25) });
  if (f.subject) q.set("subject", f.subject);
  if (f.publication_status) q.set("publication_status", f.publication_status);
  if (f.verification_status) q.set("verification_status", f.verification_status);
  if (f.origin) q.set("origin", f.origin);
  if (f.cursor) q.set("cursor", f.cursor);
  const r = await authed(`/admin/questions?${q.toString()}`, { schema: z.array(AdminQuestionListItemSchema), retry: 1 });
  return { items: r.data, nextCursor: r.meta?.page?.next_cursor ?? null };
}

export async function adminGetQuestion(id: string) {
  return (await authed(`/admin/questions/${enc(id)}`, { schema: AdminQuestionSchema, retry: 1 })).data;
}
export async function adminGetSolution(id: string, versionId: string) {
  return (await authed(`/admin/questions/${enc(id)}/solutions/${enc(versionId)}`, { schema: SolutionVersionFullSchema, retry: 1 })).data;
}
export async function adminPatchQuestion(id: string, body: PatchQuestionBody) {
  return (await authed(`/admin/questions/${enc(id)}`, { schema: AdminQuestionSchema, method: "PATCH", body })).data;
}
export async function adminCreateSolution(id: string, body: CreateSolutionBody) {
  return (await authed(`/admin/questions/${enc(id)}/solutions`, { schema: SolutionVersionFullSchema, method: "POST", body })).data;
}
export async function adminApprove(id: string, body: ApproveBody) {
  return (await authed(`/admin/questions/${enc(id)}/approve`, { schema: AdminQuestionSchema, method: "POST", body })).data;
}
export async function adminReject(id: string, body: RejectBody) {
  return (await authed(`/admin/questions/${enc(id)}/reject`, { schema: AdminQuestionSchema, method: "POST", body })).data;
}
export async function adminPublish(id: string, body: PublishBody) {
  return (await authed(`/admin/questions/${enc(id)}/publish`, { schema: AdminQuestionSchema, method: "POST", body })).data;
}
export async function adminTransition(id: string, action: "unpublish" | "archive" | "restore", body: TransitionBody) {
  return (await authed(`/admin/questions/${enc(id)}/${action}`, { schema: AdminQuestionSchema, method: "POST", body })).data;
}
