import Link from "next/link";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { PredictedPaperCard } from "@/components/accelerated/PredictedPaperCard";
import { PREDICTED_DISCLAIMER } from "@/components/accelerated/Methodology";
import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { subjectFromApi } from "@/lib/api/adapters/ids";
import { cn } from "@/lib/cn";
import { getPatternIndex, getPredictedPapers } from "@/lib/data";
import { routes } from "@/lib/routes";
import { pageMetadata } from "@/lib/seo";
import { SUBJECT_STYLE } from "@/lib/subjects";

export const metadata = pageMetadata({
  title: "Accelerated Learning for JEE Main: predicted papers, most repeated questions, study plan",
  description:
    "Three tools for the last stretch of JEE Main preparation: original full-length practice papers, a chapter-wise notebook of question types that keep coming back, and a study plan built from your own results.",
  path: routes.accelerated,
});

/** The three parts, shown side by side with the same weight. */
const PARTS = [
  { href: "#papers-h", icon: "monitor", name: "Predicted papers", line: "Three full-length practice papers. Paper 01 is free.", plus: false },
  { href: "#repeat-h", icon: "rotate", name: "Most Repeated Question Notebook", line: "The question types that keep coming back, chapter by chapter.", plus: true },
  { href: "#plan-h", icon: "list", name: "Study plan", line: "Daily tasks built from your own results.", plus: true },
] as const;

const PLANS = [
  { days: "1 week", use: "The final push", body: "Your weakest chapters and a checkpoint on day 7." },
  { days: "2 weeks", use: "A focused revision", body: "Weak chapters come back several times, with two checkpoints." },
  { days: "1 month", use: "The wider syllabus", body: "Room for far more chapters, with a checkpoint every week." },
] as const;

export default async function AcceleratedLearningPage() {
  const [papers, index] = await Promise.all([getPredictedPapers().catch(() => []), getPatternIndex().catch(() => null)]);
  const patterns = index?.chapters.reduce((n, c) => n + c.pattern_count, 0) ?? 0;
  // The chapter with the most past questions in each subject: a way straight into the notebook.
  const starters = [...new Set(index?.chapters.map((c) => c.subject.segment))].map((seg) =>
    index!.chapters.filter((c) => c.subject.segment === seg).reduce((a, b) => (b.question_count > a.question_count ? b : a)),
  );
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Accelerated Learning", path: routes.accelerated },
        ]}
        eyebrow="JEE Main"
        title="Accelerated Learning"
        lede="Know what comes up, practise it at full length, and follow a plan built from your own results."
      />
      <div className="mx-auto max-w-6xl space-y-16 px-4 py-10 sm:px-6 sm:py-14">
        <div>
          <p className="text-sm text-fg-muted">Preparing for NEET? The study plan works for NEET. The papers and the notebook are JEE Main only for now.</p>
          <ul className="mt-4 grid gap-4 md:grid-cols-3">
            {PARTS.map((p) => (
              <li key={p.name}>
                <a href={p.href} className={cn("surface-flat flex h-full flex-col p-5 transition-colors hover:border-line-strong", p.plus && "plus-tint")}>
                  <span className="flex items-center justify-between gap-2">
                    <Icon name={p.icon} className="size-5 text-fg-muted" />
                    {p.plus && <PlusBadge />}
                  </span>
                  <span className="mt-3 font-semibold">{p.name}</span>
                  <span className="mt-1 text-sm text-fg-muted">{p.line}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <section aria-labelledby="papers-h">
          <h2 id="papers-h" className="scroll-mt-20 text-2xl font-semibold sm:text-3xl">
            Predicted practice papers
          </h2>
          <p className="mt-2 max-w-2xl text-fg-muted">
            75 original questions each, in the JEE Main 2027 pattern, with chapters weighted by recent papers. Paper 01 is free.
          </p>
          {papers.length ? (
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {papers.map((p) => (
                <PredictedPaperCard key={p.slug} paper={p} />
              ))}
            </ul>
          ) : (
            <p className="mt-6 rounded-xl border border-dashed border-line-strong p-5 text-sm text-fg-muted">The papers are being prepared and will appear here.</p>
          )}
          <p className="mt-4 text-sm text-fg-muted">
            {PREDICTED_DISCLAIMER}{" "}
            <Link href={routes.predictedPapers} className="text-fg underline underline-offset-4">
              How they are made
            </Link>
          </p>
        </section>

        <section aria-labelledby="repeat-h">
          <h2 id="repeat-h" className="scroll-mt-20 text-2xl font-semibold sm:text-3xl">
            Most Repeated Question Notebook
          </h2>
          <p className="mt-2 max-w-2xl text-fg-muted">
            The question types that recur in each chapter: how often, in which years, how to approach them and where marks slip away.
          </p>
          {index && starters.length > 0 ? (
            <>
              <ul className="mt-6 divide-y divide-line rounded-xl border border-line">
                {starters.map((c) => {
                  const id = subjectFromApi(c.subject.segment, c.subject.name)?.subject;
                  return (
                    <li key={c.chapter.slug} className="relative flex items-center gap-4 px-4 py-4 hover:bg-surface-2 sm:px-5">
                      <div className="min-w-0 flex-1">
                        <p className={cn("text-xs", id && SUBJECT_STYLE[id].text)}>{c.subject.name}</p>
                        <Link href={routes.mostRepeatedChapter(`${c.subject.segment}-${c.chapter.segment}`)} className="font-medium after:absolute after:inset-0">
                          {c.chapter.name}
                        </Link>
                        <p className="mt-0.5 text-sm text-fg-muted">Most asked: {c.top_pattern}</p>
                      </div>
                      <Icon name="chevronRight" className="size-4 shrink-0 text-fg-muted" />
                    </li>
                  );
                })}
              </ul>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                <ButtonLink href={routes.mostRepeated} variant="secondary">
                  All {index.chapters.length} chapters
                </ButtonLink>
                <p className="text-sm text-fg-muted">
                  {patterns} patterns from {index.coverage.papers} past papers. See what each chapter repeats for free; <PlusBadge className="align-middle" /> opens the questions and methods.
                </p>
              </div>
            </>
          ) : (
            <p className="mt-6 rounded-xl border border-dashed border-line-strong p-5 text-sm text-fg-muted">The notebook is being prepared and will appear here.</p>
          )}
        </section>

        <section aria-labelledby="plan-h">
          <h2 id="plan-h" className="scroll-mt-20 flex flex-wrap items-center gap-3 text-2xl font-semibold sm:text-3xl">
            Study plan <PlusBadge />
          </h2>
          <p className="mt-2 max-w-2xl text-fg-muted">
            Take the free diagnostic, then get daily tasks that start with your weakest chapters and adjust after every session. Already have a plan? It opens where you left off.
          </p>
          <dl className="surface-flat plus-tint mt-6 grid gap-x-8 gap-y-5 p-5 sm:grid-cols-3">
            {PLANS.map((p) => (
              <div key={p.days}>
                <dt className="font-medium">
                  {p.days} <span className="font-normal text-fg-muted">· {p.use}</span>
                </dt>
                <dd className="mt-1 text-sm text-fg-muted">{p.body}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <ButtonLink href={routes.studyPlan} variant="plus">
              Open my study plan <Icon name="arrowRight" className="size-4" />
            </ButtonLink>
            <Link href="/study-plans/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
              How plans work
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
