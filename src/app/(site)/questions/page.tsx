import Link from "next/link";
import { CATEGORY, CUET_ROUTES } from "@/components/cuet/meta";
import { loadCuetOverview } from "@/components/cuet/site/data";
import { PageHeader } from "@/components/layout/PageHeader";
import { SignedOutOnly } from "@/components/site/SignedOutOnly";
import { ButtonLink } from "@/components/ui/Button";
import type { CuetOverview } from "@projectx/contracts";
import { cn } from "@/lib/cn";
import { getChapters, getExams, getQuestionCounts, getSubjects } from "@/lib/data";
import { TRACK_INFO, examLabel, type Track } from "@/lib/exams";
import { liveTracks } from "@/lib/live-tracks";
import { routes } from "@/lib/routes";
import { pageMetadata, safeMetadata } from "@/lib/seo";
import { SUBJECT_STYLE } from "@/lib/subjects";

/**
 * Public practice index (signed-out "Practice"): every exam on the site, its subjects, and the chapters with the most
 * questions, each linking to the existing exam pages. Grows by itself as exams and questions are published; it never
 * lists an exam with no content (NEET appears once `liveTracks()` reports it, CUET subjects once they have questions).
 */

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Practice", path: routes.practiceAll() },
];
const TOP_CHAPTERS = 5;

type TrackBlock = {
  track: Track;
  label: string;
  total: number;
  subjects: { id: string; name: string; chapters: number; questions: number; top: { name: string; href: string; count: number }[] }[];
};

async function trackBlock(track: Track): Promise<TrackBlock | null> {
  const [exams, subjects, chapters, counts] = await Promise.all([getExams(track), getSubjects(track), getChapters({ track }), getQuestionCounts(track)]);
  if (subjects.length === 0 || counts.total === 0) return null;
  return {
    track,
    label: examLabel(track, exams),
    total: counts.total,
    subjects: subjects.map((s) => {
      const list = chapters
        .filter((c) => c.subject === s.id)
        .map((c) => ({ name: c.name, href: routes.chapter(track, s.id, c.slug), count: counts.byChapter.get(`${s.id}/${c.slug}`) ?? 0 }));
      return {
        id: s.id,
        name: s.name,
        chapters: list.length,
        questions: counts.bySubject.get(s.id) ?? 0,
        top: list.filter((c) => c.count > 0).sort((a, b) => b.count - a.count).slice(0, TOP_CHAPTERS),
      };
    }),
  };
}

async function load() {
  const tracks = await liveTracks();
  const [blocks, cuet] = await Promise.all([Promise.all(tracks.map(trackBlock)), loadCuetOverview().catch(() => null)]);
  return { blocks: blocks.filter((b): b is TrackBlock => b !== null), cuet };
}

const fmt = (n: number) => n.toLocaleString("en-IN");

export async function generateMetadata() {
  return safeMetadata(async () => {
    const { blocks, cuet } = await load();
    const total = blocks.reduce((n, b) => n + b.total, 0) + (cuet?.totals.published_questions ?? 0);
    const names = [...blocks.map((b) => b.label), ...(cuet ? ["CUET UG"] : [])];
    return pageMetadata({
      title: `Practice Questions by Chapter: ${names.join(", ")}`,
      description: `${fmt(total)} practice questions sorted by exam, subject and chapter (${names.join(", ")}), with answers and worked solutions. Pick your exam and start with any chapter.`,
      path: routes.practiceAll(),
      noindex: total === 0,
    });
  });
}

