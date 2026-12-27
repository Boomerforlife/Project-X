import Link from "next/link";
import { routes } from "@/lib/routes";

/**
 * How the predicted papers are made, in the student's words. Facts from docs/accelerated-learning (research, blueprint and
 * content checks): change them only together. Nothing here may promise a question, a topic or a score.
 */
export const PREDICTED_DISCLAIMER =
  "Original practice paper by TabbyPrep. It is not an official NTA paper, not a leaked paper, and no one can know what the real exam will ask.";

const SOURCES = [
  { label: "NTA: JEE Main information bulletin and syllabus", href: "https://jeemain.nta.nic.in/" },
] as const;

export function Methodology({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const H = `h${headingLevel}` as const;
  return (
    <section aria-labelledby="method-h" className="surface-flat p-5 sm:p-7">
      <H id="method-h" className="text-xl font-semibold">
        How these papers are made
      </H>
      <dl className="mt-4 grid gap-x-10 gap-y-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium">Evidence</dt>
          <dd className="mt-1 text-fg-muted">
            We counted the chapter of about 8,000 questions from every JEE Main session between June 2022 and April 2026. The 2025 and 2026 sessions count most, 2024
            half as much, and 2022 and 2023 least, because the syllabus changed after them.
          </dd>
        </div>
        <div>
          <dt className="font-medium">Pattern</dt>
          <dd className="mt-1 text-fg-muted">
            75 questions in 180 minutes for 300 marks, as in the JEE Main 2027 bulletin: 20 multiple-choice and 5 numerical questions a subject, +4 for a right
            answer and −1 for a wrong one in both. Every question is on the 2027 syllabus.
          </dd>
        </div>
        <div>
          <dt className="font-medium">Questions</dt>
          <dd className="mt-1 text-fg-muted">
            Written for these papers with AI assistance. They are not past questions. None of them needs a figure, which real papers do have.
          </dd>
        </div>
        <div>
          <dt className="font-medium">Checking</dt>
          <dd className="mt-1 text-fg-muted">
            Every question was solved again from scratch without sight of the answer, and only questions where both answers agree are used. These are automated
            checks, not a teacher&rsquo;s review. If something looks wrong, use Report on the question.
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium">What &ldquo;predicted&rdquo; means</dt>
          <dd className="mt-1 text-fg-muted">
            The mix of chapters follows recent papers. It does not mean these questions or topics will appear. Past patterns are no guarantee of a future paper, and
            these papers don&rsquo;t estimate your marks or rank in the real exam.
          </dd>
        </div>
      </dl>
      <p className="mt-5 text-sm text-fg-muted">
        Sources:{" "}
        {SOURCES.map((s) => (
          <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="text-fg underline underline-offset-4">
            {s.label}
          </a>
        ))}
        {", MathonGo’s chapter-wise question lists for each session, and the "}
        <Link href={routes.pyq("jee")} className="text-fg underline underline-offset-4">
          past papers on this site
        </Link>
        .
      </p>
    </section>
  );
}
