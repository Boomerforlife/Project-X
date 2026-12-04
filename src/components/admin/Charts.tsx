"use client";
/**
 * Dependency-free charts and metric cards for the admin dashboard: KPI cards with a period comparison, a daily
 * time-series chart (bars, stacked bars or lines, with a hover/focus read-out), ranked bars, a funnel, a retention
 * table and a quota meter with five warning levels. Exact numbers are always available as text for screen readers.
 */
import { useEffect, useId, useRef, useState } from "react";
import { delta, fmt, shortDay, usageLevel, type UsageLevel } from "@/lib/admin/overview";
import { cn } from "@/lib/cn";

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
export const fmtCompact = (n: number) => compact.format(n);

/* ------------------------------------------------------------------ KPI card */

export function Kpi({
  label,
  value,
  current,
  previous,
  vs,
  hint,
  tone,
  invert,
  size = "md",
  className,
}: {
  label: string;
  value: React.ReactNode;
  /** Raw numbers for the comparison badge; omit `previous` (or pass null) when there is no comparable period. */
  current?: number;
  previous?: number | null;
  /** What the comparison is against, e.g. "yesterday". */
  vs?: string;
  /** One-line definition of the metric. */
  hint?: React.ReactNode;
  tone?: "ok" | "warn" | "bad";
  /** A rise is bad (errors, failed payments). */
  invert?: boolean;
  size?: "md" | "lg";
  className?: string;
}) {
  const d = current !== undefined ? delta(current, previous) : null;
  const good = d && d.dir !== "flat" ? (d.dir === "up") !== Boolean(invert) : null;
  return (
    <div className={cn("flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4", tone === "bad" && "border-bad/50", tone === "warn" && "border-review/50", className)}>
      <p className="text-sm text-fg-muted">{label}</p>
      <p className={cn("mt-1 font-display font-semibold tabular-nums tracking-tight", size === "lg" ? "text-4xl" : "text-3xl", tone === "bad" && "text-bad", tone === "warn" && "text-review")}>{value}</p>
      {d && (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm">
          <span className={cn("inline-flex items-center gap-0.5 rounded px-1.5 font-medium tabular-nums", good === null ? "bg-surface-3 text-fg-muted" : good ? "bg-ok/15 text-ok" : "bg-bad/15 text-bad")}>
            <span aria-hidden>{d.dir === "up" ? "▲" : d.dir === "down" ? "▼" : "•"}</span>
            {d.text}
          </span>
          {vs && <span className="text-fg-muted">vs {vs} ({fmt(previous ?? 0)})</span>}
        </p>
      )}
      {hint && <p className="mt-auto pt-2 text-xs leading-snug text-fg-subtle">{hint}</p>}
    </div>
  );
}

export function KpiGrid({ children, cols = 4 }: { children: React.ReactNode; cols?: 3 | 4 | 5 }) {
  return <div className={cn("grid grid-cols-1 gap-3 min-[420px]:grid-cols-2", cols === 3 && "lg:grid-cols-3", cols === 4 && "lg:grid-cols-4", cols === 5 && "lg:grid-cols-5")}>{children}</div>;
}

/* ------------------------------------------------------------------ time series */

export type Series = { label: string; values: number[]; color: string; kind?: "bar" | "line"; stack?: boolean };

/**
 * Daily chart. Bars of the same `stack` group stack; other bars sit side by side; lines draw over the bars.
 * Hover or focus (arrow keys) shows every series for one day.
 */
