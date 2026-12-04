import Link from "next/link";
import type { CuetMockSummary } from "@projectx/contracts";
import { loadCuetMocks, loadCuetOverview } from "@/components/cuet/site/data";
import { MockCards } from "@/components/cuet/site/MockCards";
import { CodeChip, marking, plural } from "@/components/cuet/site/ui";
import { CUET_ROUTES } from "@/components/cuet/meta";
import { EmptyState, PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { pageMetadata, safeMetadata } from "@/lib/seo";

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "CUET UG", path: CUET_ROUTES.landing },
  { name: "Mock tests", path: CUET_ROUTES.mocks },
];

export async function generateMetadata() {
  return safeMetadata(async () => {
    const [mocks, o] = await Promise.all([loadCuetMocks(), loadCuetOverview()]);
    const subjects = new Set(mocks.map((m) => m.subject.segment)).size;
    const p = o?.pattern;
    return pageMetadata({
      title: mocks.length ? `CUET UG Mock Tests: ${mocks.length} Full-length Subject Mocks` : "CUET UG mock tests",
      description: mocks.length
        ? `${plural(mocks.length, "CUET UG mock test")} across ${plural(subjects, "subject")}, built from verified questions` +
          (p ? ` in the NTA pattern: ${p.questions_per_test} questions, ${p.duration_min} minutes, ${marking(p.marks_correct, p.marks_wrong)}.` : ".") +
          " Timed, in an exam-style interface, with results and solutions after you submit."
        : "CUET UG mock tests are being built from verified questions.",
      path: CUET_ROUTES.mocks,
      // Thin page until at least one mock is published (CLAUDE.md §5).
      noindex: mocks.length === 0,
    });
  });
}

export default async function CuetMockTestsPage() {
  const [mocks, o] = await Promise.all([loadCuetMocks(), loadCuetOverview()]);
  const p = o?.pattern;
  const codes = new Map((o?.subjects ?? []).map((s) => [s.segment, s]));
  const bySubject = new Map<string, CuetMockSummary[]>();
  for (const m of mocks) bySubject.set(m.subject.segment, [...(bySubject.get(m.subject.segment) ?? []), m]);
  const groups = [...bySubject.entries()].sort(([a], [b]) => Number(codes.get(a)?.official_code ?? 999) - Number(codes.get(b)?.official_code ?? 999));

  return (
    <>
      <PageHeader
        crumbs={CRUMBS}
        eyebrow="CUET UG · timed practice"
        title="CUET UG mock tests"
        lede={
          p
            ? `One subject per mock, in the CUET format: ${p.questions_per_test} questions in ${p.duration_min} minutes, ${marking(p.marks_correct, p.marks_wrong)}. Each runs in the exam-style interface with a timer and no hints; results and solutions follow when you submit.`
            : "One subject per mock, timed, in the exam-style interface. Results and solutions follow when you submit."
        }
      >
        {mocks.length > 0 && (
          <p className="mt-6 text-sm tabular-nums text-fg-muted">
            {plural(mocks.length, "mock test")} · {plural(groups.length, "subject")}
          </p>
        )}
      </PageHeader>

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {mocks.length === 0 ? (
          <EmptyState
            title="No CUET mock tests yet"
            body="Mock tests are being built from verified questions, one subject at a time. Until the first one is published, the syllabus for every subject is ready to study."
          >
            <div className="flex flex-wrap justify-center gap-2">
              <ButtonLink href={CUET_ROUTES.syllabus} variant="secondary" size="sm">
                Read the syllabus
              </ButtonLink>
              <ButtonLink href={CUET_ROUTES.landing} variant="ghost" size="sm">
                All CUET subjects
              </ButtonLink>
            </div>
          </EmptyState>
        ) : (
          <div className="space-y-12">
            {groups.map(([segment, list]) => {
              const s = codes.get(segment);
              return (
                <section key={segment} aria-labelledby={`m-${segment}`}>
                  <div className="flex items-center gap-3 border-b border-line pb-3">
                    {s && <CodeChip code={s.official_code} category={s.category} />}
                    <h2 id={`m-${segment}`} className="text-2xl font-semibold">
                      <Link href={CUET_ROUTES.subject(segment)} className="underline-offset-8 hover:underline">
                        {list[0]!.subject.name}
                      </Link>
                    </h2>
                    <span className="ml-auto text-sm tabular-nums text-fg-muted">{plural(list.length, "mock")}</span>
                  </div>
                  <MockCards mocks={list} className="mt-4" />
                </section>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
