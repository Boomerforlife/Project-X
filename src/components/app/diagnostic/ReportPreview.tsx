import { cn } from "@/lib/cn";

/**
 * A wordless sketch of what a diagnostic report looks like: subject rows, a bar each, and the three bands the report uses.
 * Decorative only (aria-hidden), and captioned "Example" so it never reads as the student's own result.
 */
const ROWS = [
  { name: "Physics", color: "bg-physics", text: "text-physics", fill: 0.42, band: "Needs work", tone: "border-bad/50 text-bad" },
  { name: "Chemistry", color: "bg-chemistry", text: "text-chemistry", fill: 0.66, band: "Getting there", tone: "border-review/50 text-review" },
  { name: "Mathematics", color: "bg-mathematics", text: "text-mathematics", fill: 0.84, band: "Strong", tone: "border-ok/50 text-ok" },
] as const;
const BIOLOGY = { ...ROWS[2], name: "Biology", color: "bg-biology", text: "text-biology" } as const;

export function ReportPreview({ className, blurred = false, neet = false }: { className?: string; blurred?: boolean; neet?: boolean }) {
  const rows = neet ? [ROWS[0], ROWS[1], BIOLOGY] : ROWS;
  return (
    <div aria-hidden className={cn("rounded-xl border border-line bg-bg/60 p-4 sm:p-5", className)}>
      <div className="flex items-center justify-between">
        <span className="eyebrow">Example report</span>
        <span className="font-pixel text-[0.6rem] uppercase tracking-[0.2em] text-fg-subtle">By chapter</span>
      </div>
      <ul className={cn("mt-4 space-y-4", blurred && "select-none blur-[3px]")}>
        {rows.map((r, i) => (
          <li key={r.name}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className={cn("font-medium", r.text)}>{r.name}</span>
              <span className={cn("inline-flex h-5 items-center rounded-sm border px-1.5 text-[11px] font-medium", r.tone)}>{r.band}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
              <div className={cn("fill-in h-full rounded-full", r.color)} style={{ "--fill": r.fill, "--delay": `${0.25 + i * 0.15}s` } as React.CSSProperties} />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-5 grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, d) => (
          <span key={d} className={cn("stagger-in h-6 rounded-[3px]", d < 3 ? "bg-surface-3" : "bg-surface-2")} style={{ "--i": d + 4 } as React.CSSProperties} />
        ))}
      </div>
      <p className="mt-2 text-[11px] text-fg-subtle">Then a day-by-day plan</p>
    </div>
  );
}
