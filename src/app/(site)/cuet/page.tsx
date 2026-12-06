import Link from "next/link";
import { Kitty } from "@/components/brand/Kitty";
import { AuthLink } from "@/components/cuet/site/AuthLink";
import { CategoryCards } from "@/components/cuet/site/CategoryCards";
import { CuetProgress } from "@/components/cuet/site/CuetProgress";
import { loadCuetOverview, loadCuetPapers } from "@/components/cuet/site/data";
import { SubjectPicker } from "@/components/cuet/site/SubjectPicker";
import { NTA_SYLLABUS_PAGE, PatternSheet, SourceLink, StatusPill, marking, plural } from "@/components/cuet/site/ui";
import { CONTENT_STATUS, CUET_ROUTES, SELECTION_DISCLAIMER } from "@/components/cuet/meta";
import { EmptyState, PageHeader } from "@/components/layout/PageHeader";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { ButtonLink, buttonClass } from "@/components/ui/Button";
import type { CuetContentStatus, CuetOverview } from "@projectx/contracts";
import { routes } from "@/lib/routes";
import { pageMetadata, safeMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "CUET UG", path: CUET_ROUTES.landing },
];

function counts(o: CuetOverview) {
  const by = (c: string) => o.subjects.filter((s) => s.category === c).length;
  return { total: o.subjects.length, lang: by("LANGUAGE"), domain: by("DOMAIN"), gat: by("GENERAL") };
}

export async function generateMetadata() {
  return safeMetadata(async () => {
    const o = await loadCuetOverview();
    if (!o || o.subjects.length === 0) {
      return pageMetadata({
        title: "CUET UG preparation",
        description: `CUET UG subjects, syllabus and test pattern on ${SITE.name}.`,
        path: CUET_ROUTES.landing,
        noindex: true,
      });
    }
    const n = counts(o);
    const p = o.pattern;
    return pageMetadata({
      title: `CUET UG Preparation: All ${n.total} Subjects with NTA Codes, Syllabus & Pattern`,
      description:
        `Every CUET UG subject with its NTA paper code: ${n.lang} languages, ${n.domain} domain subjects and the General Aptitude Test, each with a unit-wise syllabus.` +
        (p ? ` The NTA pattern: ${p.questions_per_test} questions in ${p.duration_min} minutes, ${marking(p.marks_correct, p.marks_wrong)} marks${p.max_subjects ? `, up to ${p.max_subjects} subjects` : ""}.` : ""),
      path: CUET_ROUTES.landing,
    });
  });
}

const START = {
  signedIn: { href: CUET_ROUTES.dashboard, label: "Start CUET preparation" },
  signedOut: { href: routes.signup(CUET_ROUTES.dashboard), label: "Start CUET preparation" },
};

