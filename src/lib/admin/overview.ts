/**
 * Pure helpers for the admin overview: number formatting and the "needs attention" list.
 * Every alert is derived from numbers the API returned; nothing is guessed.
 */
import type { AdminMetrics } from "@projectx/contracts";

const nf = new Intl.NumberFormat("en-IN");
export const fmt = (n: number) => nf.format(n);

/** Paise → "₹1,234" (whole rupees) or "₹12.50". */
export function inr(paise: number): string {
  const r = paise / 100;
  return `₹${new Intl.NumberFormat("en-IN", { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 }).format(r)}`;
}

export function pct(v: number | null | undefined): string {
  return v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`;
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 10 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

/** "3 h ago" style, relative to `now`. */
export function ago(isoTs: string | null, now: Date = new Date()): string {
  if (!isoTs) return "never";
  const s = Math.max(0, Math.round((now.getTime() - new Date(isoTs).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86_400)} d ago`;
}

export const sumBuckets = (rows: { count: number }[]) => rows.reduce((a, r) => a + r.count, 0);
export const bucket = (rows: { key: string; count: number }[], key: string) => rows.find((r) => r.key === key)?.count ?? 0;

export type Alert = { level: "warn" | "info"; text: string };

export function alertsFor(m: AdminMetrics, apiOk: boolean | null): Alert[] {
  const out: Alert[] = [];
  if (apiOk === false) out.push({ level: "warn", text: "The API health check is failing from this browser." });
  if (m.billing.webhooks_unprocessed > 0)
    out.push({ level: "warn", text: `${fmt(m.billing.webhooks_unprocessed)} Razorpay webhook event(s) received but not processed.` });
  const failedJobs = bucket(m.pipeline.jobs_by_status, "DEAD");
  if (failedJobs > 0) out.push({ level: "warn", text: `${fmt(failedJobs)} ingestion job(s) failed.` });
  if (m.support.reports_open > 0) out.push({ level: "warn", text: `${fmt(m.support.reports_open)} open question report(s) from students.` });
  if (m.users.admins === 0) out.push({ level: "warn", text: "No account has the ADMIN role." });
  if (m.support.doubts_open > 0) out.push({ level: "info", text: `${fmt(m.support.doubts_open)} open doubt(s).` });
  if (m.content.published_without_text > 0)
    out.push({ level: "info", text: `${fmt(m.content.published_without_text)} published question(s) have no readable text (image only), so they stay out of the sitemap.` });
  if (m.users.active_7d === 0) out.push({ level: "info", text: "No student answered a question in the last 7 days." });
  return out;
}

/** Change from a previous period. `previous` null = no comparable period (shown as no badge, never as 0 %). */
export type Delta = { dir: "up" | "down" | "flat"; text: string };
export function delta(current: number, previous: number | null | undefined): Delta | null {
  if (previous === null || previous === undefined) return null;
  if (current === previous) return { dir: "flat", text: "no change" };
  const dir = current > previous ? "up" : "down";
  if (previous === 0) return { dir, text: `+${fmt(current)} from 0` };
  const p = ((current - previous) / previous) * 100;
  const rounded = Math.abs(p) >= 10 ? Math.round(p) : Math.round(p * 10) / 10;
  return { dir, text: `${rounded > 0 ? "+" : ""}${rounded}%` };
}

/** Quota warning levels (share of a limit used). Text labels go with the colour so colour is never the only cue. */
export type UsageLevel = { key: "normal" | "approaching" | "high" | "critical" | "reached"; label: string };
export function usageLevel(used: number, limit: number): UsageLevel {
  const r = limit > 0 ? used / limit : 0;
  if (r >= 1) return { key: "reached", label: "Limit reached" };
  if (r >= 0.95) return { key: "critical", label: "Critical" };
  if (r >= 0.85) return { key: "high", label: "High usage" };
  if (r >= 0.7) return { key: "approaching", label: "Approaching limit" };
  return { key: "normal", label: "Normal" };
}

/**
 * Days until a quota runs out at the average daily rate so far, or null when that is not meaningful (no usage yet,
 * or the limit resets before it would be reached).
 */
export function daysToLimit(used: number, limit: number, daysElapsed: number, daysLeftInCycle: number | null): number | null {
  if (used <= 0 || daysElapsed <= 0) return null;
  if (used >= limit) return 0;
  const days = (limit - used) / (used / daysElapsed);
  if (daysLeftInCycle !== null && days > daysLeftInCycle) return null;
  return Math.max(0, Math.floor(days));
}

/** Share as "41%" or "41.2%" below 10 %; "—" when the denominator is zero. */
export function share(part: number, whole: number): string {
  if (whole <= 0) return "—";
  const p = (part / whole) * 100;
  return `${p >= 10 || p === 0 ? Math.round(p) : p.toFixed(1)}%`;
}

/** "4 Dec, 9:03 pm" in India time. */
export function istTime(isoTs: string): string {
  return new Date(isoTs).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** "2026-12-04" → "4 Dec". */
export function shortDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });
}
