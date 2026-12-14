/**
 * How many previous-year questions each chapter has, counted from the questions published on the site. Shared by the
 * chapter-weightage page and the subject pages' "most-asked chapters" table, so the two can never disagree. Practice
 * questions written for the site have no paper year and are never counted here.
 */
import type { Chapter, SubjectId } from "@/contracts";
import { questionStats, type QuestionStats } from "@/lib/chapter-stats";
import { getChapters, getQuestions } from "@/lib/data";
import type { Track } from "@/lib/exams";

export type ChapterWeight = { chapter: Chapter; stats: QuestionStats };

/** A subject's chapters with their counts, most-asked first. */
export async function subjectWeightage(track: Track, subject: SubjectId): Promise<ChapterWeight[]> {
  const chapters = await getChapters({ subject, track });
  const rows = await Promise.all(chapters.map(async (c) => ({ chapter: c, stats: questionStats(await getQuestions({ subject: c.subject, chapter: c.slug, track })) })));
  return rows.sort((a, b) => b.stats.pyq - a.stats.pyq);
}

/** The newest `n` paper years present in the rows, newest first. Fewer when there is less data. */
export function recentYears(rows: ChapterWeight[], n = 2): number[] {
  return [...new Set(rows.flatMap((r) => r.stats.years.map((y) => y.year)))].sort((a, b) => b - a).slice(0, n);
}

/** A chapter's previous-year questions in the given years. */
export function countIn(stats: QuestionStats, years: number[]): number {
  return stats.years.reduce((n, y) => n + (years.includes(y.year) ? y.total : 0), 0);
}
