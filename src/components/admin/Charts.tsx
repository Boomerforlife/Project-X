"use client";
/**
 * Small dependency-free charts for the admin pages: a daily column chart with axis labels and hover values, a
 * horizontal bar list and a usage meter against a limit. Exact numbers are always available to screen readers.
 */
import { cn } from "@/lib/cn";

export type Point = { label: string; value: number };

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

/** Column chart over a series (e.g. 30 days). `format` renders values for tooltips and the axis. */
export function ColumnChart({ title, points, format = (n) => compact.format(n), total, className }: { title: string; points: Point[]; format?: (n: number) => string; total?: string; className?: string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const sum = points.reduce((a, p) => a + p.value, 0);
  return (
    <figure className={cn("min-w-0", className)}>
      <figcaption className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{title}</span>
        <span className="tabular-nums text-fg-muted">{total ?? `${format(sum)} total`}</span>
      </figcaption>
      <div className="mt-2 grid grid-cols-[auto_1fr] gap-2" aria-hidden>
        <div className="flex h-28 flex-col justify-between text-right text-[0.65rem] tabular-nums text-fg-subtle">
          <span>{format(max)}</span>
          <span>{format(Math.round(max / 2))}</span>
          <span>0</span>
        </div>
        <div className="relative h-28 border-b border-l border-line">
          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
          <div className="absolute inset-0 flex items-end gap-[2px] px-[2px]">
            {points.map((p) => (
              <div key={p.label} className="group relative flex h-full flex-1 items-end">
                <div className={cn("w-full rounded-t-sm transition-colors", p.value ? "bg-fg group-hover:bg-fg-muted" : "bg-surface-3")} style={{ height: `${p.value ? Math.max(3, (p.value / max) * 100) : 2}%` }} />
                <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-fg px-1.5 py-0.5 text-[0.65rem] text-bg group-hover:block">
                  {p.label}: {format(p.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-1 flex justify-between pl-8 text-[0.65rem] text-fg-subtle" aria-hidden>
        <span>{points[0]?.label}</span>
        <span>{points.at(-1)?.label}</span>
      </div>
      <ul className="sr-only">
        {points.map((p) => (
          <li key={p.label}>
            {p.label}: {format(p.value)}
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Horizontal bars, largest first, with the share of the total. */
export function BarList({ title, rows, label, format = (n) => compact.format(n) }: { title: string; rows: { key: string; count: number }[]; label?: Record<string, string>; format?: (n: number) => string }) {
  const total = Math.max(1, rows.reduce((a, r) => a + r.count, 0));
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="mt-2 space-y-2 text-sm">
        {rows.map((r) => (
          <li key={r.key}>
            <div className="flex justify-between gap-3">
              <span className="truncate">{label?.[r.key] ?? r.key}</span>
              <span className="shrink-0 tabular-nums text-fg-muted">
                {format(r.count)} · {Math.round((r.count / total) * 100)}%
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden>
              <div className="h-full rounded-full bg-fg" style={{ width: `${(r.count / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Usage against a limit: green-ish under 70 %, amber to 90 %, red above (text says it too, not colour alone). */
export function Meter({ label, used, limit, format, note, estimate }: { label: string; used: number; limit: number; format: (n: number) => string; note?: React.ReactNode; estimate?: boolean }) {
  const pct = limit > 0 ? used / limit : 0;
  const level = pct >= 0.9 ? "Near the limit" : pct >= 0.7 ? "Watch" : "OK";
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className={cn("rounded px-1.5 text-[0.65rem] font-semibold uppercase", pct >= 0.9 ? "bg-bad/20 text-bad" : pct >= 0.7 ? "bg-review/20 text-review" : "bg-surface-3 text-fg-muted")}>{level}</span>
      </div>
      <p className="mt-1 font-display text-xl font-semibold tabular-nums">
        {estimate && "≈ "}
        {format(used)} <span className="text-sm font-normal text-fg-muted">of {format(limit)} ({Math.round(pct * 100)}%)</span>
      </p>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)} className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3">
        <div className={cn("h-full rounded-full", pct >= 0.9 ? "bg-bad" : pct >= 0.7 ? "bg-review" : "bg-ok")} style={{ width: `${Math.min(100, pct * 100)}%` }} />
      </div>
      {note && <p className="mt-1 text-xs text-fg-muted">{note}</p>}
    </div>
  );
}
