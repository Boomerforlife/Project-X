import type { ChapterPatterns, Pattern, PatternIndex } from '@projectx/contracts';
import type { Db, SqlTx } from '@projectx/db';
import { notFound } from '../lib/errors';
import { toQuestionSummary } from '../mappers/question';
import { TaxIndex } from '../mappers/taxonomy';
import { premiumRequired } from '../problems/access';
import type { QuestionSummaryRow, Store } from '../repositories/types';

/** The past questions counted for a pattern: published, free, official previous-year questions of real papers. */
const COUNTED = `q.publication_status = 'PUBLISHED' and q.access_tier = 'FREE' and q.origin = 'PYQ' and not q.paper_only
  and q.paper_id is not null and q.year is not null`;

const loadTax = (store: Store) => store.service(async (r) => new TaxIndex(await r.taxonomy.load()));

/** Every chapter that has patterns, in syllabus order. The same for every viewer. */
export async function patternIndex(db: Db, store: Store, examSlug: string): Promise<PatternIndex> {
  const tax = await loadTax(store);
  const exam = tax.examBySlug.get(examSlug);
  if (!exam?.is_active) throw notFound('Exam');
  const { chapters, cover } = await db.withService(async (tx) => ({
    chapters: (
      await tx.query<{ chapter_id: string; patterns: number; free: number; questions: number; top: string }>(
        `with p as (
           select p.id, p.chapter_id, p.title, p.access_tier, count(q.id)::int as n
             from public.question_patterns p
             join public.question_pattern_questions pq on pq.pattern_id = p.id
             join public.questions q on q.id = pq.question_id and ${COUNTED}
            where q.exam_id = $1
            group by p.id)
         select chapter_id, count(*)::int as patterns, (count(*) filter (where access_tier = 'FREE'))::int as free,
                sum(n)::int as questions, (array_agg(title order by n desc, title))[1] as top
           from p group by chapter_id`,
        [exam.id],
      )
    ).rows,
    cover: (
      await tx.query<{ questions: number; papers: number; years: number[] | null }>(
        `select count(*)::int as questions, count(distinct q.paper_id)::int as papers, array_agg(distinct q.year::int order by q.year::int) as years
           from public.questions q join public.question_pattern_questions pq on pq.question_id = q.id
          where q.exam_id = $1 and ${COUNTED}`,
        [exam.id],
      )
    ).rows[0],
  }));
  const out = chapters.flatMap((c) => {
    const chapter = tax.chapters.get(c.chapter_id);
    const subject = chapter ? tax.subjects.get(chapter.subject_id) : undefined;
    if (!chapter?.is_active || !subject) return [];
    return [{ c, chapter, subject }];
  });
  out.sort((a, b) => a.subject.sort_order - b.subject.sort_order || a.chapter.sort_order - b.chapter.sort_order);
  return {
    coverage: { questions: Number(cover?.questions ?? 0), papers: Number(cover?.papers ?? 0), years: (cover?.years ?? []).map(Number) },
    chapters: out.map(({ c, chapter, subject }) => ({
      subject: tax.subjectRef(subject),
      chapter: tax.chapterRef(chapter),
      pattern_count: Number(c.patterns),
      free_count: Number(c.free),
      question_count: Number(c.questions),
      top_pattern: c.top,
    })),
  };
}

type PatternRow = {
  id: string; slug: string; title: string; asks: string; access_tier: 'FREE' | 'PREMIUM';
  concepts: string[]; formulas: { name: string; latex: string }[]; approach: string[]; traps: string[];
};
type LinkRow = QuestionSummaryRow & { pattern_id: string; is_representative: boolean; paper_slug: string; paper_title: string; paper_year: number };

async function links(tx: SqlTx, patternIds: string[]): Promise<LinkRow[]> {
  if (!patternIds.length) return [];
  const { rows } = await tx.query<LinkRow>(
    `select q.id, q.slug, q.exam_id, q.subject_id, q.chapter_id, q.topic_id, q.origin, q.question_type, q.difficulty, q.year,
            left(q.question_text, 600) as question_text, q.verification_status, q.current_solution_id, q.is_indexable, q.published_at,
            pq.pattern_id, pq.is_representative, ep.slug as paper_slug, ep.title as paper_title, ep.year as paper_year
       from public.question_pattern_questions pq
       join public.questions q on q.id = pq.question_id and ${COUNTED}
       join public.exam_papers ep on ep.id = q.paper_id
      where pq.pattern_id = any($1::uuid[])
      order by pq.is_representative desc, ep.exam_date desc nulls last, ep.shift desc nulls last, q.slug`,
    [patternIds],
  );
  return rows;
}

