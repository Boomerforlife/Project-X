import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { OpenPlanButton } from "@/components/site/OpenPlanButton";
import { TabbyMascot } from "@/components/mascot/TabbyMascot";
import { buttonClass } from "@/components/ui/Button";
import { COPY } from "@/lib/copy";
import { routes } from "@/lib/routes";
import { pageMetadata } from "@/lib/seo";

// Indexed: the page explains how the feature actually works (no thin page). The plan itself is private and lives at /plan/.
export const metadata = pageMetadata({
  title: "JEE, NEET and CUET UG study plans built from your own results: 1 week, 2 weeks or 1 month",
  description:
    "A timed diagnostic across your syllabus (JEE Main, NEET or your CUET UG subjects), then a 1-week, 2-week or 1-month day-by-day plan built only from your own answers, from official PYQs and, for JEE Main, original TabbyPrep problems. Part of Tabby Plus.",
  path: "/study-plans/",
});

const STEPS = [
  {
    n: "1",
    title: "A diagnostic across the whole syllabus",
    body: "One timed test with a question from every chapter of your exam (JEE Main or NEET), or from every unit of the CUET UG subjects you take, so the report covers the whole syllabus, not a sample. It mixes Easy, Medium and Hard (we aim for about 30% Easy, 50% Medium and 20% Hard). No hints. For JEE and NEET the clock only runs while the test is open, so you can take it over several sittings; the CUET UG diagnostic runs in the CUET exam screen and is taken in one sitting. The diagnostic is free.",
  },
  {
    n: "2",
    title: "A report you can check",
    body: "Each chapter is marked Needs work, Getting there or Strong, with the answers behind the judgement. A missed easy question counts for more than a missed hard one. There is no predicted rank or score.",
  },
  {
    n: "3",
    title: "A plan built from your results",
    body: "Choose 1 week, 2 weeks or 1 month, and 30 to 120 minutes a day. The plan starts with your weakest chapters, using only your diagnostic and your own practice answers. Each day lists practice sessions, specific problems, mistakes to redo and timed drills, sized to your time. Weak chapters come back on later days.",
  },
  {
    n: "4",
    title: "It adjusts as you go",
    body: "Every session you finish updates the rest of the plan. A checkpoint test at the end of every week re-weights what comes next, and you can take a new diagnostic whenever you want a fresh picture.",
  },
] as const;

/** Why the plan is worth paying for. Each claim is true of the product as built; keep it that way. */
const WHY = [
  {
    title: "Built from your results, nobody else's",
    body: "No generic timetable. The plan is worked out from your diagnostic and every answer you give after it, so the plan follows you, not an average student.",
  },
  {
    title: "1 week, 2 weeks or 1 month",
    body: "Pick the length that fits your exam date. Short plans concentrate on your weakest chapters; the 1-month plan has room for far more of the syllabus.",
  },
  {
    title: "Problems you won't find elsewhere",
    body: "For JEE Main, your plan mixes official previous-year questions with original practice problems made in-house for TabbyPrep and published only here. For NEET and CUET UG, it draws on official previous-year questions with NTA's final answer keys.",
  },
] as const;

const DAY_ITEMS = [
  ["Practise a chapter", "Questions in Learning mode, with the solution after each answer."],
  ["Solve problems", "Specific problems picked from the problem library for a chapter."],
  ["Redo your mistakes", "Questions you got wrong earlier, from your mistake notebook."],
  ["Timed drill", "A short timed set on a chapter where you were right but slow."],
  ["Checkpoint test", "A timed mixed set that re-weights the rest of the plan."],
] as const;

export default function StudyPlansPage() {
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: COPY.accelerated, path: routes.accelerated },
          { name: COPY.studyPlan, path: routes.studyPlansInfo },
        ]}
        eyebrow={COPY.accelerated}
        title="Study plans for JEE, NEET and CUET UG"
        lede="A day-by-day plan built only from your own results: 1 week, 2 weeks or 1 month, starting with your weakest chapters (or units, for CUET UG)."
      />
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <ul className="grid gap-4 md:grid-cols-3">
          {WHY.map((w) => (
            <li key={w.title} className="surface edge-sheen p-6 [--sheen:var(--plus)]">
              <h2 className="text-lg font-semibold">{w.title}</h2>
              <p className="mt-2 text-fg-muted">{w.body}</p>
            </li>
          ))}
        </ul>

        <h2 className="mt-14 text-2xl font-semibold">How it works</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-2">
          {STEPS.map((s) => (
            <li key={s.n} className="surface-flat p-6">
              <span className="font-pixel text-xs text-fg-muted">STEP {s.n}</span>
              <h3 className="mt-2 text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-fg-muted">{s.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-14 grid gap-10 md:grid-cols-2 md:gap-12">
          <section aria-labelledby="day-h">
            <h2 id="day-h" className="text-2xl font-semibold">What a day in the plan looks like</h2>
            <p className="mt-3 text-fg-muted">A day is a short list of tasks. Each one opens the normal practice screen, so you work the way you already do.</p>
            <ul className="mt-5 divide-y divide-line rounded-lg border border-line">
              {DAY_ITEMS.map(([t, d]) => (
                <li key={t} className="px-5 py-4">
                  <p className="font-medium">{t}</p>
                  <p className="mt-1 text-sm text-fg-muted">{d}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="free-h">
            <h2 id="free-h" className="text-2xl font-semibold">What is free and what is Tabby Plus</h2>
            <dl className="mt-5 space-y-5 text-fg-muted">
              <div>
                <dt className="font-medium text-fg">Free account</dt>
                <dd className="mt-1">
                  The whole-syllabus diagnostic and its summary: your score in each subject and the chapters to work on first. Practice itself is always free.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-fg">Tabby Plus</dt>
                <dd className="mt-1">
                  Your study plan (1 week, 2 weeks or 1 month, up to 120 minutes a day), the full chapter-by-chapter report, and every problem in the library.{" "}
                  <Link href="/pricing/" className="text-fg underline underline-offset-2">
                    See what each plan includes
                  </Link>
                  .
                </dd>
              </div>
              <div>
                <dt className="font-medium text-fg">What it does not do</dt>
                <dd className="mt-1">
                  It does not predict your rank or percentile, and it only uses what you have answered on {COPY.pyqs} and practice questions here. The more you
                  answer, the sharper it gets.
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="mt-14 flex flex-wrap items-center gap-6 border-t border-line pt-10">
          <TabbyMascot state="curious" className="h-14 text-fg-subtle" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Ready? The diagnostic asks one question from every chapter, and you can pause it and come back.</p>
            <p className="text-sm text-fg-muted">The diagnostic is free with an account. The plan is part of Tabby Plus.</p>
          </div>
          <OpenPlanButton />
          <Link href="/plan/?exam=cuet" className={buttonClass({ variant: "secondary", size: "md" })}>
            CUET UG plan
          </Link>
        </div>

        <nav aria-label="Related" className="mt-10 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <Link href={routes.practice("jee")} className={buttonClass({ variant: "ghost", size: "md" })}>
            Practice by chapter
          </Link>
          <Link href={routes.pyq("jee")} className={buttonClass({ variant: "ghost", size: "md" })}>
            {COPY.pyqs}
          </Link>
          <Link href="/jee/chapter-weightage/" className={buttonClass({ variant: "ghost", size: "md" })}>
            Chapter-wise weightage
          </Link>
        </nav>
      </div>
    </>
  );
}
