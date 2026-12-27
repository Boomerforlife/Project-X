import { getChapterPatterns, getPatternIndex, getPredictedPapers } from "@/lib/data";
import { isPredictedPaper } from "@/lib/routes";

export type RepeatedType = { title: string; count: number; /** Same order as `years`. */ perYear: number[] };

/** Public numbers behind the Accelerated Learning panel. Counts and names only: the same for everyone, Plus or not. */
export type AcceleratedHighlights = {
  paperCount: number;
  freePaperSlug: string | null;
  chapterCount: number;
  patternCount: number;
  questionCount: number;
  years: number[];
  /** Of the top question type in each subject's busiest chapter, the one asked in the most years. */
  repeated: RepeatedType | null;
};

const yearsAsked = (r: RepeatedType) => r.perYear.filter((n) => n > 0).length;

/** Server only (cached reads). A failed read leaves its part empty, and the panel shows without it. */
export async function getAcceleratedHighlights(): Promise<AcceleratedHighlights> {
  const [papers, index] = await Promise.all([getPredictedPapers().catch(() => []), getPatternIndex().catch(() => null)]);
  const chapters = index?.chapters ?? [];
  const years = index?.coverage.years ?? [];
  const busiest = [...new Set(chapters.map((c) => c.subject.segment))].map((seg) => chapters.filter((c) => c.subject.segment === seg).reduce((a, b) => (b.question_count > a.question_count ? b : a)));
  const candidates = await Promise.all(
    busiest.map(async (c): Promise<RepeatedType | null> => {
      const top = (await getChapterPatterns(c.chapter.slug).catch(() => null))?.patterns[0];
      if (!top) return null;
      return {
        title: top.title,
        count: top.count,
        perYear: years.map((y) => top.years.find((x) => x.year === y)?.count ?? 0),
      };
    }),
  );
  return {
    paperCount: papers.length,
    freePaperSlug: papers.find((p) => !p.plus && isPredictedPaper(p.slug))?.slug ?? null,
    chapterCount: chapters.length,
    patternCount: chapters.reduce((n, c) => n + c.pattern_count, 0),
    questionCount: index?.coverage.questions ?? 0,
    years,
    repeated: candidates.filter((r) => r !== null).sort((a, b) => yearsAsked(b) - yearsAsked(a) || b.count - a.count)[0] ?? null,
  };
}
