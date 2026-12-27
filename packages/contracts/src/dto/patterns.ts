import { z } from '@hono/zod-openapi';
import { ChapterRefSchema, SubjectRefSchema } from '../domain/refs';
import { SlugSchema } from '../primitives';
import { QuestionSummarySchema } from './public';

/**
 * Recurring question patterns of a chapter ("Most repeated questions"). Every count, year and sitting is computed from
 * the official past questions linked to the pattern; nothing here predicts a future paper.
 *
 * Free: the patterns marked FREE in full (at least the most frequent one of every chapter). Of the others, title, count
 * and years only, with `locked: true`. Plus: everything.
 */
const YearCount = z.object({ year: z.int(), count: z.int() });

export const PatternIndexSchema = z
  .object({
    /** What the counts are based on. */
    coverage: z.object({ questions: z.int(), papers: z.int(), years: z.array(z.int()) }),
    chapters: z.array(
      z.object({
        subject: SubjectRefSchema,
        chapter: ChapterRefSchema,
        pattern_count: z.int(),
        free_count: z.int(),
        question_count: z.int(),
        top_pattern: z.string(),
      }),
    ),
  })
  .openapi('PatternIndex');
export type PatternIndex = z.infer<typeof PatternIndexSchema>;

export const PatternSchema = z
  .object({
    slug: z.string(),
    title: z.string(),
    /** This viewer does not have it: only title, counts and years are filled in. */
    locked: z.boolean(),
    count: z.int(),
    /** Different papers (sittings) the pattern appeared in, out of `papers_total` in the chapter view. */
    papers: z.int(),
    years: z.array(YearCount),
    asks: z.string().nullable(),
    concepts: z.array(z.string()),
    formulas: z.array(z.object({ name: z.string(), latex: z.string() })),
    approach: z.array(z.string()),
    traps: z.array(z.string()),
    sittings: z.array(z.object({ slug: SlugSchema, title: z.string(), year: z.int(), count: z.int() })),
    /** Every linked past question, the clearest examples first. */
    questions: z.array(QuestionSummarySchema.extend({ representative: z.boolean(), paper: z.string().nullable() })),
  })
  .openapi('Pattern');
export type Pattern = z.infer<typeof PatternSchema>;

export const ChapterPatternsSchema = z
  .object({
    subject: SubjectRefSchema,
    chapter: ChapterRefSchema,
    papers_total: z.int(),
    /** Published past questions of the chapter, including the ones that fit no pattern. */
    chapter_questions: z.int(),
    patterns: z.array(PatternSchema),
  })
  .openapi('ChapterPatterns');
export type ChapterPatterns = z.infer<typeof ChapterPatternsSchema>;
