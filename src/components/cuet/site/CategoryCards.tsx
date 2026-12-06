import Link from "next/link";
import type { CuetCategory, CuetSubjectSummary } from "@projectx/contracts";
import { CATEGORY, CATEGORY_ORDER } from "../meta";
import { plural } from "./ui";

/** "101–113": lowest and highest NTA code in a group (or the single code). Null when the group has no codes. */
export function codeRange(subjects: Pick<CuetSubjectSummary, "official_code">[]): string | null {
  const codes = subjects
    .map((s) => s.official_code)
    .filter((c): c is string => Boolean(c))
    .sort((a, b) => Number(a) - Number(b));
  if (!codes.length) return null;
  return codes.length === 1 ? codes[0]! : `${codes[0]}–${codes[codes.length - 1]}`;
}

/** The three CUET groups with their real subject counts and code ranges; each card jumps to its part of the picker. */
export function CategoryCards({ subjects, hrefFor }: { subjects: Pick<CuetSubjectSummary, "category" | "official_code">[]; hrefFor: (c: CuetCategory) => string }) {
  const groups = CATEGORY_ORDER.map((c) => ({ c, list: subjects.filter((s) => s.category === c) })).filter((g) => g.list.length > 0);
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {groups.map(({ c, list }) => {
        const meta = CATEGORY[c];
        const range = codeRange(list);
        return (
          <li key={c}>
            <Link
              href={hrefFor(c)}
              style={{ "--cuet-accent": meta.accent } as React.CSSProperties}
              className="surface group relative flex h-full flex-col overflow-hidden p-5 outline-none transition-colors hover:border-line-strong focus-visible:ring-2 focus-visible:ring-fg motion-reduce:transition-none"
            >
              <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-[var(--cuet-accent)]" />
              <span className="flex items-start justify-between gap-3">
                <span className="text-lg font-semibold text-[var(--cuet-accent)]">{meta.plural}</span>
                {range && (
                  <span className="font-mono text-sm tabular-nums text-fg-muted">
                    <span className="sr-only">NTA codes </span>
                    {range}
                  </span>
                )}
              </span>
              <span className="mt-1 font-mono text-3xl font-semibold tabular-nums">
                {list.length}
                <span className="ml-2 font-sans text-sm font-normal text-fg-muted">{list.length === 1 ? "paper" : "papers"}</span>
              </span>
              <span className="mt-3 text-sm leading-relaxed text-fg-muted">{meta.blurb}</span>
              <span className="mt-auto pt-4 text-sm text-fg-soft group-hover:text-fg">
                See {plural(list.length, "subject")} <span aria-hidden>→</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