/** One chapter's patterns, most frequent first. What a Free viewer may not see is left out here, never sent and hidden. */
export async function chapterPatterns(db: Db, store: Store, chapterSlug: string, plus: boolean): Promise<ChapterPatterns> {
  const tax = await loadTax(store);
  const chapter = tax.chapterBySlug.get(chapterSlug);
  const subject = chapter ? tax.subjects.get(chapter.subject_id) : undefined;
  if (!chapter?.is_active || !subject) throw notFound('Chapter');
  const { patterns, rows, totals } = await db.withService(async (tx) => {
    const patterns = (
      await tx.query<PatternRow>(
        `select id, slug, title, asks, access_tier::text as access_tier, concepts, formulas, approach, traps from public.question_patterns where chapter_id = $1`,
        [chapter.id],
      )
    ).rows;
    const rows = await links(tx, patterns.map((p) => p.id));
    const totals = (
      await tx.query<{ questions: number; papers: number }>(
        `select (count(*) filter (where q.chapter_id = $1))::int as questions, count(distinct q.paper_id)::int as papers
           from public.questions q where q.exam_id = $2 and ${COUNTED}`,
        [chapter.id, subject.exam_id],
      )
    ).rows[0];
    return { patterns, rows, totals };
  });
  if (!patterns.length) throw notFound('Patterns');
  const by = new Map<string, LinkRow[]>();
  for (const r of rows) by.set(r.pattern_id, [...(by.get(r.pattern_id) ?? []), r]);

  const list = patterns.flatMap((p): Pattern[] => {
    const qs = by.get(p.id) ?? [];
    if (!qs.length) return [];
    const years = new Map<number, number>();
    const sittings = new Map<string, { slug: string; title: string; year: number; count: number }>();
    for (const q of qs) {
      years.set(Number(q.year), (years.get(Number(q.year)) ?? 0) + 1);
      const s = sittings.get(q.paper_slug) ?? { slug: q.paper_slug, title: q.paper_title, year: Number(q.paper_year), count: 0 };
      s.count += 1;
      sittings.set(q.paper_slug, s);
    }
    const locked = p.access_tier === 'PREMIUM' && !plus;
    const base = {
      slug: p.slug, title: p.title, locked, count: qs.length, papers: sittings.size,
      years: [...years].map(([year, count]) => ({ year, count })).sort((a, b) => a.year - b.year),
    };
    if (locked) return [{ ...base, asks: null, concepts: [], formulas: [], approach: [], traps: [], sittings: [], questions: [] }];
    return [
      {
        ...base,
        asks: p.asks, concepts: p.concepts, formulas: p.formulas, approach: p.approach, traps: p.traps,
        sittings: [...sittings.values()].sort((a, b) => b.year - a.year || b.slug.localeCompare(a.slug)),
        questions: qs.flatMap((q) => {
          const s = toQuestionSummary(q, tax);
          return s ? [{ ...s, representative: q.is_representative, paper: q.paper_title }] : [];
        }),
      },
    ];
  });
  list.sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
  return {
    subject: tax.subjectRef(subject),
    chapter: tax.chapterRef(chapter),
    papers_total: Number(totals?.papers ?? 0),
    chapter_questions: Number(totals?.questions ?? 0),
    patterns: list,
  };
}

/** The pattern a practice session is for. Refuses a Plus pattern to a Free account. */
export async function patternForPractice(db: Db, slug: string, plus: boolean): Promise<{ id: string; chapterId: string }> {
  const row = await db.withService(
    async (tx) =>
      (await tx.query<{ id: string; chapter_id: string; access_tier: string }>(`select id, chapter_id, access_tier::text as access_tier from public.question_patterns where slug = $1`, [slug])).rows[0],
  );
  if (!row) throw notFound('Pattern');
  if (row.access_tier === 'PREMIUM' && !plus) throw premiumRequired('This question pattern is part of Tabby Plus', { feature: 'pattern_notebook' });
  return { id: row.id, chapterId: row.chapter_id };
}
