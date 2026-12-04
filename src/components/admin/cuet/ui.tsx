"use client";
/** Small shared pieces for the CUET admin tabs (uses only existing primitives and tokens). */
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/Primitives";

/** "CODE: message" so an admin can act on it (422 NOT_ENOUGH_QUESTIONS, 403 FORBIDDEN, ...). */
export function errText(e: unknown, what = "Request failed"): string {
  if (isApiError(e)) return `${what} (HTTP ${e.status} ${e.code}): ${e.message}${e.requestId ? ` [request ${e.requestId}]` : ""}`;
  return e instanceof Error ? `${what}: ${e.message}` : what;
}

export const fieldClass = "mt-1 h-10 w-full rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-fg disabled:opacity-60";
export const textareaClass =
  "mt-1 w-full rounded-md border border-line bg-surface p-3 font-mono text-xs leading-relaxed outline-none focus:border-fg disabled:opacity-60";

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block text-sm", className)}>
      <span className="text-fg-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-fg-subtle">{hint}</span>}
    </label>
  );
}

export function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <Card className="border-bad/50 p-3 text-sm" role="alert">
      {children}
    </Card>
  );
}

export function OkBox({ children }: { children: React.ReactNode }) {
  return (
    <Card className="border-ok/50 p-3 text-sm" role="status">
      {children}
    </Card>
  );
}

export function Badge({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "warn" | "ok" | "bad" }) {
  const c = { muted: "border-line text-fg-muted", warn: "border-review/60 text-review", ok: "border-ok/60 text-ok", bad: "border-bad/60 text-bad" }[tone];
  return <span className={cn("inline-block whitespace-nowrap rounded border px-1.5 py-0.5 text-xs", c)}>{children}</span>;
}

export const n = (v: number) => v.toLocaleString("en-IN");
export const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "-");

export function parseJson(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    return { ok: false, error: `Not valid JSON: ${e instanceof Error ? e.message : "parse error"}` };
  }
}

export function zodIssues(issues: { path: PropertyKey[]; message: string }[]): string[] {
  return issues.slice(0, 12).map((i) => `${i.path.length ? i.path.map(String).join(".") : "(root)"}: ${i.message}`);
}
