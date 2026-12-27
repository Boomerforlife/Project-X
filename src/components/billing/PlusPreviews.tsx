import { cn } from "@/lib/cn";

/**
 * Small pictures of what Plus opens, for the pricing page and the locked sections. They copy the shape of the real
 * screens (study plan, paper analysis) with made-up numbers, so each is captioned "Example" and hidden from screen
 * readers: the text beside them says the same thing.
 */
function Frame({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div aria-hidden className={cn("plus-tint rounded-xl border border-line bg-surface p-4", className)}>
      <div className="flex items-center justify-between">
        <span className="text-xs text-fg-muted">{label}</span>
        <span className="font-pixel text-[0.6rem] uppercase tracking-[0.15em] text-fg-subtle">Example</span>
      </div>
      {children}
    </div>
  );
}

const DAYS = [
  { d: "Mon", task: "Electrostatics", kind: "Practice", color: "bg-physics", done: true },
  { d: "Tue", task: "Chemical bonding", kind: "Timed drill", color: "bg-chemistry", done: true },
  { d: "Wed", task: "Definite integrals", kind: "Practice", color: "bg-mathematics", done: false },
  { d: "Thu", task: "Redo mistakes", kind: "Electrostatics", color: "bg-physics", done: false },
];

export function PlanPreview({ className }: { className?: string }) {
  return (
    <Frame label="Week 1" className={className}>
      <ul className="mt-3 space-y-1.5">
        {DAYS.map((x, i) => (
          <li key={x.d} className={cn("grid grid-cols-[2.25rem_3px_1fr_auto] items-center gap-2.5 rounded-md px-2 py-1.5 text-sm", i === 2 && "bg-surface-2")}>
            <span className="text-xs text-fg-muted">{x.d}</span>
            <span className={cn("h-6", x.color)} />
            <span className="min-w-0">
              <span className="block truncate leading-tight">{x.task}</span>
              <span className="block text-[11px] leading-tight text-fg-muted">{x.kind}</span>
            </span>
            <span className={cn("size-3", x.done ? "bg-ok" : "border border-line-strong")} />
          </li>
        ))}
      </ul>
    </Frame>
  );
}

const CHAPTERS = [
  { name: "Current electricity", got: 12, max: 16, focus: false },
  { name: "Thermodynamics", got: 3, max: 12, focus: true },
  { name: "Coordinate geometry", got: 8, max: 12, focus: false },
];

export function AnalysisPreview({ className }: { className?: string }) {
  return (
    <Frame label="Where the marks went" className={className}>
      <ul className="mt-3 space-y-3">
        {CHAPTERS.map((c) => (
          <li key={c.name} className="text-sm">
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate">
                {c.name}
                {c.focus && <span className="ml-2 text-[11px] text-review">Focus</span>}
              </span>
              <span className="tabular-nums text-fg-muted">
                {c.got}/{c.max}
              </span>
            </span>
            <span className="mt-1.5 block h-1.5 bg-surface-3">
              <span className={cn("block h-full", c.focus ? "bg-review" : "bg-fg")} style={{ width: `${(c.got / c.max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex justify-between border-t border-line pt-3 text-xs text-fg-muted">
        <span>Time on right answers: 1m 48s</span>
        <span>On wrong: 2m 35s</span>
      </p>
    </Frame>
  );
}

export function PapersPreview({ className }: { className?: string }) {
  return (
    <Frame label="Full papers this month" className={className}>
      <ul className="mt-3 grid grid-cols-4 gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className={cn("flex aspect-[3/4] flex-col gap-1 border p-1.5", i < 5 ? "border-plus/60 bg-plus/10" : "border-line-strong")}>
            <span className={cn("h-1 w-2/3", i < 5 ? "bg-plus" : "bg-surface-3")} />
            <span className="h-0.5 w-full bg-surface-3" />
            <span className="h-0.5 w-full bg-surface-3" />
            <span className="h-0.5 w-1/2 bg-surface-3" />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-fg-muted">Every attempt keeps its own score</p>
    </Frame>
  );
}
