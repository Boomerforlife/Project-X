import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { CbtExplainer } from "@/components/pyq/CbtExplainer";
import { PaperTile } from "@/components/pyq/PaperTile";
import { JsonLd } from "@/components/seo/JsonLd";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { yearSpan } from "@/lib/chapter-stats";
import { FULL_PAPERS, getPyqPapers } from "@/lib/data";
import { papersByYear, type PyqPaper } from "@/lib/data/pyq";
import { EXAMS, TRACKS, TRACK_INFO, isTrack, type Track } from "@/lib/exams";
import { routes } from "@/lib/routes";
import { freeAllowance } from "@/lib/free-allowance";
import { NOT_FOUND_METADATA, pageMetadata, safeMetadata } from "@/lib/seo";
import { SITE, absoluteUrl } from "@/lib/site";

/**
 * /jee/mock-tests/: the answer to "JEE Main mock test online". Our mock tests are real previous-year papers sat under a
 * timer, so this page is about sitting one (format, scoring, what is free, which to start with); /jee/pyq/ stays the
 * archive of every paper by year. Every number comes from the paper list or the plans API.
 */
export async function generateStaticParams() {
  return TRACKS.map((track) => ({ track }));
}

const LATEST = 6;

async function load(track: string) {
  if (!isTrack(track) || !FULL_PAPERS) return null;
  const papers = (await getPyqPapers(track)).filter((p) => !p.isDemo);
  if (papers.length === 0) return null;
  const exams = TRACK_INFO[track].exams.filter((e) => papers.some((p) => p.exam === e));
  return { track: track as Track, papers, exam: exams.map((e) => EXAMS[e].name).join(" and ") };
}

/** Newest sittings first. */
function latest(papers: PyqPaper[]): PyqPaper[] {
  return papersByYear(papers)
    .flatMap((y) => [...y.papers].reverse())
    .slice(0, LATEST);
}

export async function generateMetadata({ params }: PageProps<"/[track]/mock-tests">) {
  return safeMetadata(async () => {
    const d = await load((await params).track);
    if (!d) return NOT_FOUND_METADATA;
    return pageMetadata({
      title: `${d.exam} Mock Test Online: Previous-Year Papers in CBT`,
      description: `Take a ${d.exam} mock test online from real previous-year papers (${d.papers.length} papers), timed, in an exam-style CBT with official keys. Free account.`,
      path: `/${d.track}/mock-tests/`,
    });
  });
}

