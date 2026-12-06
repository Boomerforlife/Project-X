"use client";

import Link from "next/link";
import { useDeferredValue, useId, useState } from "react";
import type { CuetCategory, CuetSubjectSummary } from "@projectx/contracts";
import { inputClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { CATEGORY, CATEGORY_ORDER, CUET_ROUTES } from "../meta";
import { CodeChip, StatusPill, plural } from "./ui";

export type PickerSubject = Pick<CuetSubjectSummary, "segment" | "name" | "official_code" | "category" | "unit_count" | "topic_count" | "published_questions" | "content_status">;

type Filter = "ALL" | CuetCategory;

function matches(s: PickerSubject, q: string): boolean {
  if (!q) return true;
  const code = s.official_code ?? "";
  return s.name.toLowerCase().includes(q) || code.startsWith(q) || s.segment.includes(q.replace(/\s+/g, "-"));
}

/**
 * Searchable, filterable list of every CUET UG subject. The server renders the full list (every subject page is
 * linked in the HTML); search and the category filter only narrow it in the browser.
 */
export function SubjectPicker({ subjects }: { subjects: PickerSubject[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const q = useDeferredValue(query.trim().toLowerCase());
  const searchId = useId();
  const statusId = useId();

  const counts = Object.fromEntries(CATEGORY_ORDER.map((c) => [c, subjects.filter((s) => s.category === c).length])) as Record<CuetCategory, number>;
  const shown = subjects.filter((s) => (filter === "ALL" || s.category === filter) && matches(s, q));
  const groups = CATEGORY_ORDER.map((c) => ({ c, list: shown.filter((s) => s.category === c) })).filter((g) => g.list.length > 0);
  const filters: { id: Filter; label: string; n: number }[] = [
    { id: "ALL", label: "All", n: subjects.length },
    ...CATEGORY_ORDER.filter((c) => counts[c] > 0).map((c) => ({ id: c, label: CATEGORY[c].plural, n: counts[c] })),
  ];

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative md:w-80">
          <label htmlFor={searchId} className="sr-only">
            Search subjects by name or NTA code
          </label>
          <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="m13 13 4 4" strokeLinecap="round" />
          </svg>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or code, e.g. Economics or 309"
            aria-describedby={statusId}
            autoComplete="off"
            spellCheck={false}
            className={inputClass("pl-9")}
          />
        </div>
        <div role="group" aria-label="Filter by group" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 md:pb-0">
          {filters.map((f) => {
            const on = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(f.id)}
                style={f.id !== "ALL" ? ({ "--cuet-accent": CATEGORY[f.id].accent } as React.CSSProperties) : undefined}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center gap-2 rounded-md border px-3 text-sm transition-colors md:h-9",
                  on ? "border-fg bg-fg text-bg" : "border-line text-fg-soft hover:border-line-strong hover:text-fg",
                )}
              >
                {f.id !== "ALL" && <span aria-hidden className={cn("size-1.5 rounded-full", on ? "bg-bg" : "bg-[var(--cuet-accent)]")} />}
                {f.label}
                <span className={cn("font-mono text-xs tabular-nums", on ? "text-bg/70" : "text-fg-subtle")}>{f.n}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p id={statusId} aria-live="polite" className="mt-3 text-xs text-fg-muted">
        {shown.length === subjects.length ? `${plural(subjects.length, "subject")}` : `Showing ${shown.length} of ${subjects.length} subjects`}
      </p>

      {groups.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-line-strong px-6 py-10 text-center">
          <p className="text-sm text-fg-soft">No CUET UG subject matches “{query.trim()}”.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("ALL");
            }}
            className="mt-3 inline-flex min-h-11 items-center text-sm text-fg-muted underline underline-offset-4 hover:text-fg"
          >
            Clear search and filter
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-10">
          {groups.map(({ c, list }) => (
            <section key={c} id={`pick-${c.toLowerCase()}`} aria-labelledby={`pick-${c}-h`} className="scroll-mt-20">
              <h3 id={`pick-${c}-h`} className="flex items-baseline gap-2 border-b border-line pb-2 text-base font-semibold">
                <span aria-hidden className="size-2 self-center rounded-full" style={{ background: CATEGORY[c].accent }} />
                {CATEGORY[c].plural}
                <span className="font-mono text-xs font-normal tabular-nums text-fg-subtle">{list.length}</span>
              </h3>
              <ul className="grid gap-x-8 sm:grid-cols-2">
                {list.map((s) => (
                  <li key={s.segment} className="border-b border-line">
                    <Link
                      href={CUET_ROUTES.subject(s.segment)}
                      style={{ "--cuet-accent": CATEGORY[s.category].accent } as React.CSSProperties}
                      className="group relative flex min-h-16 items-center gap-3 rounded-sm px-2 py-3 outline-none transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-fg motion-reduce:transition-none"
                    >
                      <CodeChip code={s.official_code} category={s.category} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium leading-snug text-fg-soft group-hover:text-fg">{s.name}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-fg-subtle">
                          <StatusPill status={s.content_status} />
                          {s.unit_count > 0 && <span className="tabular-nums">{plural(s.unit_count, "unit")}</span>}
                          {s.published_questions > 0 && <span className="tabular-nums">{plural(s.published_questions, "question")}</span>}
                        </span>
                      </span>
                      <span aria-hidden className="text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg motion-reduce:transition-none">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
