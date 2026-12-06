/**
 * Small server-safe building blocks for the public CUET UG pages. Everything shown is read from the API; labels and
 * accents come from ../meta.ts. Colour is never the only signal: statuses carry text, codes carry a label.
 */
import type { CuetCategory, CuetContentStatus, CuetSyllabusRef, CuetTestPattern } from "@projectx/contracts";
import { cn } from "@/lib/cn";
import { CATEGORY, CONTENT_STATUS, provisionalNote } from "../meta";

/** The official CUET UG syllabus index on NTA's site (linked from the syllabus page and the landing). */
export const NTA_SYLLABUS_PAGE = "https://cuet.nta.nic.in/cuetug-2026-syllabus/";

/** "+5 / −1" (or "no negative marking"); marks_wrong is a positive number in the contract. */
export function marking(correct: number, wrong: number): string {
  return wrong > 0 ? `+${correct} / −${wrong}` : `+${correct}, no negative marking`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
}

/** Monospaced NTA paper code, the visual anchor of every CUET subject. */
export function CodeChip({ code, category, size = "sm", className }: { code: string | null; category: CuetCategory; size?: "sm" | "lg"; className?: string }) {
  return (
    <span
      style={{ "--cuet-accent": CATEGORY[category].accent } as React.CSSProperties}
      className={cn(
        "inline-flex shrink-0 items-center justify-center border border-line-strong border-l-[3px] border-l-[var(--cuet-accent)] bg-surface font-mono font-semibold tabular-nums text-fg",
        size === "lg" ? "h-14 min-w-[5.5rem] rounded-md px-3 text-3xl tracking-tight sm:h-16 sm:min-w-[6.5rem] sm:text-4xl" : "h-7 min-w-[3.25rem] rounded-sm px-1.5 text-sm",
        className,
      )}
    >
      {code ? (
        <>
          <span className="sr-only">NTA code </span>
          {code}
        </>
      ) : (
        <span className="text-fg-subtle">
          <span aria-hidden>—</span>
          <span className="sr-only">No NTA code</span>
        </span>
      )}
    </span>
  );
}

const STATUS_GLYPH: Record<CuetContentStatus, string> = { NOT_STARTED: "○", IN_PROGRESS: "◐", READY: "●" };

/** Honest availability (computed by the API from published, verified questions). */
export function StatusPill({ status, className }: { status: CuetContentStatus; className?: string }) {
  const s = CONTENT_STATUS[status];
  return (
    <span title={s.long} className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-xs", className)} style={{ color: s.color }}>
      <span aria-hidden className="font-mono leading-none">
        {STATUS_GLYPH[status]}
      </span>
      <span className={status === "NOT_STARTED" ? "text-fg-muted" : undefined}>{s.label}</span>
    </span>
  );
}

export function CategoryLabel({ category, className }: { category: CuetCategory; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span aria-hidden className="size-1.5 rounded-full" style={{ background: CATEGORY[category].accent }} />
      {CATEGORY[category].label}
    </span>
  );
}

/** External link to an official document. Opens in a new tab and says so. */
export function SourceLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn("underline decoration-line-strong underline-offset-4 hover:text-fg hover:decoration-fg", className)}>
      {children}
      <span aria-hidden> ↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** Shown wherever a syllabus is a provisional baseline. */
export function ProvisionalNote({ syllabus, className }: { syllabus: Pick<CuetSyllabusRef, "official_year" | "target_year">; className?: string }) {
  return (
    <p role="note" className={cn("flex gap-2.5 rounded-lg border border-review/40 bg-review/5 px-3.5 py-3 text-sm leading-relaxed text-fg-soft", className)}>
      <span aria-hidden className="font-mono text-review">!</span>
      <span>{provisionalNote(syllabus.official_year, syllabus.target_year)}</span>
    </p>
  );
}

type Fact = { value: string; label: string; sub?: string };

export function patternFacts(p: CuetTestPattern): Fact[] {
  const out: Fact[] = [
    {
      value: String(p.questions_per_test),
      label: "questions per test",
      sub: p.questions_to_attempt && p.questions_to_attempt < p.questions_per_test ? `attempt ${p.questions_to_attempt}` : "all compulsory",
    },
    { value: String(p.duration_min), label: "minutes per test" },
    { value: marking(p.marks_correct, p.marks_wrong), label: "marks per question", sub: p.marks_wrong > 0 ? "correct / wrong" : undefined },
  ];
  if (p.max_subjects) out.push({ value: String(p.max_subjects), label: "subjects at most", sub: "across all groups" });
  return out;
}

/**
 * The official test pattern as a spec sheet. Always attributed to NTA with the source link; an unverified pattern says
 * so instead of looking official.
 */
export function PatternSheet({ pattern, variant = "panel", headingLevel = 2, className }: { pattern: CuetTestPattern; variant?: "panel" | "hero"; headingLevel?: 2 | 3; className?: string }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const facts = patternFacts(pattern);
  return (
    <section aria-labelledby="cuet-pattern-h" className={cn("surface overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <H id="cuet-pattern-h" className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-fg-muted">
          Test pattern · {pattern.label}
        </H>
        {pattern.verified ? (
          <span className="inline-flex items-center gap-1 text-xs text-ok">
            <span aria-hidden>✓</span> NTA
          </span>
        ) : (
          <span className="text-xs text-review">Unconfirmed</span>
        )}
      </div>
      <dl className="grid grid-cols-2">
        {facts.map((f, i) => {
          const odd = facts.length % 2 === 1;
          const lastRowStart = odd ? facts.length - 1 : facts.length - 2;
          const wide = odd && i === facts.length - 1;
          return (
          <div key={f.label} className={cn("flex flex-col gap-1 border-line px-5 py-4", wide ? "col-span-2" : i % 2 === 0 && "border-r", i < lastRowStart && "border-b")}>
            <dt className="order-2 text-xs leading-snug text-fg-muted">
              {f.label}
              {f.sub && <span className="block text-fg-subtle">{f.sub}</span>}
            </dt>
            <dd className={cn("order-1 font-mono font-semibold tabular-nums tracking-tight", variant === "hero" ? "text-3xl sm:text-4xl" : "text-2xl", f.value.length > 8 && "text-xl sm:text-2xl")}>
              {f.value}
            </dd>
          </div>
          );
        })}
      </dl>
      <p className="border-t border-line px-5 py-3 text-xs leading-relaxed text-fg-muted">
        {pattern.verified ? "Source: National Testing Agency (NTA)" : "Not yet checked against NTA's bulletin"}
        {pattern.source_url && (
          <>
            {" · "}
            <SourceLink href={pattern.source_url}>{pattern.verified ? "official bulletin" : "NTA source"}</SourceLink>
          </>
        )}
      </p>
    </section>
  );
}
