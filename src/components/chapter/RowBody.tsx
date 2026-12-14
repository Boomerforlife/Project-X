import { RichText } from "@/components/content/RichText";
import { DifficultyChip, TypeChip } from "@/components/ui/Badges";
import type { QuestionCard } from "@/contracts";

/** The little of a question card a list row shows. */
export type RowCard = Pick<QuestionCard, "stem" | "year" | "type" | "difficulty">;

/**
 * A question row's content (maths included). The chapter page renders the first rows on the server; the list renders any
 * further row in the browser, loading this file (and KaTeX) only when a student scrolls or filters that far.
 */
export function RowBody({ q }: { q: RowCard }) {
  return (
    <>
      {/* The question leads; generous leading and padding keep inline maths from being clipped by the clamp. */}
      <p className="line-clamp-4 break-words py-1 text-base leading-[1.75] text-fg-soft group-hover:text-fg sm:text-[1.0625rem]">
        <RichText value={q.stem} inline />
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-line pt-3 text-xs text-fg-muted">
        {/* Only previous-year questions carry a year. */}
        {q.year ? <span className="rounded-sm border border-line px-1.5 py-0.5 text-[11px] text-fg-muted">PYQ {q.year}</span> : null}
        <TypeChip type={q.type} />
        {q.difficulty && <DifficultyChip difficulty={q.difficulty} />}
      </div>
    </>
  );
}
