import type { CuetUnit } from "@projectx/contracts";
import { plural } from "./ui";

/**
 * The syllabus of one subject: every unit as a native disclosure (keyboard and screen-reader friendly, works without
 * JavaScript, and the topics stay in the HTML for crawlers). Per-unit question counts appear only once there are some.
 */
export function UnitList({ units, accent }: { units: CuetUnit[]; accent: string }) {
  return (
    <ol className="border-t border-line" style={{ "--cuet-accent": accent } as React.CSSProperties}>
      {units.map((u, i) => {
        const n = u.unit_number ?? i + 1;
        return (
          <li key={u.segment} id={`unit-${u.segment}`} className="scroll-mt-20 border-b border-line">
            <details className="group" open={units.length <= 3 || undefined}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 rounded-sm px-2 py-3 outline-none transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-fg motion-reduce:transition-none [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="w-8 shrink-0 font-mono text-sm tabular-nums text-fg-subtle group-open:text-[var(--cuet-accent)]">
                  {String(n).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold leading-snug text-fg-soft group-open:text-fg">
                    <span className="sr-only">Unit {n}: </span>
                    {u.name}
                  </h3>
                  <span className="mt-0.5 block text-xs tabular-nums text-fg-muted">
                    {u.topics.length > 0 ? plural(u.topics.length, "topic") : "Topics not listed separately"}
                    {u.published_questions > 0 && ` · ${plural(u.published_questions, "practice question")}`}
                  </span>
                </span>
                {u.topics.length > 0 && (
                  <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 text-fg-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                )}
              </summary>
              {u.topics.length > 0 && (
                <ul className="grid gap-x-8 gap-y-1.5 pb-5 pl-14 pr-2 pt-1 text-sm leading-relaxed text-fg-muted sm:grid-cols-2">
                  {u.topics.map((t) => (
                    <li key={t.segment} className="flex gap-2">
                      <span aria-hidden className="mt-[0.6em] size-1 shrink-0 rounded-full bg-fg-subtle" />
                      <span>
                        {t.name}
                        {t.published_questions > 0 && <span className="ml-1.5 text-xs tabular-nums text-fg-subtle">({t.published_questions})</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          </li>
        );
      })}
    </ol>
  );
}
