/**
 * Admin overview client (GET /admin/metrics, schema in packages/contracts/src/dto/admin-metrics.ts). Browser-only.
 * The API enforces the ADMIN role; this module only attaches the signed-in user's token.
 */
import { z } from "zod";
import { AdminActivitySchema, AdminInsightsSchema, AdminLimitsSchema, AdminMetricsSchema, AdminSearchSchema, AdminTrafficSchema, AdminAdsSchema, AdminReportsSchema, type AdminRange } from "@projectx/contracts";
import { getToken } from "./auth";
import { browserBaseUrl } from "./env";
import { ApiError } from "./errors";
import { apiFetch } from "./http";

export async function adminMetrics() {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  return (await apiFetch("/admin/metrics", { schema: AdminMetricsSchema, token, base: "browser", retry: 1 })).data;
}

/** Open question reports with the sender's email (GET /admin/reports). */
export async function adminReports() {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  return (await apiFetch("/admin/reports", { schema: AdminReportsSchema, token, base: "browser", retry: 1 })).data.reports;
}

/** Close one student question report (POST /admin/reports/{id}/resolve). Safe to repeat. */
export async function resolveReport(id: string) {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  await apiFetch(`/admin/reports/${encodeURIComponent(id)}/resolve`, { schema: z.object({ ok: z.literal(true) }), token, base: "browser", method: "POST" });
}

export async function adminLimits() {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  return (await apiFetch("/admin/limits", { schema: AdminLimitsSchema, token, base: "browser", retry: 1 })).data;
}

export async function adminSearch() {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  return (await apiFetch("/admin/search", { schema: AdminSearchSchema, token, base: "browser", retry: 1 })).data;
}

export async function adminAds() {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  return (await apiFetch("/admin/ads", { schema: AdminAdsSchema, token, base: "browser", retry: 1 })).data;
}

/** Growth, sign-ins, engagement, retention, revenue and content quality for one range (cached by the API for a minute). */
export async function adminInsights(range: AdminRange, excludeStaff: boolean) {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  const q = new URLSearchParams({ range, exclude_staff: String(excludeStaff) });
  return (await apiFetch(`/admin/insights?${q.toString()}`, { schema: AdminInsightsSchema, token, base: "browser", retry: 1 })).data;
}

/** One page of the activity feed, newest first; pass the previous page's `next_before` for the next one. */
export async function adminActivity(opts: { before?: string | null; excludeStaff: boolean; limit?: number }) {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  const q = new URLSearchParams({ limit: String(opts.limit ?? 25), exclude_staff: String(opts.excludeStaff) });
  if (opts.before) q.set("before", opts.before);
  return (await apiFetch(`/admin/activity?${q.toString()}`, { schema: AdminActivitySchema, token, base: "browser", retry: 1 })).data;
}

/** Cloud Run traffic, status codes, latency and error logs (Cloud Monitoring; cached by the API for five minutes). */
export async function adminTraffic() {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  return (await apiFetch("/admin/traffic", { schema: AdminTrafficSchema, token, base: "browser", retry: 1 })).data;
}

const HealthSchema = z.object({ data: z.object({ status: z.string(), version: z.string().optional(), db: z.string().optional() }) });
export type ApiHealth = { ok: boolean; status: string; db: string | null; version: string | null; ms: number };

/** Live API health as the browser sees it (public endpoint, no token). */
export async function apiHealth(): Promise<ApiHealth> {
  const t0 = performance.now();
  try {
    const r = await fetch(`${browserBaseUrl()}/health`, { cache: "no-store" });
    const ms = Math.round(performance.now() - t0);
    const parsed = HealthSchema.safeParse(await r.json());
    if (!r.ok || !parsed.success) return { ok: false, status: `HTTP ${r.status}`, db: null, version: null, ms };
    const d = parsed.data.data;
    return { ok: d.status === "ok" && (d.db ?? "ok") === "ok", status: d.status, db: d.db ?? null, version: d.version ?? null, ms };
  } catch {
    return { ok: false, status: "unreachable", db: null, version: null, ms: Math.round(performance.now() - t0) };
  }
}
