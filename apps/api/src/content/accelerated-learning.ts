/**
 * Loads the Accelerated Learning content (predicted papers, recurring question patterns) into the database.
 * Used by src/jobs/load-accelerated-learning.ts and its tests. The content files themselves are NOT in this repository:
 * the repository is public and most of the content is part of Tabby Plus. See docs/accelerated-learning/README.md.
 */
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { SqlTx } from '@projectx/db';

const QuestionFile = z.array(
  z.object({
    n: z.int().min(1).max(25),
    chapter: z.string(),
    topic: z.string().min(1).max(80),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
    type: z.enum(['SINGLE_MCQ', 'NUMERICAL']),
    seconds: z.int().min(10).max(1200),
    stem: z.string().min(1),
    options: z.array(z.string()).nullish(),
    answer: z.union([z.string(), z.number()]).transform(String),
    summary: z.string().max(2000).nullish(),
    steps: z.array(z.object({ title: z.string().max(300).nullish(), text: z.string().min(1) })).min(1),
    formulas: z.array(z.object({ name: z.string().max(200), latex: z.string().max(2000) })).nullish(),
    common_mistakes: z.array(z.string().max(1000)).max(10).nullish(),
  }),
);

export const PredictedPaperFile = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string(),
  code: z.string(),
  exam: z.string(),
  year: z.int(),
  access_tier: z.enum(['FREE', 'PREMIUM']),
  summary: z.string().max(400),
  /** In paper order. JEE Main: 25 questions a subject, 20 MCQs then 5 numerical. */
  sections: z.array(z.object({ subject: z.string(), questions: QuestionFile })).min(1),
});
export type PredictedPaperFile = z.infer<typeof PredictedPaperFile>;

export const PatternFile = z.object({
  chapter: z.string(),
  patterns: z.array(
    z.object({
      title: z.string().min(1).max(120),
      asks: z.string().min(1),
      concepts: z.array(z.string()),
      formulas: z.array(z.object({ name: z.string(), latex: z.string() })),
      approach: z.array(z.string()).min(1),
      traps: z.array(z.string()),
      /** Accepted for old files and ignored: every pattern is stored as PREMIUM. */
      access_tier: z.enum(['FREE', 'PREMIUM']),
      /** Ids of official past questions in the bank. */
      questions: z.array(z.uuid()),
      representative: z.array(z.uuid()),
    }),
  ),
});
export type PatternFile = z.infer<typeof PatternFile>;

/** A pattern must have come up at least this often to be called recurring. */
export const MIN_PATTERN_QUESTIONS = 3;

