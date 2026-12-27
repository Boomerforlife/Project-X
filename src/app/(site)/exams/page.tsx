import Link from "next/link";
import { segmentOfSlug } from "@/components/cuet/combo";
import { CUET_ROUTES } from "@/components/cuet/meta";
import { ComboBuilder } from "@/components/cuet/site/ComboBuilder";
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
 * Public directory of entrance exams, by the degree a student wants: engineering (JEE), medicine (NEET) and the
 * central-university courses (CUET UG, where the student also ticks their own subject combination). One card per exam
 * that has content on the site: who runs it, the pattern, its past papers and where to practise. Exams appear by
 * themselves as content is published (NEET via `liveTracks()`, JEE Advanced via the backend's active exams); a degree
 * group with no live exam is left out.
 *
 * Which exam admits to which degree is the exams' own published scope (NTA's and the IITs' information bulletins), kept
 * to what those say for every institution; course-by-course eligibility is each university's, so it is not listed here.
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

type Degree = { id: string; title: string; degrees: string[]; body: string; exams: ExamId[]; cuet?: boolean };
const DEGREES: Degree[] = [
  {
    id: "engineering",
    title: "Engineering and technology",
    degrees: ["B.E.", "B.Tech"],
    body: "JEE Main is the entrance for B.E. and B.Tech at the NITs, IIITs and other centrally funded technical institutes, and the qualifying exam for JEE Advanced, which is the entrance for the IITs.",
    exams: ["jee-main", "jee-advanced"],
  },
  {
    id: "medicine",
    title: "Medicine, dentistry and AYUSH",
    degrees: ["MBBS", "BDS", "BAMS", "BSMS", "BUMS", "BHMS"],
    body: "NEET (UG) is the single entrance across India for MBBS and BDS, and for the AYUSH courses BAMS, BSMS, BUMS and BHMS.",
    exams: ["neet"],
  },
  {
    id: "universities",
    title: "Arts, science, commerce and more at central universities",
    degrees: ["BA", "BSc", "BCom", "and other undergraduate programmes"],
    body: "CUET UG is the entrance for undergraduate programmes at the central universities and the other universities and institutions that take part. You choose the subjects you sit; which ones a course needs is set by each university.",
    exams: [],
    cuet: true,
  },
];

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
  const totalPapers = cards.reduce((n, c) => n + c.papers.length, 0) + cuetPapers.length;
  const groups = DEGREES.filter((g) => (g.cuet ? Boolean(cuet) : cards.some((c) => g.exams.includes(c.id))));
  const papersBySubject: Record<string, number> = {};
  for (const p of cuetPapers) for (const sec of p.sections) papersBySubject[segmentOfSlug(sec.subject.slug)] = (papersBySubject[segmentOfSlug(sec.subject.slug)] ?? 0) + 1;

  return (
    <>
      <PageHeader
        crumbs={CRUMBS}
        eyebrow="Exams"
        title="Entrance exams"
        lede={`Start from the degree you want: find its entrance exam, then practise the real previous-year questions${totalPapers > 0 ? ` (${totalPapers} full past papers, scored against the official answer keys)` : ""}.`}
      />

      {groups.length > 1 && (
        <nav aria-label="Degrees" className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
          <ul className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <li key={g.id}>
                <a href={`#${g.id}`} className="inline-flex min-h-11 items-center rounded-md border border-line px-3 py-2 text-sm leading-snug text-fg-soft hover:border-fg hover:text-fg">
                  {g.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-12 sm:px-6">
        {groups.map((g) => (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`} className="scroll-mt-20">
            <h2 id={`${g.id}-h`} className="text-2xl font-semibold sm:text-3xl">
              {g.title}
            </h2>
            <ul aria-label="Degrees" className="mt-3 flex flex-wrap gap-1.5">
              {g.degrees.map((d) => (
                <li key={d} className="rounded-sm bg-surface-2 px-2 py-0.5 font-mono text-xs text-fg-soft">
                  {d}
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-3xl leading-relaxed text-fg-muted">{g.body}</p>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {cards
                .filter((c) => g.exams.includes(c.id))
                .map((c) => (
                  <ExamCardView key={c.id} c={c} />
                ))}
              {g.cuet && cuet && <CuetCard cuet={cuet} mocks={mocks.length} papers={cuetPapers.length} />}
            </div>
            {g.cuet && cuet && (
              <div id="cuet-combo" className="mt-10 scroll-mt-20 rounded-2xl border border-line p-5 sm:p-8">
                <h3 className="text-xl font-semibold sm:text-2xl">Your CUET UG subject combination</h3>
                <p className="mt-2 max-w-3xl text-fg-muted">
                  Tick the languages, domain subjects and General Aptitude Test you are taking. You&rsquo;ll get your own list of subject pages and past papers, and a
                  study plan for just those subjects.
                </p>
                <div className="mt-6">
                  <ComboBuilder
                    subjects={cuet.subjects.map((x) => ({
                      segment: x.segment,
                      name: x.name,
                      official_code: x.official_code,
                      category: x.category,
                      published_questions: x.published_questions,
                      plan_units: x.plan_units,
                    }))}
                    max={cuet.pattern?.max_subjects ?? null}
                    papers={papersBySubject}
                  />
                </div>
              </div>
            )}
          </section>
        ))}
      </div>

      <p className="mx-auto max-w-6xl px-4 pb-14 text-sm text-fg-muted sm:px-6">
        Admission rules, eligibility and seat matrices are set by each exam&rsquo;s official information bulletin and by each institution: check those before you
        apply. Looking for chapter-wise questions instead?{" "}
        <Link href={routes.practiceAll()} className="text-fg underline underline-offset-4">
          Practice by exam, subject and chapter
        </Link>
        .
      </p>
    </>
  );
}

function ExamCardView({ c }: { c: ExamCard }) {
  const e = EXAMS[c.id];
  const span = years(c.papers);
  return (
    <article className="flex flex-col rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
      <p className="text-xs uppercase tracking-wider text-fg-subtle">Conducted by {BODY[c.id]}</p>
      <h3 className="mt-2 text-2xl font-semibold">{e.name}</h3>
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
        <ButtonLink href={`/plan/?exam=${c.track}`} variant="ghost">
          Study plan
        </ButtonLink>
      </div>
    </article>
  );
}

function CuetCard({ cuet, mocks, papers }: { cuet: NonNullable<Awaited<ReturnType<typeof loadCuetOverview>>>; mocks: number; papers: number }) {
  return (
    <article className="flex flex-col rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
      <p className="text-xs uppercase tracking-wider text-fg-subtle">Conducted by National Testing Agency (NTA)</p>
      <h3 className="mt-2 text-2xl font-semibold">CUET UG</h3>
      {cuet.pattern && (
        <p className="mt-1 text-sm text-fg-muted">
          {cuet.pattern.questions_per_test} questions per subject · {cuet.pattern.duration_min} minutes · up to {cuet.pattern.max_subjects ?? 5} subjects
        </p>
      )}
      <p className="mt-4 text-sm leading-relaxed text-fg-soft">
        {cuet.subjects.length} subject papers across languages, domain subjects and the General Aptitude Test. Each subject is its own test, so you prepare only the
        ones in your combination.
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg border border-line px-3 py-2">
          <dt className="text-xs text-fg-muted">Practice questions</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{cuet.totals.published_questions > 0 ? cuet.totals.published_questions.toLocaleString("en-IN") : "Being added"}</dd>
        </div>
        <div className="rounded-lg border border-line px-3 py-2">
          <dt className="text-xs text-fg-muted">{papers > 0 ? "Past papers" : "Mock tests"}</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{papers > 0 ? papers : mocks > 0 ? mocks : "Being added"}</dd>
        </div>
      </dl>
      <div className="mt-6 flex flex-wrap gap-2 pt-1">
        <ButtonLink href="#cuet-combo" pixel>
          Pick your subjects
        </ButtonLink>
        <ButtonLink href={CUET_ROUTES.landing} variant="secondary">
          Subjects and syllabus
        </ButtonLink>
        {papers > 0 && (
          <ButtonLink href={CUET_ROUTES.pastPapers} variant="secondary">
            Past papers
          </ButtonLink>
        )}
        {mocks > 0 && (
          <ButtonLink href={CUET_ROUTES.mocks} variant="ghost">
            Mock tests
          </ButtonLink>
        )}
      </div>
    </article>
  );
}