export default async function MockTestsPage({ params }: PageProps<"/[track]/mock-tests">) {
  const d = await load((await params).track);
  if (!d) notFound();
  const { track, papers, exam } = d;
  const info = TRACK_INFO[track];
  const span = yearSpan(papers.map((p) => p.year));
  const start = latest(papers);
  const free = await freeAllowance();
  const optionalNumericals = papers.some((p) => p.numericalCounted);

  const faq: { q: string; a: React.ReactNode }[] = [
    {
      q: `Are the ${exam} mock tests free?`,
      a: (
        <>
          You need a free account to sit a full paper.{free ? ` Free accounts get ${free} full papers a month; ` : " Free accounts have a monthly full-paper limit; "}
          {SITE.name} Plus removes the limit. Practising single questions chapter by chapter has no limit. <Link href="/pricing/">See the plans</Link>.
        </>
      ),
    },
    {
      q: "Are these new mock papers or previous-year papers?",
      a: `Previous-year papers. Each one is a real ${exam} sitting published by the National Testing Agency, not a paper written to predict the next exam.`,
    },
    {
      q: "Will I get a rank or percentile?",
      a: "No. You get your marks under that paper's marking scheme, your answers question by question, and solutions where they are written. A percentile depends on everyone who sat that shift, so we do not estimate one.",
    },
    {
      q: "What happens if my connection drops?",
      a: "Your answers are saved on the device you are using and the timer pauses while you are away. Resume on the same device and browser; the answers reach your account when you submit.",
    },
  ];

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: `${exam} mock tests from previous-year papers`,
          url: absoluteUrl(`/${track}/mock-tests/`),
          isPartOf: { "@id": `${SITE.url}/#website` },
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: start.length,
            itemListElement: start.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.title, url: absoluteUrl(routes.pyqPaper(track, p.year, p.slug)) })),
          },
        }}
      />
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: info.name, path: `/${track}/` },
          { name: "Mock tests", path: `/${track}/mock-tests/` },
        ]}
        eyebrow={`${exam} · Full-length mock tests`}
        title={`${exam} mock test online`}
        lede={`Sit a real previous-year ${exam} paper as a mock test: timed, on screen, in an interface modelled on the computer-based exam, scored against the official answer key. ${papers.length} papers from ${span}.`}
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={routes.pyqPaper(track, start[0]!.year, start[0]!.slug)} pixel>
            <Icon name="play" className="size-3.5" /> Open the latest paper
          </ButtonLink>
          <ButtonLink href={routes.pyq(track)} variant="secondary">
            All {papers.length} papers by year
          </ButtonLink>
        </div>
      </PageHeader>

      <div className="mx-auto max-w-6xl space-y-14 px-4 py-14 sm:px-6">
        <section aria-labelledby="start-h">
          <h2 id="start-h" className="text-2xl font-semibold">
            Start with the most recent sittings
          </h2>
          <p className="mt-2 max-w-3xl leading-relaxed text-fg-muted">
            Recent papers are the closest to the current style of questions. Older ones are still good practice, but check them against the current official syllabus.
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {start.map((p) => (
              <PaperTile key={p.slug} paper={p} track={track} />
            ))}
          </ul>
        </section>

        <section aria-labelledby="how-h" className="space-y-6">
          <div className="max-w-3xl space-y-3 leading-relaxed text-fg-muted">
            <h2 id="how-h" className="text-2xl font-semibold text-fg">
              How a mock test works here
            </h2>
            <ol className="list-decimal space-y-2 pl-5">
              <li>Open a paper and choose the CBT interface. A timed practice mode and an untimed mode are there too.</li>
              <li>Read the instructions, then start. The clock runs for the duration of that paper, and it submits when time is up.</li>
              <li>Move between subjects with the section tabs, mark questions for review, and clear or change answers at any time before you submit.</li>
              <li>After submitting, see your score under that paper&rsquo;s marking scheme and review every question.</li>
              <li>Wrong answers are saved for your mistake notebook (Plus). A retry is a new attempt and never replaces the earlier score.</li>
            </ol>
            {optionalNumericals && (
              <p>Some older papers let candidates answer only a set number of the numerical questions in each subject. Those papers are scored the same way here.</p>
            )}
            {track === "jee" && (
              <p>
                For the pattern and marking of the coming exam, see{" "}
                <Link href="/resources/jee-main-2027-exam-pattern-marking-and-dates/" className="text-fg underline underline-offset-2">
                  JEE Main 2027: exam pattern, marking and dates
                </Link>
                . It can differ from older papers.
              </p>
            )}
          </div>
          <CbtExplainer />
        </section>

        <section aria-labelledby="after-h" className="max-w-3xl space-y-3 leading-relaxed text-fg-muted">
          <h2 id="after-h" className="text-2xl font-semibold text-fg">
            Make each mock count
          </h2>
          <p>
            A mock test is only worth the time if you review it. Sort every lost mark by cause (concept, calculation, misreading, time), then practise the weak
            chapter before the next paper.{" "}
            <Link href="/resources/how-to-analyse-a-mock-test/" className="text-fg underline underline-offset-2">
              How to analyse a mock test
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="faq-h" className="max-w-3xl">
          <h2 id="faq-h" className="text-2xl font-semibold">
            Questions
          </h2>
          <dl className="mt-4 divide-y divide-line [&_a]:text-fg [&_a]:underline [&_a]:underline-offset-2">
            {faq.map((f) => (
              <div key={f.q} className="py-4">
                <dt className="font-medium">{f.q}</dt>
                <dd className="mt-1 leading-relaxed text-fg-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
