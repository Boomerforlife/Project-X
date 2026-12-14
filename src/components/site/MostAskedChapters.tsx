import Link from "next/link";
import type { SubjectId } from "@/contracts";
import { pct, yearSpan } from "@/lib/chapter-stats";
import type { Track } from "@/lib/exams";
import { routes } from "@/lib/routes";
import { countIn, recentYears, subjectWeightage } from "@/lib/weightage";

const SHOWN = 8;

/**
 * "Which chapters matter most in this subject?" answered with our own counts: the chapters with the most previous-year
 * questions, and how many of those are from the two newest paper years on the site. Nothing is predicted.
 */
export async function MostAskedChapters({ track, subject, subjectName, exam }: { track: Track; subject: SubjectId; subjectName: string; exam: string }) {
  const rows = await subjectWeightage(track, subject).catch(() => []);
  const total = rows.reduce((n, r) => n + r.stats.pyq, 0);
  if (total === 0) return null;
  const top = rows.filter((r) => r.stats.pyq > 0).slice(0, SHOWN);
  const all = yearSpan(rows.flatMap((r) => r.stats.years.map((y) => y.year)));
  const recent = recentYears(rows);
  const recentTotal = rows.reduce((n, r) => n + countIn(r.stats, recent), 0);
  const recentLabel = yearSpan(recent);

  return (
    <section aria-labelledby="most-asked-h" className="mb-14 max-w-3xl">
      <h2 id="most-asked-h" className="text-2xl font-semibold">
        Most-asked {exam} {subjectName} chapters
      </h2>
      <p className="mt-2 leading-relaxed text-fg-muted">
        {top[0]!.chapter.name} has the most previous-year questions of any {subjectName} chapter here: {top[0]!.stats.pyq} of {total.toLocaleString("en-IN")} from the {all}{" "}
        papers. The {top.length} chapters below hold {pct(top.reduce((n, r) => n + r.stats.pyq, 0), total)} of them.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm tabular-nums">
          <caption className="sr-only">
            {exam} {subjectName} chapters with the most previous-year questions
          </caption>
          <thead className="text-xs text-fg-muted">
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-4 font-medium">Chapter</th>
              <th scope="col" className="py-2 pr-4 font-medium">PYQs</th>
              <th scope="col" className="py-2 pr-4 font-medium">Share</th>
              {recentTotal > 0 && <th scope="col" className="py-2 font-medium">In {recentLabel}</th>}
            </tr>
          </thead>
          <tbody>
            {top.map((r) => (
              <tr key={r.chapter.slug} className="border-b border-line/60">
                <th scope="row" className="py-1 pr-4 font-normal">
                  <Link href={routes.chapter(track, subject, r.chapter.slug)} className="inline-flex min-h-9 items-center text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                    {r.chapter.name}
                  </Link>
                </th>
                <td className="py-1 pr-4">{r.stats.pyq}</td>
                <td className="py-1 pr-4 text-fg-muted">{pct(r.stats.pyq, total)}</td>
                {recentTotal > 0 && <td className="py-1 text-fg-muted">{countIn(r.stats, recent)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-fg-subtle">
        Counted from the previous-year questions on this site, one chapter per question. Years not listed are not here yet, so this is not every paper ever set, and it
        does not predict the next one.{" "}
        <Link href={`/${track}/chapter-weightage/#${subject}`} className="underline underline-offset-2 hover:text-fg">
          Full year-by-year table
        </Link>
        .
      </p>
    </section>
  );
}
