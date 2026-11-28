import Link from "next/link";
import type { Question, QuestionCard } from "@/contracts";
import { DifficultyChip, TypeChip, VerificationBadge } from "@/components/ui/Badges";
import { DATA_SOURCE } from "@/lib/site";
import { RichText } from "./RichText";

/**
 * Practice link for a question without a public page. API mode identifies it by slug plus its exam/subject/chapter so
 * the launcher can find it in the practice list (AI-checked questions are not served by the public question endpoint).
 * Mock mode keeps the fixture id.
 */
function practiceHref(q: QuestionCard): string {
  if (DATA_SOURCE !== "api") return `/practice/new/?q=${encodeURIComponent(q.id)}`;
  const p = new URLSearchParams({ slug: q.slug, subject: q.subject, chapter: q.chapter });
  if (q.exams[0]) p.set("exam", q.exams[0]);
  return `/practice/new/?${p.toString()}`;
}

/** Server-rendered question previews — crawlable links into public question pages. */
export function QuestionList({ questions, chapterNames, track = "jee" }: { questions: (QuestionCard & { verification?: Question["verification"] })[]; chapterNames?: Map<string, string>; track?: string }) {
  return (
    <ol className="space-y-3 sm:space-y-4">
      {questions.map((q, i) => {
        const body = (
          <>
            <span className="w-7 shrink-0 pt-1 font-pixel text-[0.65rem] tabular-nums text-fg-subtle group-hover:text-fg-muted">{String(i + 1).padStart(2, "0")}</span>
            <div className="min-w-0 flex-1">
              {/* Generous leading + vertical padding so KaTeX inline math is not clipped by the clamp. */}
              <p className="line-clamp-4 break-words py-1 text-base leading-[1.75] text-fg-soft group-hover:text-fg sm:text-[1.0625rem]">
                <RichText value={q.stem} inline />
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-line pt-3 text-xs text-fg-muted">
                {chapterNames && <span className="mr-1 text-fg-muted">{chapterNames.get(q.chapter)}</span>}
                {/* Only previous-year questions carry a year. */}
                {q.year ? <span className="rounded-sm border border-line px-1.5 py-0.5 text-[11px] text-fg-muted">PYQ {q.year}</span> : null}
                <TypeChip type={q.type} />
                {q.difficulty && <DifficultyChip difficulty={q.difficulty} />}
                {q.verification && <VerificationBadge status={q.verification.status} />}
              </div>
            </div>
            <span aria-hidden className="hidden shrink-0 self-center text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none sm:block">
              →
            </span>
          </>
        );
        const cls =
          "group flex min-w-0 gap-3 rounded-lg border border-line bg-surface/30 p-4 transition-colors hover:border-line-strong hover:bg-surface focus-visible:border-line-strong focus-visible:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:gap-4 sm:p-5";
        return (
          <li key={q.id}>
            {q.publicPage ? (
              <Link href={`/${track}/questions/${q.slug}/`} className={cls}>
                {body}
              </Link>
            ) : (
              // Not eligible for a public page: previewed here, practised inside the app.
              <Link href={practiceHref(q)} className={cls}>
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
