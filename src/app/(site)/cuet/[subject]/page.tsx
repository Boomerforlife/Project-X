import Link from "next/link";
import { notFound } from "next/navigation";
import type { CuetSubjectDetail } from "@projectx/contracts";
import { AuthLink } from "@/components/cuet/site/AuthLink";
import { loadCuetOverview, loadCuetPapers, loadCuetSubject } from "@/components/cuet/site/data";
import { PaperCards } from "@/components/cuet/site/PaperCards";
import { MockCards } from "@/components/cuet/site/MockCards";
import { UnitList } from "@/components/cuet/site/UnitList";
import { CategoryLabel, CodeChip, NTA_SYLLABUS_PAGE, PatternSheet, ProvisionalNote, SourceLink, StatusPill, marking, plural } from "@/components/cuet/site/ui";
import { CATEGORY, CONTENT_STATUS, CUET_ROUTES, cuetSubjectIndexable, subjectAccent } from "@/components/cuet/meta";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { buttonClass } from "@/components/ui/Button";
import { routes } from "@/lib/routes";
import { NOT_FOUND_METADATA, pageMetadata, safeMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

type Props = { params: Promise<{ subject: string }> };

export async function generateStaticParams() {
  const o = await loadCuetOverview();
  const out = (o?.subjects ?? []).map((s) => ({ subject: s.segment }));
  // cacheComponents requires at least one param; the sentinel resolves to notFound() (the API returns 404 for it).
  return out.length ? out : [{ subject: "none" }];
}

/** Thin/duplicate-content guard (CLAUDE.md §5), shared with the sitemap: see cuetSubjectIndexable. */
const indexable = (s: CuetSubjectDetail) => cuetSubjectIndexable(s);

function title(s: CuetSubjectDetail): string {
  const code = s.official_code ? ` (Code ${s.official_code})` : "";
  return s.syllabus && s.unit_count > 0
    ? `CUET UG ${s.name} Syllabus ${s.syllabus.official_year}${code}: Units, Topics & Pattern`
    : `CUET UG ${s.name}${code}: Syllabus and Test Pattern`;
}

function description(s: CuetSubjectDetail): string {
  const code = s.official_code ? ` (NTA code ${s.official_code})` : "";
  const parts: string[] = [];
  if (s.syllabus && s.unit_count > 0) {
    parts.push(
      `The CUET UG ${s.name} syllabus${code} in ${plural(s.unit_count, "unit")} and ${plural(s.topic_count, "topic")}, from NTA's ${s.syllabus.official_year} syllabus` +
        (s.syllabus.provisional ? ` (NTA has not yet published the ${s.syllabus.target_year} one).` : "."),
    );
  } else {
    parts.push(`CUET UG ${s.name}${code}: subject details and test pattern.`);
  }
  if (s.pattern) parts.push(`Test pattern: ${s.pattern.questions_per_test} questions in ${s.pattern.duration_min} minutes, ${marking(s.pattern.marks_correct, s.pattern.marks_wrong)}.`);
  parts.push(s.published_questions > 0 ? `${plural(s.published_questions, "verified practice question")} so far.` : "Practice questions are being prepared.");
  return parts.join(" ");
}

export async function generateMetadata({ params }: Props) {
  return safeMetadata(async () => {
    const { subject } = await params;
    const s = await loadCuetSubject(subject);
    if (!s) return NOT_FOUND_METADATA;
    return pageMetadata({ title: title(s), description: description(s), path: CUET_ROUTES.subject(s.segment), noindex: !indexable(s) });
  });
}

export default async function CuetSubjectPage({ params }: Props) {
  const { subject } = await params;
  const [s, o, allPapers] = await Promise.all([loadCuetSubject(subject), loadCuetOverview(), loadCuetPapers()]);
  if (!s) notFound();

  const accent = subjectAccent(s.segment, s.category);
  const status = CONTENT_STATUS[s.content_status];
  const syl = s.syllabus;
  const ready = s.content_status !== "NOT_STARTED";
  const practiceHref = `${CUET_ROUTES.dashboard}?subject=${encodeURIComponent(s.segment)}`;
  const papers = allPapers.filter((p) => p.sections[0]?.subject.slug === s.slug);
  const siblings = (o?.subjects ?? []).filter((x) => x.category === s.category && x.segment !== s.segment);
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "CUET UG", path: CUET_ROUTES.landing },
    { name: s.name, path: CUET_ROUTES.subject(s.segment) },
  ];

  return (
    <>
      <header className="border-b border-line" style={{ "--cuet-accent": accent } as React.CSSProperties}>
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pb-12 sm:pt-10">
          <Breadcrumbs items={crumbs} />
          <div className="mt-8 flex items-start gap-4 sm:gap-6">
            <CodeChip code={s.official_code} category={s.category} size="lg" />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
                <CategoryLabel category={s.category} />
                <span aria-hidden className="text-fg-subtle">/</span>
                <span>CUET UG</span>
              </p>
              <h1 className="mt-1 text-4xl font-semibold sm:text-5xl">
                CUET UG <span className="text-[var(--cuet-accent)]">{s.name}</span>
              </h1>
            </div>
          </div>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">
            {s.description ??
              `The ${s.name} test${s.official_code ? ` (NTA code ${s.official_code})` : ""} in CUET UG: its syllabus unit by unit, the test pattern, and practice on ${SITE.name} as verified questions are added.`}
          </p>

          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-fg-subtle">Syllabus</dt>
              <dd className="font-mono tabular-nums text-fg-soft">{syl ? syl.label : "Not added yet"}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Units</dt>
              <dd className="font-mono tabular-nums text-fg-soft">{s.unit_count}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Topics</dt>
              <dd className="font-mono tabular-nums text-fg-soft">{s.topic_count}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-subtle">Practice</dt>
              <dd>
                <StatusPill status={s.content_status} className="text-sm" />
              </dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <AuthLink
              className={buttonClass({ size: "lg", pixel: true })}
              signedIn={{ href: practiceHref, label: ready ? `Practise ${s.name}` : `Add ${s.name} to my subjects` }}
              signedOut={{ href: routes.signup(practiceHref), label: ready ? "Sign up to practise" : `Sign up to follow ${s.name}` }}
            />
            {s.unit_count > 0 && (
              <Link href="#syllabus" className="inline-flex min-h-11 items-center px-2 text-sm text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                Jump to the syllabus <span aria-hidden className="ml-1">↓</span>
              </Link>
            )}
            {papers.length > 0 && (
              <Link href="#past-papers" className="inline-flex min-h-11 items-center px-2 text-sm text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                {plural(papers.length, "past paper")} <span aria-hidden className="ml-1">↓</span>
              </Link>
            )}
            {s.mocks.length > 0 && (
              <Link href="#mocks" className="inline-flex min-h-11 items-center px-2 text-sm text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                {plural(s.mocks.length, "mock test")} <span aria-hidden className="ml-1">↓</span>
              </Link>
            )}
          </div>
          <p className="mt-3 max-w-2xl text-sm text-fg-muted">{status.long}</p>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        <div className="min-w-0 space-y-16">
          {/* -------------------------------------------------------- syllabus */}
          <section id="syllabus" aria-labelledby="syllabus-h" className="scroll-mt-20">
            <h2 id="syllabus-h" className="text-3xl font-semibold">
              {s.name} syllabus
            </h2>
            {syl ? (
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-fg-muted">
                <p>
                  {syl.verified ? "From NTA's official" : "Based on NTA's"} CUET UG {syl.official_year} syllabus for {s.name}
                  {s.official_code ? ` (code ${s.official_code})` : ""}
                  {syl.verified ? "" : "; not yet checked line by line against the NTA document"}.
                  {syl.source_url && (
                    <>
                      {" "}
                      <SourceLink href={syl.source_url}>{syl.source_title ?? "Official NTA syllabus (PDF)"}</SourceLink>
                    </>
                  )}
                </p>
                {syl.provisional && <ProvisionalNote syllabus={syl} />}
                {s.syllabus_notes && <p className="text-fg-soft">{s.syllabus_notes}</p>}
              </div>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-fg-muted">
                The syllabus for this subject has not been added yet. NTA publishes every subject&apos;s syllabus on its{" "}
                <SourceLink href={NTA_SYLLABUS_PAGE}>CUET UG syllabus page</SourceLink>.
              </p>
            )}
            {s.units.length > 0 ? (
              <div className="mt-8">
                <UnitList units={s.units} accent={accent} />
              </div>
            ) : (
              syl && <p className="mt-6 rounded-lg border border-dashed border-line-strong px-5 py-6 text-sm text-fg-muted">The units of this syllabus are being entered.</p>
            )}
          </section>

          {/* ----------------------------------------------------------- mocks */}
          <section id="mocks" aria-labelledby="mocks-h" className="scroll-mt-20">
            <h2 id="mocks-h" className="text-3xl font-semibold">
              {s.name} mock tests
            </h2>
            {s.mocks.length > 0 ? (
              <MockCards mocks={s.mocks} className="mt-6" />
            ) : (
              <div className="mt-6 rounded-lg border border-dashed border-line-strong px-5 py-8">
                <p className="font-medium text-fg-soft">No mock tests for {s.name} yet.</p>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-fg-muted">
                  Mock tests are built only from verified questions
                  {s.published_questions > 0
                    ? `; ${plural(s.published_questions, "question")} ${s.published_questions === 1 ? "is" : "are"} published for this subject so far.`
                    : ", and this subject has none published yet."}
                  {s.unit_count > 0 && " You can work through the syllabus above in the meantime."}
                </p>
              </div>
            )}
          </section>

          {/* ----------------------------------------------------- past papers */}
          {papers.length > 0 && (
            <section id="past-papers" aria-labelledby="papers-h" className="scroll-mt-20">
              <h2 id="papers-h" className="text-3xl font-semibold">
                {s.name} past papers
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-fg-muted">
                NTA&rsquo;s own papers, every answer from its official final answer key.{" "}
                <Link href={CUET_ROUTES.pastPapers} className="underline underline-offset-4 hover:text-fg">
                  All CUET past papers
                </Link>
              </p>
              <PaperCards papers={papers} className="mt-6" />
            </section>
          )}
        </div>

        {/* --------------------------------------------------------------- aside */}
        <aside className="space-y-8 lg:sticky lg:top-20 lg:self-start" aria-label={`${s.name} at a glance`}>
          {s.pattern && <PatternSheet pattern={s.pattern} />}

          {s.published_questions > 0 && (
            <div>
              <h2 className="eyebrow">Published questions</h2>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {(["EASY", "MEDIUM", "HARD"] as const).map((d) => (
                  <div key={d} className="flex flex-col rounded-md border border-line px-2 py-2.5">
                    <dt className="order-2 text-xs capitalize text-fg-muted">{d.toLowerCase()}</dt>
                    <dd className="order-1 font-mono text-lg font-semibold tabular-nums">{s.difficulty_counts[d]}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {siblings.length > 0 && (
            <nav aria-labelledby="sib-h">
              <h2 id="sib-h" className="eyebrow">
                Other {CATEGORY[s.category].plural.toLowerCase()}
              </h2>
              <ul className="mt-3 max-h-[26rem] overflow-y-auto border-t border-line">
                {siblings.map((x) => (
                  <li key={x.segment} className="border-b border-line">
                    <Link href={CUET_ROUTES.subject(x.segment)} className="flex min-h-11 items-center gap-3 px-1 py-1.5 text-sm text-fg-soft hover:bg-surface hover:text-fg">
                      <span className="w-9 shrink-0 font-mono text-xs tabular-nums text-fg-subtle">{x.official_code ?? "—"}</span>
                      <span className="truncate">{x.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <p className="text-sm">
            <Link href={CUET_ROUTES.syllabus} className="text-fg-soft underline-offset-4 hover:text-fg hover:underline">
              All CUET UG syllabi →
            </Link>
          </p>
        </aside>
      </div>
    </>
  );
}
