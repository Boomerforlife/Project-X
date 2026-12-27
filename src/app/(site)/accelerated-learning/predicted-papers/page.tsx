import { Methodology, PREDICTED_DISCLAIMER } from "@/components/accelerated/Methodology";
import { PredictedPaperCard } from "@/components/accelerated/PredictedPaperCard";
import { EmptyState, PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { getPredictedPapers } from "@/lib/data";
import { routes } from "@/lib/routes";
import { pageMetadata, safeMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return safeMetadata(async () =>
    pageMetadata({
      title: "JEE Main 2027 predicted practice papers",
      description:
        "Full-length original JEE Main 2027 practice papers: 75 questions in the official pattern, with chapters weighted by recent papers. Paper 01 is free. Not official papers, and no promise of what the exam will ask.",
      path: routes.predictedPapers,
      noindex: (await getPredictedPapers()).length === 0,
    }),
  );
}

export default async function PredictedPapersPage() {
  const papers = await getPredictedPapers();
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Accelerated Learning", path: routes.accelerated },
          { name: "Predicted papers", path: routes.predictedPapers },
        ]}
        eyebrow="JEE Main 2027"
        title="Predicted practice papers"
        lede="Full-length papers of original questions, with chapters in the proportions recent papers used. Sit one in the CBT, then review every solution."
      >
        <p className="mt-4 max-w-2xl text-sm text-fg-muted">{PREDICTED_DISCLAIMER}</p>
      </PageHeader>
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
        {papers.length ? (
          <ul className="grid gap-4 md:grid-cols-3">
            {papers.map((p) => (
              <PredictedPaperCard key={p.slug} paper={p} />
            ))}
          </ul>
        ) : (
          <EmptyState title="No papers here yet" body="They are being prepared. Real past papers are ready to sit now.">
            <ButtonLink href={routes.pyq("jee")} variant="secondary" size="sm">
              Open past papers
            </ButtonLink>
          </EmptyState>
        )}
        <Methodology />
      </div>
    </>
  );
}
