import Link from "next/link";
import { notFound } from "next/navigation";
import { Methodology, PREDICTED_DISCLAIMER } from "@/components/accelerated/Methodology";
import { paperNumber } from "@/components/accelerated/PredictedPaperCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { PaperActions, PaperAttempts } from "@/components/pyq/PaperActions";
import { Card } from "@/components/ui/Primitives";
import { PREDICTED_COVERAGE } from "@/content/predicted-coverage";
import { cn } from "@/lib/cn";
import { getPredictedPapers } from "@/lib/data";
import { routes } from "@/lib/routes";
import { NOT_FOUND_METADATA, pageMetadata, safeMetadata } from "@/lib/seo";
import { SUBJECT_STYLE } from "@/lib/subjects";

// Prerendered for every published item; an unknown address waits for the real 404 instead of streaming a shell.
export const instant = false;

export async function generateStaticParams() {
  const papers = await getPredictedPapers().catch(() => []);
  return papers.length ? papers.map((p) => ({ slug: p.slug })) : [{ slug: "none" }];
}

type Props = PageProps<"/accelerated-learning/predicted-papers/[slug]">;

export async function generateMetadata({ params }: Props) {
  return safeMetadata(async () => {
    const { slug } = await params;
    const p = (await getPredictedPapers()).find((x) => x.slug === slug);
    if (!p) return NOT_FOUND_METADATA;
    return pageMetadata({
      title: `${p.title}${p.plus ? "" : " (free)"}`,
      description: `${p.questionCount} original questions in the JEE Main 2027 pattern: chapter coverage, difficulty mix and how the paper was made. A practice paper by TabbyPrep, not an official one.`,
      path: routes.predictedPaper(p.slug),
    });
  });
}

/** One predicted paper: what it covers and how it was made. The questions themselves are only ever sent inside an attempt. */
export default async function PredictedPaperPage({ params }: Props) {
  const { slug } = await params;
  const p = (await getPredictedPapers()).find((x) => x.slug === slug);
  if (!p) notFound();
  const coverage = PREDICTED_COVERAGE[p.slug] ?? [];
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Accelerated Learning", path: routes.accelerated },
          { name: "Predicted papers", path: routes.predictedPapers },
          { name: `Paper ${paperNumber(p.slug)}`, path: routes.predictedPaper(p.slug) },
        ]}
        eyebrow="Predicted practice paper"
        title={p.title}
        titleClass="max-sm:text-3xl"
        lede={`${p.questionCount} questions · ${p.durationMin} minutes · 300 marks`}
      >
        <p className="mt-3 max-w-2xl text-sm text-fg-muted">{PREDICTED_DISCLAIMER}</p>
        <div className="mt-7">
          <PaperActions paper={{ slug: p.slug, title: p.title, exam: p.exam, durationMin: p.durationMin, predicted: { plus: p.plus } }} />
        </div>
      </PageHeader>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
        {coverage.length > 0 && (
          <section aria-labelledby="cover-h">
            <h2 id="cover-h" className="text-xl font-semibold">
              What it covers
            </h2>
            <p className="mt-1 text-sm text-fg-muted">Questions per chapter. Difficulty and time are our estimates.</p>
            <div className="mt-4 grid gap-4 lg:grid-cols-3">
              {coverage.map((c) => (
                <Card key={c.subject} className="p-5">
                  <h3 className={cn("font-semibold capitalize", SUBJECT_STYLE[c.subject].text)}>{c.subject}</h3>
                  <p className="mt-1 text-xs tabular-nums text-fg-muted">
                    {c.difficulty.easy} easy · {c.difficulty.medium} medium · {c.difficulty.hard} hard · about {c.minutes} min
                  </p>
                  <ul className="mt-3 divide-y divide-line text-sm">
                    {c.chapters.map(([seg, name, n]) => (
                      <li key={seg} className="flex items-baseline justify-between gap-3 py-1.5">
                        <Link href={routes.chapter("jee", c.subject, seg)} className="hover:underline">
                          {name}
                        </Link>
                        <span className="tabular-nums text-fg-muted">{n}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          </section>
        )}
        <Card className="p-6">
          <h2 className="font-medium">Your attempts</h2>
          <PaperAttempts slug={p.slug} />
        </Card>
        <Methodology />
        <p className="text-sm">
          <Link href={routes.predictedPapers} className="underline underline-offset-4">
            All predicted papers
          </Link>
        </p>
      </div>
    </>
  );
}