/** The same content always gets the same ids, so a second run finds the first one's rows. */
function stableId(key: string): string {
  const h = createHash('sha256').update(`tabbyprep:accelerated:${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const paragraphs = (text: string) =>
  text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).map((t) => ({ type: 'paragraph' as const, text: t }));
const slugify = (s: string) =>
  s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '');

/** Inserts one predicted paper with its questions and solutions and publishes it. Does nothing if it is already there. */
export async function loadPredictedPaper(tx: SqlTx, input: unknown): Promise<{ slug: string; inserted: number }> {
  const paper = PredictedPaperFile.parse(input);
  const existing = (await tx.query<{ n: number }>(
    `select count(q.id)::int as n from public.exam_papers p left join public.questions q on q.paper_id = p.id and q.publication_status = 'PUBLISHED'
      where p.slug = $1 group by p.id`, [paper.slug])).rows[0];
  const total = paper.sections.reduce((s, x) => s + x.questions.length, 0);
  if (existing) {
    if (Number(existing.n) !== total) throw new Error(`${paper.slug} exists with ${existing.n} published questions, expected ${total}`);
    return { slug: paper.slug, inserted: 0 };
  }
  const exam = (await tx.query<{ id: string }>(`select id from public.exams where slug = $1`, [paper.exam])).rows[0];
  if (!exam) throw new Error(`No exam ${paper.exam}`);
  const paperId = stableId(paper.slug);
  await tx.query(
    `insert into public.exam_papers (id, exam_id, slug, title, year, paper_code, numerical_negative_marks, expected_questions, kind, access_tier, summary)
     values ($1, $2, $3, $4, $5, $6, 1, $7, 'PREDICTED', $8, $9)`,
    [paperId, exam.id, paper.slug, paper.title, paper.year, paper.code, total, paper.access_tier, paper.summary],
  );
  let number = 0;
  for (const section of paper.sections) {
    for (const q of [...section.questions].sort((a, b) => a.n - b.n)) {
      number += 1;
      const qid = stableId(`${paper.slug}:${number}`);
      const where = `${paper.slug} ${section.subject} Q${q.n}`;
      const options = q.type === 'SINGLE_MCQ' ? (q.options ?? []) : [];
      const optionIds = options.map((_, i) => stableId(`${paper.slug}:${number}:${i}`));
      let key: unknown;
      if (q.type === 'SINGLE_MCQ') {
        const right = optionIds['ABCD'.indexOf(q.answer)];
        if (options.length !== 4 || q.answer.length !== 1 || !right) throw new Error(`${where}: needs four options and an answer A-D`);
        key = { type: 'SINGLE_MCQ', correct_option_ids: [right] };
      } else {
        if (!/^-?\d+$/.test(q.answer)) throw new Error(`${where}: a numerical answer must be an integer`);
        key = { type: 'NUMERICAL', accepted_ranges: [{ min: q.answer, max: q.answer }], display_value: q.answer };
      }
      const stem = paragraphs(q.stem);
      const text = stem.map((b) => b.text).join(' ');
      const hash = createHash('sha256').update([text, ...options].join('\n').toLowerCase().replace(/\s+/g, ' ')).digest('hex');
      const placed = await tx.query(
        `insert into public.questions (id, exam_id, subject_id, chapter_id, paper_id, origin, question_type, difficulty, marks, negative_marks, question_number,
             question_text, structured_content, answer_key, answer_key_source, source_id, content_hash, dedupe_text, ingestion_status, verification_status,
             publication_status, indexability, sitemap_include, access_tier, topic_label, estimated_time_sec)
         select $1, $2, c.subject_id, c.id, $3, 'AI_GENERATED', $4::public.question_type, $5::public.difficulty, 4, 1, $6, $7, $8::jsonb, $9::jsonb, 'AI_CONSENSUS',
                s.id, $10, $11, 'CHECKED', 'AUTOMATED_CHECKS_PASSED', 'DRAFT', 'NOINDEX', false, $12::public.access_tier, $13, $14
           from public.chapters c join public.subjects su on su.id = c.subject_id and su.exam_id = $2, public.sources s
          where c.slug = $15 and su.slug = $16 and s.code = 'PROJECTX_AI'`,
        [qid, exam.id, paperId, q.type, q.difficulty, String(number), q.stem, JSON.stringify(stem), JSON.stringify(key), hash, text, paper.access_tier, q.topic, q.seconds, q.chapter, section.subject],
      );
      if (placed.rowCount !== 1) throw new Error(`${where}: chapter ${q.chapter} not found in ${section.subject}`);
      for (const [i, o] of options.entries()) {
        await tx.query(`insert into public.question_options (id, question_id, label, sort_order, content, content_text) values ($1, $2, $3, $4, $5::jsonb, $6)`, [
          optionIds[i], qid, 'ABCD'[i], i, JSON.stringify(paragraphs(o)), o,
        ]);
      }
      const steps = q.steps.map((s, i) => ({ index: i + 1, title: s.title ?? null, blocks: paragraphs(s.text) }));
      const solution = (await tx.query<{ id: string }>(
        `insert into public.solution_versions (question_id, final_answer, summary, steps, formulas, common_mistakes, provenance, review_status, reviewed_at, edit_note)
         values ($1, $2::jsonb, $3, $4::jsonb, $5::jsonb, $6::jsonb, 'AI_GENERATED', 'APPROVED', now(), $7) returning id`,
        [qid, JSON.stringify(key), q.summary ?? null, JSON.stringify(steps), JSON.stringify(q.formulas ?? []), JSON.stringify(q.common_mistakes ?? []),
          'Answer agreed with an independent blind solve (automated check, not human-reviewed)'],
      )).rows[0];
      await tx.query(`update public.questions set current_solution_id = $2, publication_status = 'PUBLISHED' where id = $1`, [qid, solution!.id]);
    }
  }
  const bad = (await tx.query<{ n: number }>(
    `select count(*)::int as n from public.questions where paper_id = $1 and not (paper_only and family_id is null and access_tier = $2::public.access_tier and publication_status = 'PUBLISHED')`,
    [paperId, paper.access_tier])).rows[0];
  if (Number(bad?.n) !== 0) throw new Error(`${paper.slug}: ${bad?.n} questions are not locked to the paper`);
  await tx.query(`insert into public.audit_log (actor_type, action, entity_type, entity_id, details) values ('WORKER', 'content.import', 'exam_paper', $1, $2::jsonb)`, [
    paperId,
    JSON.stringify({ batch: 'accelerated-learning', slug: paper.slug, questions: total, source: 'PROJECTX_AI', check: 'independent blind solve agreed; not human-reviewed' }),
  ]);
  return { slug: paper.slug, inserted: number };
}

/** Replaces one chapter's patterns with the file's. Counts are computed when read, never stored. */
export async function loadPatterns(tx: SqlTx, input: unknown): Promise<{ chapter: string; patterns: number; questions: number; skipped: number }> {
  const file = PatternFile.parse(input);
  const chapter = (await tx.query<{ id: string }>(`select id from public.chapters where slug = $1`, [file.chapter])).rows[0];
  if (!chapter) throw new Error(`No chapter ${file.chapter}`);
  const known = new Set(
    (await tx.query<{ id: string }>(
      `select id from public.questions where chapter_id = $1 and origin = 'PYQ' and publication_status = 'PUBLISHED' and id = any($2::uuid[])`,
      [chapter.id, file.patterns.flatMap((p) => p.questions)])).rows.map((r) => r.id),
  );
  const keep: string[] = [];
  let questions = 0;
  let skipped = 0;
  await tx.query(`delete from public.question_pattern_questions where pattern_id in (select id from public.question_patterns where chapter_id = $1)`, [chapter.id]);
  for (const p of file.patterns) {
    const ids = p.questions.filter((id) => known.has(id));
    skipped += p.questions.length - ids.length;
    if (ids.length < MIN_PATTERN_QUESTIONS) continue;
    const slug = `${file.chapter.replace(/^jee-main-/, '')}-${slugify(p.title)}`;
    const id = (await tx.query<{ id: string }>(
      `insert into public.question_patterns (chapter_id, slug, title, asks, concepts, formulas, approach, traps, access_tier)
       values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, 'PREMIUM')
       on conflict (slug) do update set title = excluded.title, asks = excluded.asks, concepts = excluded.concepts, formulas = excluded.formulas,
         approach = excluded.approach, traps = excluded.traps, access_tier = excluded.access_tier
       returning id`,
      [chapter.id, slug, p.title, p.asks, JSON.stringify(p.concepts), JSON.stringify(p.formulas), JSON.stringify(p.approach), JSON.stringify(p.traps)],
    )).rows[0]!.id;
    keep.push(id);
    const examples = p.representative.filter((x) => ids.includes(x));
    const shown = new Set(examples.length ? examples : ids.slice(0, 2));
    await tx.query(
      `insert into public.question_pattern_questions (question_id, pattern_id, is_representative)
       select x.id, $1, x.rep from unnest($2::uuid[], $3::boolean[]) as x(id, rep)`,
      [id, ids, ids.map((x) => shown.has(x))],
    );
    questions += ids.length;
  }
  await tx.query(`delete from public.question_patterns where chapter_id = $1 and not (id = any($2::uuid[]))`, [chapter.id, keep]);
  return { chapter: file.chapter, patterns: keep.length, questions, skipped };
}
