import { ReportPreview } from "@/components/app/diagnostic/ReportPreview";
import { PLUS_PLAN_MAX_DAILY_MINUTES } from "@/lib/billing/compare";
import { cn } from "@/lib/cn";
import { AnalysisPreview, PapersPreview, PlanPreview } from "./PlusPreviews";

/** What a student actually gets with Plus, one picture each. Only features the API enforces today and this build shows. */
export function PlusShowcase({ papers, freePapers }: { papers: boolean; freePapers: number | null }) {
  const items = [
    {
      title: "Know what to do each day",
      body: `Take the diagnostic, then follow a 1-week, 2-week or 1-month plan built from your own results. You choose the time, up to ${PLUS_PLAN_MAX_DAILY_MINUTES} minutes a day.`,
      free: "The diagnostic itself is free.",
      art: <PlanPreview />,
    },
    {
      title: "See every chapter, not just three",
      body: "The full report rates each chapter from your diagnostic, so you know which ones to leave alone and which to fix first.",
      free: "Free shows subject scores and your top three focus chapters.",
      art: <ReportPreview />,
    },
    ...(papers
      ? [
          {
            title: "Sit as many papers as you want",
            body: "Real previous-year papers in the exam-style CBT, as a timed test, or untimed. Retry any of them.",
            free: freePapers !== null ? `Free includes ${freePapers} full papers a month.` : "Free has a monthly paper limit.",
            art: <PapersPreview />,
          },
          {
            title: "Find where the marks went",
            body: "After each paper: marks by chapter, time on right and wrong answers, your slowest questions, and the change since your last attempt.",
            free: "Free shows your score, subject totals and every solution.",
            art: <AnalysisPreview />,
          },
        ]
      : []),
  ];
  return (
    <section aria-labelledby="plus-shows-h" className="mt-16 sm:mt-20">
      <h2 id="plus-shows-h" className="font-display text-2xl font-semibold sm:text-3xl">
        What you get with Plus
      </h2>
      <ul className="mt-8 grid gap-x-10 gap-y-12 md:grid-cols-2">
        {items.map((x, i) => (
          <li key={x.title} className={cn("flex flex-col gap-5", i % 2 === 1 && "md:mt-10")}>
            {x.art}
            <div>
              <h3 className="text-lg font-semibold">{x.title}</h3>
              <p className="mt-1.5 leading-relaxed text-fg-soft">{x.body}</p>
              <p className="mt-1.5 text-sm text-fg-muted">{x.free}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
