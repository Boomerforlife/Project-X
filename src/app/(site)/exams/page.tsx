import Link from "next/link";
import { CUET_ROUTES } from "@/components/cuet/meta";
import { loadCuetMocks, loadCuetOverview, loadCuetPapers } from "@/components/cuet/site/data";
import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import type { ExamId } from "@/contracts";
import { FULL_PAPERS, getExams, getPyqPapers, getQuestionCounts } from "@/lib/data";
import type { PyqPaper } from "@/lib/data/pyq";
import { EXAMS, type Track } from "@/lib/exams";
import { liveTracks } from "@/lib/live-tracks";
import { routes } from "@/lib/routes";
import { pageMetadata, safeMetadata } from "@/lib/seo";

/**
 * Public directory of entrance exams (signed-out "Exams"). One card per exam that has content on the site: who runs it,
 * the pattern, its past papers by year, and where to practise. Exams appear by themselves as content is published
 * (NEET via `liveTracks()`, JEE Advanced via the backend's active exams); nothing is listed before it has content.
 */

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Entrance exams", path: routes.exams() },
];

const BODY: Record<ExamId, string> = {
  "jee-main": "National Testing Agency (NTA)",
  "jee-advanced": "IITs, for the Joint Admission Board",
  neet: "National Testing Agency (NTA)",
};

type ExamCard = { id: ExamId; track: Track; papers: PyqPaper[]; questions: number };

async function load() {
  const tracks = await liveTracks();
  const perTrack = await Promise.all(
    tracks.map(async (track) => {
      const [exams, papers, counts] = await Promise.all([getExams(track), getPyqPapers(track).catch(() => [] as PyqPaper[]), getQuestionCounts(track)]);
      if (counts.total === 0) return [];
      return exams.map((id): ExamCard => ({ id, track, papers: papers.filter((p) => p.exam === id && !p.isDemo), questions: counts.total }));
    }),
  );
  const [cuet, mocks, cuetPapers] = await Promise.all([loadCuetOverview().catch(() => null), loadCuetMocks().catch(() => []), loadCuetPapers().catch(() => [])]);
  return { cards: perTrack.flat(), cuet, mocks, cuetPapers };
}

function years(papers: PyqPaper[]): string | null {
  if (papers.length === 0) return null;
  const ys = papers.map((p) => p.year);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  return lo === hi ? String(lo) : `${lo}–${hi}`;
}

export async function generateMetadata() {
  return safeMetadata(async () => {
    const { cards, cuet } = await load();
    const names = [...cards.map((c) => EXAMS[c.id].name), ...(cuet ? ["CUET UG"] : [])];
    const papers = cards.reduce((n, c) => n + c.papers.length, 0);
    return pageMetadata({
      title: `Entrance Exams: ${names.join(", ")} Past Papers & Patterns`,
      description: `${names.join(", ")}: exam pattern, ${papers > 0 ? `${papers} full past papers by year with official answer keys, ` : ""}syllabus and chapter-wise practice for each entrance exam on TabbyPrep.`,
      path: routes.exams(),
      noindex: names.length === 0,
    });
  });
}

export default async function ExamsPage() {
  const { cards, cuet, mocks, cuetPapers } = await load();
  const totalPapers = cards.reduce((n, c) => n + c.papers.length, 0);

  return (
    <>
      <PageHeader
        crumbs={CRUMBS}
        eyebrow="Exams"
        title="Entrance exams"
        lede={
          totalPapers > 0
            ? `Every exam on TabbyPrep: its pattern, ${totalPapers} full past papers by year scored against the official answer keys, and where to practise.`
            : "Every exam on TabbyPrep: its pattern, past papers by year and where to practise."
        }
      />

      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-14 sm:px-6 md:grid-cols-2">
        {cards.map((c) => {
          const e = EXAMS[c.id];
          const span = years(c.papers);
          return (
            <article key={c.id} className="flex flex-col rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
              <p className="text-xs uppercase tracking-wider text-fg-subtle">Conducted by {BODY[c.id]}</p>
              <h2 className="mt-2 text-2xl font-semibold">{e.name}</h2>
              <p className="mt-1 text-sm text-fg-muted">{e.pattern}</p>
              <p className="mt-4 text-sm leading-relaxed text-fg-soft">{e.blurb}</p>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-line px-3 py-2">
                  <dt className="text-xs text-fg-muted">Full past papers</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{c.papers.length > 0 ? `${c.papers.length} · ${span}` : "Being added"}</dd>
                </div>
                <div className="rounded-lg border border-line px-3 py-2">
                  <dt className="text-xs text-fg-muted">Practice questions</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{c.questions.toLocaleString("en-IN")}</dd>
                </div>
              </dl>
              <div className="mt-6 flex flex-wrap gap-2 pt-1">
                {FULL_PAPERS && c.papers.length > 0 && (
                  <ButtonLink href={routes.pyq(c.track)} pixel>
                    Past papers
                  </ButtonLink>
                )}
                <ButtonLink href={routes.practice(c.track)} variant="secondary">
                  Practise by chapter
                </ButtonLink>
              </div>
            </article>
          );
        })}

        {cuet && (
          <article className="flex flex-col rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
            <p className="text-xs uppercase tracking-wider text-fg-subtle">Conducted by National Testing Agency (NTA)</p>
            <h2 className="mt-2 text-2xl font-semibold">CUET UG</h2>
            {cuet.pattern && (
              <p className="mt-1 text-sm text-fg-muted">
                {cuet.pattern.questions_per_test} questions per subject · {cuet.pattern.duration_min} minutes · up to {cuet.pattern.max_subjects ?? 5} subjects
              </p>
            )}
            <p className="mt-4 text-sm leading-relaxed text-fg-soft">
              The common entrance for undergraduate admission to central and many other universities: {cuet.subjects.length} papers across languages, domain
              subjects and the General Aptitude Test.
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border border-line px-3 py-2">
                <dt className="text-xs text-fg-muted">Mock tests</dt>
                <dd className="mt-0.5 font-semibold tabular-nums">{mocks.length > 0 ? mocks.length : "Being added"}</dd>
              </div>
              <div className="rounded-lg border border-line px-3 py-2">
                <dt className="text-xs text-fg-muted">Practice questions</dt>
                <dd className="mt-0.5 font-semibold tabular-nums">{cuet.totals.published_questions > 0 ? cuet.totals.published_questions.toLocaleString("en-IN") : "Being added"}</dd>
              </div>
              {cuetPapers.length > 0 && (
                <div className="rounded-lg border border-line px-3 py-2">
                  <dt className="text-xs text-fg-muted">Past papers</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{cuetPapers.length}</dd>
                </div>
              )}
            </dl>
            <div className="mt-6 flex flex-wrap gap-2 pt-1">
              <ButtonLink href={CUET_ROUTES.landing} pixel>
                Subjects and syllabus
              </ButtonLink>
              {cuetPapers.length > 0 && (
                <ButtonLink href={CUET_ROUTES.pastPapers} variant="secondary">
                  Past papers
                </ButtonLink>
              )}
              {mocks.length > 0 && (
                <ButtonLink href={CUET_ROUTES.mocks} variant="secondary">
                  Mock tests
                </ButtonLink>
              )}
            </div>
          </article>
        )}
      </div>

      <p className="mx-auto max-w-6xl px-4 pb-14 text-sm text-fg-muted sm:px-6">
        Looking for chapter-wise questions instead?{" "}
        <Link href={routes.practiceAll()} className="text-fg underline underline-offset-4">
          Practice by exam, subject and chapter
        </Link>
        .
      </p>
    </>
  );
}
