import Link from "next/link";
import type { PaperSummary } from "@projectx/contracts";
import { loadCuetOverview, loadCuetPapers } from "@/components/cuet/site/data";
import { PaperCards } from "@/components/cuet/site/PaperCards";
import { CodeChip, plural } from "@/components/cuet/site/ui";
import { CUET_ROUTES } from "@/components/cuet/meta";
import { EmptyState, PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { pageMetadata, safeMetadata } from "@/lib/seo";

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "CUET UG", path: CUET_ROUTES.landing },
  { name: "Past papers", path: CUET_ROUTES.pastPapers },
];

const segmentOf = (p: PaperSummary) => p.sections[0]?.subject.slug.replace(/^cuet-ug-/, "") ?? "";
const nameOf = (p: PaperSummary) => p.sections[0]?.subject.name.replace(/^CUET UG\s*/i, "") ?? p.title;

export async function generateMetadata() {
  return safeMetadata(async () => {
    const papers = await loadCuetPapers();
    const subjects = new Set(papers.map(segmentOf)).size;
    const years = [...new Set(papers.map((p) => p.year))].sort();
    return pageMetadata({
      title: papers.length ? `CUET UG Previous Year Papers ${years[0]}${years.length > 1 ? `–${years.at(-1)}` : ""} with NTA Answer Keys` : "CUET UG previous year papers",
      description: papers.length
        ? `${plural(papers.length, "CUET UG past paper")} across ${plural(subjects, "subject")}, every answer from NTA's official final answer key. Attempt each one timed, in an exam-style interface, and review it after you submit.`
        : "CUET UG previous year papers, scored against NTA's official final answer keys, are being added.",
      path: CUET_ROUTES.pastPapers,
      // Thin page until at least one paper is published (CLAUDE.md §5).
      noindex: papers.length === 0,
    });
  });
}

export default async function CuetPastPapersPage() {
  const [papers, o] = await Promise.all([loadCuetPapers(), loadCuetOverview()]);
  const codes = new Map((o?.subjects ?? []).map((s) => [s.segment, s]));
  const bySubject = new Map<string, PaperSummary[]>();
  for (const p of papers) bySubject.set(segmentOf(p), [...(bySubject.get(segmentOf(p)) ?? []), p]);
  const groups = [...bySubject.entries()].sort(([a], [b]) => Number(codes.get(a)?.official_code ?? 999) - Number(codes.get(b)?.official_code ?? 999));

  return (
    <>
      <PageHeader
        crumbs={CRUMBS}
        eyebrow="CUET UG · previous year papers"
        title="CUET UG past papers"
        lede="Real CUET UG papers as NTA set them, one per subject and sitting. Every answer comes from NTA's official final answer key; questions NTA dropped are left out. Attempt a paper timed, in the exam-style interface, then review every answer."
      >
        {papers.length > 0 && (
          <p className="mt-6 text-sm tabular-nums text-fg-muted">
            {plural(papers.length, "paper")} · {plural(groups.length, "subject")}
          </p>
        )}
      </PageHeader>

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {papers.length === 0 ? (
          <EmptyState title="No CUET past papers yet" body="Past papers are added once every answer in them is checked against NTA's official final answer key.">
            <div className="flex flex-wrap justify-center gap-2">
              <ButtonLink href={CUET_ROUTES.mocks} variant="secondary" size="sm">
                Mock tests
              </ButtonLink>
              <ButtonLink href={CUET_ROUTES.landing} variant="ghost" size="sm">
                All CUET subjects
              </ButtonLink>
            </div>
          </EmptyState>
        ) : (
          <div className="space-y-12">
            {groups.length > 3 && (
              <nav aria-label="Jump to a subject">
                <ul className="flex gap-2 no-scrollbar max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 sm:flex-wrap">
                  {groups.map(([segment, list]) => (
                    <li key={segment} className="shrink-0">
                      <a href={`#p-${segment}`} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line px-3 text-sm text-fg-soft hover:border-fg hover:text-fg sm:min-h-9">
                        {codes.get(segment)?.name ?? nameOf(list[0]!)}
                        <span className="text-xs tabular-nums text-fg-muted">{list.length}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            {groups.map(([segment, list]) => {
              const s = codes.get(segment);
              const years = [...new Set(list.map((p) => p.year))];
              return (
                <section key={segment} aria-labelledby={`p-${segment}`}>
                  <div className="flex items-center gap-3 border-b border-line pb-3">
                    {s && <CodeChip code={s.official_code} category={s.category} />}
                    <h2 id={`p-${segment}`} className="scroll-mt-20 text-2xl font-semibold max-sm:text-xl">
                      {s ? (
                        <Link href={CUET_ROUTES.subject(segment)} className="underline-offset-8 hover:underline">
                          {s.name}
                        </Link>
                      ) : (
                        nameOf(list[0]!)
                      )}
                    </h2>
                    <span className="ml-auto shrink-0 text-sm tabular-nums text-fg-muted">{plural(list.length, "paper")}</span>
                  </div>
                  {years.map((y) => (
                    <div key={y} className="mt-5">
                      <h3 className="font-mono text-sm text-fg-muted">{y}</h3>
                      <PaperCards papers={list.filter((p) => p.year === y)} headingLevel={4} className="mt-2" />
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
