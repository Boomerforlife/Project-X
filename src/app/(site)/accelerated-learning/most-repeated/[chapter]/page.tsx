import Link from "next/link";
import { notFound } from "next/navigation";
import { PatternList } from "@/components/accelerated/PatternList";
import { PageHeader } from "@/components/layout/PageHeader";
import { subjectFromApi } from "@/lib/api/adapters/ids";
import { getChapterPatterns, getPatternIndex } from "@/lib/data";
import { routes } from "@/lib/routes";
import { NOT_FOUND_METADATA, pageMetadata, safeMetadata } from "@/lib/seo";

type Props = PageProps<"/accelerated-learning/most-repeated/[chapter]">;
const keyOf = (c: { subject: { segment: string }; chapter: { segment: string } }) => `${c.subject.segment}-${c.chapter.segment}`;

// Prerendered for every published item; an unknown address waits for the real 404 instead of streaming a shell.
export const instant = false;

export async function generateStaticParams() {
  const index = await getPatternIndex().catch(() => null);
  return index?.chapters.length ? index.chapters.map((c) => ({ chapter: keyOf(c) })) : [{ chapter: "none" }];
}

async function load(key: string) {
  if (!/^[a-z0-9-]+$/.test(key)) return null;
  const d = await getChapterPatterns(`jee-main-${key}`);
  return d?.patterns.length ? d : null;
}

export async function generateMetadata({ params }: Props) {
  return safeMetadata(async () => {
    const d = await load((await params).chapter);
    if (!d) return NOT_FOUND_METADATA;
    const top = d.patterns[0]!;
    return pageMetadata({
      title: `${d.chapter.name}: most repeated JEE Main question types`,
      description: `${d.patterns.length} question types that recur in JEE Main ${d.chapter.name}. The most asked, "${top.title}", came up ${top.count} times in ${top.papers} papers. Approach, formulas and traps are in Tabby Plus.`,
      path: routes.mostRepeatedChapter(keyOf(d)),
    });
  });
}

export default async function ChapterPatternsPage({ params }: Props) {
  const d = await load((await params).chapter);
  if (!d) notFound();
  const subject = subjectFromApi(d.subject.segment, d.subject.name)?.subject;
  if (!subject) notFound();
  const grouped = d.patterns.reduce((n, p) => n + p.count, 0);
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Accelerated Learning", path: routes.accelerated },
          { name: "Most repeated", path: routes.mostRepeated },
          { name: d.chapter.name, path: routes.mostRepeatedChapter(keyOf(d)) },
        ]}
        eyebrow={`${d.subject.name} · Most repeated`}
        title={d.chapter.name}
        titleClass="max-sm:text-3xl"
        lede={`${d.patterns.length} question types cover ${grouped} of the ${d.chapter_questions} ${d.chapter.name} questions in the ${d.papers_total} JEE Main papers we have.`}
      />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <PatternList initial={d} subject={subject} chapter={d.chapter.segment} />
        <nav aria-label="Related" className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6 text-sm">
          <Link href={routes.chapter("jee", subject, d.chapter.segment)} className="inline-flex min-h-11 items-center underline underline-offset-4">
            All {d.chapter.name} questions
          </Link>
          <Link href={routes.mostRepeated} className="inline-flex min-h-11 items-center underline underline-offset-4">
            Other chapters
          </Link>
        </nav>
        <p className="mt-4 text-xs text-fg-muted">
          Counts come from official past papers in our library. Grouping, approach notes and traps are written with AI help. Past frequency does not predict the next paper.
        </p>
      </div>
    </>
  );
}