export default async function PracticeIndexPage() {
  const { blocks, cuet } = await load();
  const total = blocks.reduce((n, b) => n + b.total, 0) + (cuet?.totals.published_questions ?? 0);
  const jump = [...blocks.map((b) => ({ id: b.track, label: b.label })), ...(cuet ? [{ id: "cuet", label: "CUET UG" }] : [])];

  return (
    <>
      <PageHeader
        crumbs={CRUMBS}
        eyebrow="Practice"
        title="Practice questions, exam by exam"
        lede={`${fmt(total)} questions sorted by subject and chapter. Pick your exam, then a chapter, and check each answer as you go.`}
      >
        <nav aria-label="Exams on this page" className="mt-8 flex flex-wrap gap-2">
          {jump.map((j) => (
            <Link key={j.id} href={`#${j.id}`} className="inline-flex min-h-11 items-center rounded-md border border-line px-3 text-sm hover:border-line-strong">
              {j.label}
            </Link>
          ))}
          <Link href={routes.exams()} className="inline-flex min-h-11 items-center rounded-md border border-line px-3 text-sm text-fg-soft hover:border-line-strong hover:text-fg">
            Past papers and exam patterns →
          </Link>
        </nav>
      </PageHeader>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6">
        {blocks.map((b) => (
          <section key={b.track} id={b.track} aria-labelledby={`${b.track}-h`} className="scroll-mt-20">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
              <div>
                <h2 id={`${b.track}-h`} className="text-3xl font-semibold">
                  {b.label}
                </h2>
                <p className="mt-2 text-sm text-fg-muted">
                  {fmt(b.total)} questions across {b.subjects.length} subjects
                </p>
              </div>
              <Link href={routes.practice(b.track)} className="inline-flex min-h-11 items-center text-sm text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                Every {TRACK_INFO[b.track].name} chapter →
              </Link>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {b.subjects.map((s) => {
                const style = SUBJECT_STYLE[s.id as keyof typeof SUBJECT_STYLE];
                return (
                  <article key={s.id} className="flex flex-col rounded-xl border border-line bg-surface p-5">
                    <h3 className={cn("text-xl font-semibold", style?.text)}>
                      <Link href={routes.subject(b.track, s.id)} className="underline-offset-4 hover:underline">
                        {s.name}
                      </Link>
                    </h3>
                    <p className="mt-1 text-sm tabular-nums text-fg-muted">
                      {s.chapters} chapters · {fmt(s.questions)} questions
                    </p>
                    {s.top.length > 0 && (
                      <>
                        <p className="mt-4 text-xs uppercase tracking-wider text-fg-subtle">Most questions</p>
                        <ul className="mt-2 space-y-1 text-sm">
                          {s.top.map((c) => (
                            <li key={c.href} className="flex items-baseline justify-between gap-3">
                              <Link href={c.href} className="inline-flex min-h-9 items-center text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                                {c.name}
                              </Link>
                              <span className="shrink-0 tabular-nums text-fg-subtle">{c.count}</span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <Link href={routes.subject(b.track, s.id)} className="mt-auto inline-flex min-h-11 items-center pt-3 text-sm text-fg underline-offset-4 hover:underline">
                      All {s.chapters} chapters →
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        {cuet && <CuetBlock o={cuet} />}

        <SignedOutOnly>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-6">
            <div>
              <h2 className="text-lg font-semibold">Keep your progress</h2>
              <p className="mt-1 text-sm text-fg-muted">A free account saves your answers, collects your mistakes and unlocks timed tests.</p>
            </div>
            <ButtonLink href={routes.signup(routes.practiceAll())}>Create a free account</ButtonLink>
          </div>
        </SignedOutOnly>
      </div>
    </>
  );
}

/** CUET UG: subjects that already have published questions; otherwise an honest pointer to the syllabus. */
function CuetBlock({ o }: { o: CuetOverview }) {
  const live = o.subjects.filter((s) => s.published_questions > 0).sort((a, b) => b.published_questions - a.published_questions);
  return (
    <section id="cuet" aria-labelledby="cuet-h" className="scroll-mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h2 id="cuet-h" className="text-3xl font-semibold">
            CUET UG
          </h2>
          <p className="mt-2 text-sm text-fg-muted">
            {live.length > 0
              ? `${fmt(o.totals.published_questions)} questions in ${live.length} of ${o.subjects.length} subjects; more subjects are being added`
              : `${o.subjects.length} subjects with the official syllabus; practice questions are being prepared and checked`}
          </p>
        </div>
        <Link href={CUET_ROUTES.landing} className="inline-flex min-h-11 items-center text-sm text-fg-soft underline-offset-4 hover:text-fg hover:underline">
          All {o.subjects.length} CUET subjects →
        </Link>
      </div>
      {live.length > 0 ? (
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {live.map((s) => (
            <li key={s.segment}>
              <Link href={CUET_ROUTES.subject(s.segment)} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 hover:border-line-strong">
                <span className="min-w-0">
                  <span className="block truncate font-medium" style={{ color: CATEGORY[s.category].accent }}>
                    {s.name}
                  </span>
                  <span className="text-xs text-fg-muted">NTA {s.official_code}</span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-fg-muted">{fmt(s.published_questions)} questions</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 max-w-2xl text-sm text-fg-soft">
          Read the unit-wise syllabus for your subjects now on the{" "}
          <Link href={CUET_ROUTES.syllabus} className="underline underline-offset-4">
            CUET UG syllabus page
          </Link>
          ; questions appear here as they are checked and published.
        </p>
      )}
    </section>
  );
}
