import Link from "next/link";
import { fmt } from "@/lib/brand-facts";
import { yearSpan } from "@/lib/chapter-stats";
import { SITE } from "@/lib/site";

/**
 * What a student landing on /jee/ needs to decide: who the site is for, what is in it, how answers are checked, and what
 * is free. Plain statements that must stay true today; counts come from the API. It sits below the chapter lists so
 * returning students are not slowed down.
 */
export function JeeOverview({ questions, papers, years, free }: { questions: number; papers: number; years: number[]; free: number | null }) {
  const span = yearSpan(years);
  const features: [string, string][] = [
    ["Real previous-year questions", `${fmt(questions)} JEE Main questions, most of them previous-year questions from official papers.`],
    ["Chapter-wise practice", "Physics, Chemistry and Mathematics by chapter, filtered by year, type and difficulty."],
    ...(papers > 0
      ? ([["Full mock tests", `${papers} complete previous-year papers${span ? ` (${span})` : ""}, timed in an exam-style CBT, or untimed.`]] as [string, string][])
      : []),
    ["Answers you can check", "PYQ answers are matched to the National Testing Agency’s final answer key, and each question shows how its answer was checked."],
    ["Learning from mistakes", "Bookmarks, a review list and progress by subject. Plus adds a mistake notebook."],
    ["A clear price", `Practising questions is free with no daily limit${papers > 0 ? "; full papers have a monthly limit on the free plan" : ""}.`],
  ];
  const missing = years.length
    ? Array.from({ length: Math.max(...years) - Math.min(...years) + 1 }, (_, i) => Math.min(...years) + i).filter((y) => !years.includes(y))
    : [];
  const missingList = missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}` : `${missing[0]}`;
  return (
    <section aria-labelledby="overview-h" className="border-t border-line">
      <div className="mx-auto max-w-6xl space-y-12 px-4 py-14 leading-relaxed sm:px-6 [&_a]:underline [&_a]:underline-offset-2">
        <div className="max-w-3xl space-y-3 text-fg-muted">
          <h2 id="overview-h" className="text-2xl font-semibold text-fg">
            A JEE Main practice website built for self-study
          </h2>
          <p>
            {SITE.name} is an online practice platform for students preparing for JEE Main, whether in Class 11, Class 12 or a repeat year, studying on their own or
            alongside school or coaching. It is for solving questions and learning from mistakes. It does not teach lessons by video, so use it with your textbooks,
            notes or classes. If you are choosing a website for JEE self-study, pick one you will keep using, and check it against the points below.
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-semibold">What to look for in the best online JEE preparation platform</h2>
          <p className="mt-3 max-w-3xl text-fg-muted">
            If you are comparing the best JEE Main practice websites, or looking for a free JEE PYQ platform, judge each one on what you can check yourself. Here is
            what {SITE.name} has on each point.
          </p>
          <dl className="mt-6 grid gap-x-10 gap-y-5 sm:grid-cols-2">
            {features.map(([name, what]) => (
              <div key={name} className="border-l-2 border-line-strong pl-4">
                <dt className="font-medium">{name}</dt>
                <dd className="mt-1 text-sm text-fg-muted">{what}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 max-w-3xl text-fg-muted">
            What it does not have: video lessons, live classes, JEE Advanced questions{missing.length > 0 ? `, and the ${missingList} papers` : ""}.
          </p>
        </div>

        <div className="grid gap-12 md:grid-cols-2">
          <div className="space-y-3 text-fg-muted">
            <h2 className="text-2xl font-semibold text-fg">How answers are checked</h2>
            <p>
              Most questions are previous-year questions from official JEE Main papers, with answers matched to the National Testing Agency&rsquo;s final answer key.
              A smaller set are practice questions written for the site and labelled that way. Every question shows how its answer was checked and has a report
              button. Written step-by-step solutions exist for many questions, not all.
            </p>
            <p>{SITE.name} is independent and is not affiliated with NTA.</p>
          </div>
          <div className="space-y-3 text-fg-muted">
            <h2 className="text-2xl font-semibold text-fg">What is free</h2>
            <p>
              Practising questions and checking answers is free, with no daily limit, and you can try one without an account. A free account keeps your bookmarks
              and progress{papers > 0 ? (free ? ` and includes ${free} full papers a month` : " and includes a monthly number of full papers") : ""}. Free
              accounts may see ads, never inside questions or tests.
            </p>
            <p>
              Plus is a one-time pass with no auto-renewal. It adds study plans, the mistake notebook, the full diagnostic report, unlimited full papers and deeper paper analysis, and
              removes ads. <Link href="/pricing/">Compare Free and Plus</Link>.
            </p>
          </div>
        </div>

        <div className="max-w-3xl space-y-3 text-fg-muted">
          <h2 className="text-2xl font-semibold text-fg">How to start</h2>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Pick a chapter above and answer its first question. No sign-up needed.</li>
            <li>Create a free account when you want your progress saved.</li>
            {papers > 0 && (
              <li>
                Once you have covered a fair part of the syllabus, <Link href="/jee/mock-tests/">sit a previous-year paper as a mock test</Link>.
              </li>
            )}
            <li>
              Read <Link href="/resources/how-to-prepare-for-jee-main-online/">how to prepare for JEE Main online</Link> for a weekly routine.
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}