export default async function CuetLandingPage() {
  const [o, papers] = await Promise.all([loadCuetOverview(), loadCuetPapers()]);

  if (!o || o.subjects.length === 0) {
    return (
      <>
        <PageHeader crumbs={CRUMBS} eyebrow="Common University Entrance Test · UG" title="CUET UG preparation" />
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <EmptyState
            kitty={<Kitty pose="sleep" className="h-16 w-auto text-fg-subtle" />}
            title="CUET UG is not available here yet"
            body="The CUET UG subjects, syllabus and test pattern are not available in this version of the site. JEE practice is open in the meantime."
          >
            <ButtonLink href={routes.practice("jee")} variant="secondary" size="sm">
              Go to JEE practice
            </ButtonLink>
          </EmptyState>
        </div>
      </>
    );
  }

  const n = counts(o);
  const p = o.pattern;
  const t = o.totals;
  const statuses = Object.keys(CONTENT_STATUS) as CuetContentStatus[];

  return (
    <>
      {/* ------------------------------------------------------------------ hero */}
      <header className="relative overflow-hidden border-b border-line">
        <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pb-12 pt-8 sm:px-6 sm:pt-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end lg:gap-14 lg:pb-16">
          <div>
            <Breadcrumbs items={CRUMBS} />
            <p className="mt-8 font-pixel text-xs uppercase tracking-[0.2em] text-fg-muted">Common University Entrance Test · UG</p>
            <h1 className="mt-3 text-4xl font-semibold sm:text-5xl lg:text-6xl">
              CUET UG preparation,
              <span className="block text-fg-muted">one paper code at a time.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-fg-muted">
              All {n.total} CUET UG subjects in one place, each with its NTA paper code and a unit-wise syllabus.{" "}
              {t.published_questions === 0
                ? "Practice questions and mock tests are being prepared and checked; the syllabus is ready to study from now."
                : `${t.subjects_with_questions} of ${n.total} subjects have verified practice questions so far.`}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <AuthLink className={buttonClass({ size: "lg", pixel: true })} signedIn={START.signedIn} signedOut={START.signedOut} />
              <ButtonLink href={CUET_ROUTES.syllabus} size="lg" variant="secondary">
                Read the syllabus
              </ButtonLink>
              <Link href="#subjects" className="inline-flex min-h-11 items-center px-2 text-sm text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                Find your subjects <span aria-hidden className="ml-1">↓</span>
              </Link>
            </div>
          </div>
          {p && <PatternSheet pattern={p} variant="hero" />}
        </div>
      </header>

      {/* ------------------------------------------------------- your progress */}
      <section aria-labelledby="mine-h" className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
        <div className="surface p-5 sm:p-6">
          <h2 id="mine-h" className="eyebrow mb-4">
            Your CUET progress
          </h2>
          <CuetProgress />
        </div>
      </section>

      {/* ---------------------------------------------------------- subjects */}
      <section id="subjects" aria-labelledby="subjects-h" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-16 sm:px-6">
        <div className="max-w-2xl">
          <h2 id="subjects-h" className="text-3xl font-semibold sm:text-4xl">
            Three groups, {n.total} papers
          </h2>
          <p className="mt-3 leading-relaxed text-fg-muted">
            NTA lists every CUET UG test with a three-digit code.
            {p?.max_subjects ? ` A candidate can take up to ${p.max_subjects} subjects in total from these groups.` : ""} Search by name or code, or pick a group.
          </p>
        </div>
        <div className="mt-8">
          <CategoryCards subjects={o.subjects} hrefFor={(c) => `#pick-${c.toLowerCase()}`} />
        </div>
        <div className="mt-10">
          <SubjectPicker
            subjects={o.subjects.map((s) => ({
              segment: s.segment,
              name: s.name,
              official_code: s.official_code,
              category: s.category,
              unit_count: s.unit_count,
              topic_count: s.topic_count,
              published_questions: s.published_questions,
              content_status: s.content_status,
            }))}
          />
        </div>
      </section>

      {/* ------------------------------------------------------- how it works */}
      <section aria-labelledby="how-h" className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
        <h2 id="how-h" className="text-3xl font-semibold sm:text-4xl">
          How CUET practice works here
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <article className="surface p-5">
            <p className="font-mono text-xs text-fg-subtle">01</p>
            <h3 className="mt-2 text-lg font-semibold">Unit practice</h3>
            <p className="mt-2 text-sm leading-relaxed text-fg-muted">
              Choose a subject and a unit, answer one question at a time and see right away whether you were correct, with a step-by-step explanation. A question is
              published only after its answer has been checked.
            </p>
            <p className="mt-4 border-t border-line pt-3 text-xs text-fg-soft">
              {t.published_questions === 0
                ? "No CUET questions are published yet."
                : `${plural(t.published_questions, "question")} published across ${plural(t.subjects_with_questions, "subject")}.`}
            </p>
          </article>
          <article className="surface p-5">
            <p className="font-mono text-xs text-fg-subtle">02</p>
            <h3 className="mt-2 text-lg font-semibold">Subject mock tests</h3>
            <p className="mt-2 text-sm leading-relaxed text-fg-muted">
              {p
                ? `Full-length mocks in the CUET format: ${p.questions_per_test} questions, ${p.duration_min} minutes, ${marking(p.marks_correct, p.marks_wrong)}. `
                : "Full-length mocks in the CUET format. "}
              They run in an exam-style interface with a timer and no hints; results and solutions come after you submit.
            </p>
            <p className="mt-4 border-t border-line pt-3 text-xs text-fg-soft">
              {t.mock_tests === 0 ? (
                "No mock tests are published yet. Each one is built only from verified questions."
              ) : (
                <Link href={CUET_ROUTES.mocks} className="underline underline-offset-4 hover:text-fg">
                  {plural(t.mock_tests, "mock test")} available →
                </Link>
              )}
            </p>
          </article>
          <article className="surface p-5">
            <p className="font-mono text-xs text-fg-subtle">03</p>
            <h3 className="mt-2 text-lg font-semibold">What the labels mean</h3>
            <dl className="mt-3 space-y-3">
              {statuses.map((s) => (
                <div key={s}>
                  <dt>
                    <StatusPill status={s} />
                  </dt>
                  <dd className="mt-0.5 text-xs leading-relaxed text-fg-muted">{CONTENT_STATUS[s].long}</dd>
                </div>
              ))}
            </dl>
          </article>
        </div>
      </section>

      {/* ------------------------------------------------------------ sources */}
      <section aria-labelledby="src-h" className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
        <div className="grid gap-6 border-t border-line pt-8 md:grid-cols-[1fr_1.2fr]">
          <h2 id="src-h" className="text-xl font-semibold">
            Where these facts come from
          </h2>
          <div className="space-y-3 text-sm leading-relaxed text-fg-muted">
            <p>
              CUET UG is conducted by the National Testing Agency (NTA). The test pattern and the subject syllabi on these pages are taken from NTA&apos;s
              official documents:{" "}
              <SourceLink href={NTA_SYLLABUS_PAGE}>NTA syllabus page</SourceLink>
              {p?.source_url && (
                <>
                  {" · "}
                  <SourceLink href={p.source_url}>{p.label} bulletin</SourceLink>
                </>
              )}
              . Where NTA has not yet published the next year&apos;s syllabus, the subject page says so.
            </p>
            <p>{SELECTION_DISCLAIMER}</p>
            <p className="text-xs text-fg-subtle">
              {SITE.name} is an independent practice platform and is not affiliated with, or endorsed by, NTA.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- final CTA */}
      <section aria-labelledby="go-h" className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
        <div className="surface flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="flex items-center gap-5">
            <Kitty className="hidden h-16 w-auto shrink-0 text-fg-muted sm:block" />
            <div>
              <h2 id="go-h" className="text-2xl font-semibold">
                Set up your CUET subjects
              </h2>
              <p className="mt-1 max-w-lg text-sm text-fg-muted">
                Choose {p?.max_subjects ? `up to ${p.max_subjects}` : "your"} subjects, follow their syllabus unit by unit, and practise as verified questions arrive.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <AuthLink className={buttonClass({ pixel: true })} signedIn={START.signedIn} signedOut={START.signedOut} />
            {papers.length > 0 && (
              <ButtonLink href={CUET_ROUTES.pastPapers} variant="secondary">
                Past papers
              </ButtonLink>
            )}
            {t.mock_tests > 0 && (
              <ButtonLink href={CUET_ROUTES.mocks} variant="secondary">
                Mock tests
              </ButtonLink>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