export function TimeSeries({
  title,
  question,
  days,
  series,
  format = fmtCompact,
  height = 200,
  summary,
}: {
  title: string;
  /** The question this chart answers, shown under the title. */
  question?: string;
  days: string[];
  series: Series[];
  format?: (n: number) => string;
  height?: number;
  summary?: React.ReactNode;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  // Draw in real pixels so axis text stays 12px whatever the chart's width.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setW(Math.max(280, Math.round(e.contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = height;
  const padL = 44;
  const padB = 22;
  const padT = 8;
  const innerW = W - padL - 8;
  const innerH = H - padB - padT;
  const n = Math.max(1, days.length);
  const stacked = series.filter((s) => (s.kind ?? "bar") === "bar" && s.stack);
  const sideBars = series.filter((s) => (s.kind ?? "bar") === "bar" && !s.stack);
  const lines = series.filter((s) => s.kind === "line");
  const stackTotals = days.map((_, i) => stacked.reduce((a, s) => a + (s.values[i] ?? 0), 0));
  const max = Math.max(1, ...stackTotals, ...sideBars.flatMap((s) => s.values), ...lines.flatMap((s) => s.values));
  const nice = niceMax(max);
  const slot = innerW / n;
  const groups = (stacked.length ? 1 : 0) + sideBars.length;
  const barW = Math.max(1, Math.min(28, (slot * 0.75) / Math.max(1, groups)));
  const y = (v: number) => padT + innerH - (v / nice) * innerH;
  const ticks = [0, nice / 2, nice];
  const labelEvery = Math.ceil(n / 6);
  const empty = series.every((s) => s.values.every((v) => !v));

  return (
    <figure className="min-w-0">
      <figcaption>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="text-base font-medium">{title}</span>
          {summary && <span className="text-sm tabular-nums text-fg-muted">{summary}</span>}
        </div>
        {question && <p className="mt-0.5 text-sm text-fg-muted">{question}</p>}
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-soft" aria-hidden>
          {series.map((s) => (
            <li key={s.label} className="flex items-center gap-1.5">
              <span className={cn("inline-block", s.kind === "line" ? "h-0.5 w-4" : "size-3 rounded-sm")} style={{ background: s.color }} />
              {s.label}
            </li>
          ))}
        </ul>
      </figcaption>
      <div className="relative mt-2" ref={box}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-labelledby={`${id}-sr`}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
            else if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? n) - 1));
            else if (e.key === "Escape") setHover(null);
          }}
          onBlur={() => setHover(null)}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W - 8} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t === 0 ? undefined : "3 4"} />
              <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--fg-muted)">
                {format(t)}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const cx = padL + slot * i + slot / 2;
            let acc = 0;
            const left = cx - (groups * barW) / 2;
            return (
              <g key={d}>
                {hover === i && <rect x={padL + slot * i} y={padT} width={slot} height={innerH} fill="var(--surface-3)" opacity={0.6} />}
                {stacked.map((s) => {
                  const v = s.values[i] ?? 0;
                  const top = y(acc + v);
                  const h = y(acc) - top;
                  acc += v;
                  return v ? <rect key={s.label} x={left} y={top} width={barW} height={Math.max(1, h)} fill={s.color} rx={1.5} /> : null;
                })}
                {sideBars.map((s, k) => {
                  const v = s.values[i] ?? 0;
                  return v ? <rect key={s.label} x={left + (stacked.length ? 1 + k : k) * barW} y={y(v)} width={barW} height={Math.max(1, y(0) - y(v))} fill={s.color} rx={1.5} /> : null;
                })}
                <rect x={padL + slot * i} y={padT} width={slot} height={innerH} fill="transparent" onMouseEnter={() => setHover(i)} />
                {i % labelEvery === 0 || i === n - 1 ? (
                  <text x={cx} y={H - 4} textAnchor="middle" fontSize="12" fill="var(--fg-muted)">
                    {i === n - 1 || n - 1 - i >= labelEvery / 2 ? shortDay(d) : ""}
                  </text>
                ) : null}
              </g>
            );
          })}
          {lines.map((s) => (
            <polyline
              key={s.label}
              fill="none"
              stroke={s.color}
              strokeWidth={2.25}
              strokeLinejoin="round"
              points={s.values.map((v, i) => `${padL + slot * i + slot / 2},${y(v)}`).join(" ")}
            />
          ))}
          {hover !== null &&
            lines.map((s) => <circle key={s.label} cx={padL + slot * hover + slot / 2} cy={y(s.values[hover] ?? 0)} r={4} fill={s.color} stroke="var(--bg)" strokeWidth={2} />)}
        </svg>
        {empty && <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-fg-muted">Nothing recorded in this range</p>}
        {hover !== null && days[hover] && (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-36 rounded-lg border border-line-strong bg-surface-2 px-3 py-2 text-sm shadow-lg"
            style={{ left: `${Math.min(70, Math.max(0, ((padL + slot * hover) / W) * 100 - 8))}%` }}
          >
            <p className="font-medium">{shortDay(days[hover])}</p>
            {series.map((s) => (
              <p key={s.label} className="flex items-center justify-between gap-4 tabular-nums">
                <span className="flex items-center gap-1.5 text-fg-muted">
                  <span className="inline-block size-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </span>
                {format(s.values[hover] ?? 0)}
              </p>
            ))}
          </div>
        )}
      </div>
      <table className="sr-only" id={`${id}-sr`}>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Day</th>
            {series.map((s) => (
              <th key={s.label}>{s.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map((d, i) => (
            <tr key={d}>
              <td>{d}</td>
              {series.map((s) => (
                <td key={s.label}>{format(s.values[i] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  const step = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10;
  return step * p;
}

/* ------------------------------------------------------------------ ranked bars */

export function BarList({
  title,
  question,
  rows,
  label,
  format = fmtCompact,
  empty = "Nothing recorded yet.",
}: {
  title: string;
  question?: string;
  rows: { key: string; count: number; note?: string }[];
  label?: Record<string, string>;
  format?: (n: number) => string;
  empty?: string;
}) {
  const total = Math.max(1, rows.reduce((a, r) => a + r.count, 0));
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="min-w-0">
      <h3 className="text-base font-medium">{title}</h3>
      {question && <p className="mt-0.5 text-sm text-fg-muted">{question}</p>}
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-fg-muted">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2.5 text-sm">
          {rows.map((r) => (
            <li key={r.key}>
              <div className="flex justify-between gap-3">
                <span className="truncate">{label?.[r.key] ?? r.key}</span>
                <span className="shrink-0 tabular-nums text-fg-muted">
                  {format(r.count)} · {Math.round((r.count / total) * 100)}%{r.note ? ` · ${r.note}` : ""}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                <div className="h-full rounded-full bg-fg" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ funnel */

export function Funnel({ title, question, steps }: { title: string; question?: string; steps: { label: string; count: number; hint?: string }[] }) {
  const top = Math.max(1, steps[0]?.count ?? 1);
  return (
    <div className="min-w-0">
      <h3 className="text-base font-medium">{title}</h3>
      {question && <p className="mt-0.5 text-sm text-fg-muted">{question}</p>}
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => {
          const prev = i > 0 ? steps[i - 1]!.count : null;
          return (
            <li key={s.label} className="grid grid-cols-[minmax(0,11rem)_1fr_14rem] items-center gap-3 text-sm max-sm:grid-cols-[1fr_auto]">
              <span className="truncate" title={s.hint}>
                {s.label}
              </span>
              <div className="h-6 overflow-hidden rounded bg-surface-3 max-sm:order-3 max-sm:col-span-2" aria-hidden>
                <div className="h-full rounded bg-info/70" style={{ width: `${Math.max(s.count ? 2 : 0, (s.count / top) * 100)}%` }} />
              </div>
              <span className="text-right tabular-nums">
                <span className="font-medium">{fmt(s.count)}</span>
                <span className="ml-2 text-fg-muted">
                  {Math.round((s.count / top) * 100)}%{prev !== null && prev > 0 ? ` · ${Math.round((s.count / prev) * 100)}% of previous` : ""}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ retention cohorts */

export function CohortTable({ cohorts }: { cohorts: { week_start: string; size: number; active: number[] }[] }) {
  const weeks = Math.max(1, ...cohorts.map((c) => c.active.length));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[30rem] text-left text-sm">
        <caption className="sr-only">Weekly retention: share of each sign-up week that answered a question in later weeks</caption>
        <thead className="text-fg-muted">
          <tr>
            <th className="py-2 pr-3 font-medium">Signed up (week of)</th>
            <th className="py-2 pr-3 text-right font-medium">People</th>
            {Array.from({ length: weeks }, (_, k) => (
              <th key={k} className="px-1 py-2 text-center font-medium">
                {k === 0 ? "Same week" : `Week ${k}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cohorts.map((c) => (
            <tr key={c.week_start} className="border-t border-line">
              <td className="py-2 pr-3">{shortDay(c.week_start)}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{fmt(c.size)}</td>
              {Array.from({ length: weeks }, (_, k) => {
                const v = c.active[k];
                if (v === undefined) return <td key={k} className="px-1 py-2" aria-label="not yet" />;
                const r = c.size ? v / c.size : 0;
                return (
                  <td key={k} className="px-1 py-1.5 text-center tabular-nums">
                    <span className="block rounded px-1 py-1" style={{ background: `color-mix(in oklab, var(--info) ${Math.round(r * 70)}%, transparent)` }} title={`${v} of ${c.size}`}>
                      {Math.round(r * 100)}%
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ quota meter */

const LEVEL_STYLE: Record<UsageLevel["key"], { bar: string; badge: string }> = {
  normal: { bar: "bg-ok", badge: "bg-ok/15 text-ok" },
  approaching: { bar: "bg-info", badge: "bg-info/15 text-info" },
  high: { bar: "bg-review", badge: "bg-review/15 text-review" },
  critical: { bar: "bg-bad", badge: "bg-bad/15 text-bad" },
  reached: { bar: "bg-bad", badge: "bg-bad text-bg" },
};

/** Usage against a real, documented limit. Bands: <70 % normal, 70–84 approaching, 85–94 high, 95–99 critical, 100 reached. */
export function QuotaMeter({
  label,
  used,
  limit,
  format,
  resets,
  projection,
  note,
  estimate,
}: {
  label: string;
  used: number;
  limit: number;
  format: (n: number) => string;
  resets?: string;
  projection?: string | null;
  note?: React.ReactNode;
  estimate?: boolean;
}) {
  const r = limit > 0 ? used / limit : 0;
  const level = usageLevel(used, limit);
  const s = LEVEL_STYLE[level.key];
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <span className={cn("shrink-0 rounded px-2 py-0.5 text-xs font-semibold", s.badge)}>{level.label}</span>
      </div>
      <p className="mt-2 font-display text-2xl font-semibold tabular-nums">
        {estimate && "≈ "}
        {Math.round(r * 1000) / 10}%
      </p>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r * 100)} aria-valuetext={`${Math.round(r * 100)}%, ${level.label}`} className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-3">
        <div className={cn("h-full rounded-full", s.bar)} style={{ width: `${Math.min(100, r * 100)}%` }} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <dt className="text-fg-muted">Used</dt>
        <dd className="text-right tabular-nums">{format(used)}</dd>
        <dt className="text-fg-muted">Limit</dt>
        <dd className="text-right tabular-nums">{format(limit)}</dd>
        <dt className="text-fg-muted">Remaining</dt>
        <dd className="text-right tabular-nums">{format(Math.max(0, limit - used))}</dd>
        {resets && (
          <>
            <dt className="text-fg-muted">Resets</dt>
            <dd className="text-right">{resets}</dd>
          </>
        )}
        {projection !== undefined && (
          <>
            <dt className="text-fg-muted">At this rate</dt>
            <dd className="text-right">{projection ?? "Won't run out before reset"}</dd>
          </>
        )}
      </dl>
      {note && <p className="mt-2 text-xs leading-snug text-fg-subtle">{note}</p>}
    </div>
  );
}

/** A metric the platform cannot measure yet: says why and what would be needed. Never shows a number. */
export function Unavailable({ title, why, needs }: { title: string; why: string; needs?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong p-4 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <span className="rounded bg-surface-3 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-fg-muted">Not measured</span>
        {title}
      </p>
      <p className="mt-1.5 text-fg-muted">{why}</p>
      {needs && <p className="mt-1 text-fg-muted">Needed: {needs}</p>}
    </div>
  );
}
