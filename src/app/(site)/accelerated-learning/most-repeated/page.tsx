import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { subjectFromApi } from "@/lib/api/adapters/ids";
import { cn } from "@/lib/cn";
import { getPatternIndex } from "@/lib/data";
import { routes } from "@/lib/routes";
import { pageMetadata, safeMetadata } from "@/lib/seo";
import { SUBJECT_STYLE } from "@/lib/subjects";

export async function generateMetadata() {
  return safeMetadata(async () =>
    pageMetadata({
      title: "Most repeated JEE Main questions, chapter by chapter",
      description: "The question types that keep coming back in JEE Main, counted from past papers with official answer keys: how often, in which years, how to approach them and the usual traps.",
      path: routes.mostRepeated,
      noindex: !(await getPatternIndex())?.chapters.length,
    }),
  );
}

/** "2019–2021, 2024–2026": runs of years, so a missing year is visible instead of hidden in a range. */
export function yearRuns(years: number[]): string {
  const runs: [number, number][] = [];
  for (const y of years) {
    const last = runs.at(-1);
    if (last && y === last[1] + 1) last[1] = y;
    else runs.push([y, y]);
  }
  return runs.map(([a, b]) => (a === b ? String(a) : `${a}–${b}`)).join(", ");
}

export default async function MostRepeatedPage() {
  const index = await getPatternIndex().catch(() => null);
  const subjects = new Map<string, NonNullable<typeof index>["chapters"]>();
  for (const c of index?.chapters ?? []) subjects.set(c.subject.segment, [...(subjects.get(c.subject.segment) ?? []), c]);
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Accelerated Learning", path: routes.accelerated },
          { name: "Most repeated questions", path: routes.mostRepeated },
        ]}
        eyebrow="JEE Main"
        title="Most Repeated Question Notebook"
        lede="Past papers ask the same kinds of question again and again. Open a chapter to see which kinds, how often, and how to solve them."
      >
        {index && index.chapters.length > 0 && (
          <p className="mt-4 max-w-2xl text-sm text-fg-muted">
            Counted from {index.coverage.questions.toLocaleString("en-IN")} questions in {index.coverage.papers} papers ({yearRuns(index.coverage.years)}), all with official
            answer keys. Papers we don&rsquo;t have are not counted. We grouped the questions with AI help, so a few may sit better in another group. A pattern that came up
            often is worth knowing; it is no promise it will come up again.
          </p>
        )}
      </PageHeader>
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6">
        {index && index.chapters.length > 0 ? (
          [...subjects].map(([seg, chapters]) => {
            const id = subjectFromApi(seg, chapters[0]!.subject.name)?.subject;
            return (
              <section key={seg} aria-labelledby={`s-${seg}`}>
                <h2 id={`s-${seg}`} className={cn("text-2xl font-semibold", id && SUBJECT_STYLE[id].text)}>
                  {chapters[0]!.subject.name}
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {chapters.map((c) => (
                    <li key={c.chapter.slug} className="surface-flat relative flex flex-col p-4 transition-colors hover:border-line-strong">
                      <h3 className="font-medium leading-snug">
                        <Link href={routes.mostRepeatedChapter(`${seg}-${c.chapter.segment}`)} className="after:absolute after:inset-0">
                          {c.chapter.name}
                        </Link>
                      </h3>
                      <p className="mt-1.5 text-sm text-fg-muted">Most asked: {c.top_pattern}</p>
                      <p className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs tabular-nums text-fg-muted">
                        <span>
                          {c.pattern_count} patterns · {c.question_count} questions
                        </span>
                        <span className={cn(c.free_count === c.pattern_count && "text-ok")}>{c.free_count === c.pattern_count ? "All free" : `${c.free_count} free`}</span>
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        ) : (
          <EmptyState title="The notebook isn't here yet" body="It is being prepared. Chapter weightage already shows which chapters come up most.">
            <ButtonLink href="/jee/chapter-weightage/" variant="secondary" size="sm">
              Chapter weightage <Icon name="arrowRight" className="size-4" />
            </ButtonLink>
          </EmptyState>
        )}
      </div>
    </>
  );
}
