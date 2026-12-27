/**
 * API-backed implementations of the public content data layer (API mode only).
 *
 * Every function here is a `"use cache"` function: public pages never fetch
 * uncached data (cacheComponents would fail the prerender), responses carry no
 * Authorization header, and the backend's `X-Cache-Tags` are copied into
 * Next's cache with `cacheTag` so `/api/revalidate/` can purge them.
 *
 * There is NO fixture fallback: an API failure throws, which surfaces as the
 * route error boundary (or serves the stale cached copy), never sample content.
 * The syllabus fixture is used ONLY as an editorial overlay (summaries, grades).
 */
import { cacheLife, cacheTag } from "next/cache";
import type { Chapter, ExamId, Question, QuestionCard, Solution, Subject, SubjectId } from "@/contracts";
import { chapters as chapterOverlay, subjects as subjectOverlay } from "@/fixtures/syllabus";
import { chapterSummary, practiceToCard, toChapters, toCounts, toQuestion, toQuestionCard, toSolution } from "@/lib/api/adapters/content";
import { examFromApi, examToApi, subjectFromApi } from "@/lib/api/adapters/ids";
import {
  chapterPatterns,
  listPapers,
  paperQuestions,
  patternIndex,
  practiceQuestions,
  publicChapter,
  publicExam,
  publicQuestion,
  publicSubject,
  related,
  sitemapQuestions,
  taxonomyExams,
  taxonomyTree,
} from "@/lib/api/public";
import type { PublicChapter, TaxonomyTree } from "@/lib/api/schemas";
import { isApiError } from "@/lib/api/errors";
import type { PredictedPaper, PyqPaper, PyqPaperQuestion } from "./pyq";
import { EXAMS, TRACKS, TRACK_INFO, trackOf, type Track } from "@/lib/exams";

/** Taxonomy changes rarely; the operator purges `tax` by hand when it does. */
const TAXONOMY = { stale: 300, revalidate: 86_400, expire: 604_800 } as const;
/** Published content: purged by the backend webhook on publish/unpublish/edit. */
const CONTENT = { stale: 60, revalidate: 3_600, expire: 86_400 } as const;
/** Negative results (missing question) must flip quickly once published. */
const SHORT = { stale: 30, revalidate: 60, expire: 300 } as const;

const MAX_TAGS = 120;
const tagAll = (tags: string[]) => cacheTag("web", ...tags.slice(0, MAX_TAGS));

/** Hard cap on the question list that feeds generateStaticParams (plan 2.3). */
const STATIC_PARAM_CAP = 200;

/* ----------------------------------------------------------------------- *
 * Taxonomy
 * ----------------------------------------------------------------------- */

/** Active exams of the track, in TRACK_INFO order. Inactive exams are "no content". */
export async function apiExams(track: Track): Promise<ExamId[]> {
  "use cache";
  cacheLife(TAXONOMY);
  const r = await taxonomyExams();
  tagAll(r.tags);
  const active = new Set(r.data.filter((e) => e.is_active).map((e) => e.slug));
  return TRACK_INFO[track].exams.filter((e) => active.has(examToApi(e)));
}

async function apiTrees(track: Track): Promise<TaxonomyTree[]> {
  "use cache";
  cacheLife(TAXONOMY);
  const exams = await apiExams(track);
  const trees = await Promise.all(exams.map((e) => taxonomyTree(examToApi(e))));
  for (const t of trees) tagAll(t.tags);
  return trees.map((t) => t.data);
}

const tracksFor = (track?: Track): Track[] => (track ? [track] : TRACKS);

async function allTrees(track?: Track): Promise<TaxonomyTree[]> {
  return (await Promise.all(tracksFor(track).map(apiTrees))).flat();
}

export async function apiSubjects(track?: Track): Promise<Subject[]> {
  const out = new Map<SubjectId, Subject>();
  for (const tree of await allTrees(track)) {
    for (const s of tree.subjects) {
      const m = subjectFromApi(s.segment, s.name);
      if (!m || out.has(m.subject)) continue;
      const ov = subjectOverlay.find((x) => x.id === m.subject);
      // Botany/Zoology both surface as one "Biology" subject (chapters carry the group).
      out.set(m.subject, { id: m.subject, name: m.group ? (ov?.name ?? "Biology") : s.name, summary: ov?.summary ?? "" });
    }
  }
  return [...out.values()];
}

export async function apiChapters(filter: { subject?: SubjectId; track?: Track; exam?: ExamId }): Promise<Chapter[]> {
  const track = filter.track ?? (filter.exam ? EXAMS[filter.exam].track : undefined);
  const exams = filter.exam ? [filter.exam] : filter.track ? TRACK_INFO[filter.track].exams : null;
  const all = toChapters(await allTrees(track), chapterOverlay);
  return all.filter((c) => (!filter.subject || c.subject === filter.subject) && (!exams || c.exams.some((e) => exams.includes(e))));
}

/* ----------------------------------------------------------------------- *
 * Counts
 * ----------------------------------------------------------------------- */

type CountsEntries = { bySubject: [string, number][]; byChapter: [string, number][]; total: number };

async function apiCountsForTrack(track: Track): Promise<CountsEntries> {
  "use cache";
  cacheLife(CONTENT);
  const trees = await apiTrees(track);
  const exams = await Promise.all(trees.map((t) => publicExam(t.exam.slug)));
  const subjects = await Promise.all(trees.flatMap((t) => t.subjects.map((s) => publicSubject(s.slug))));
  for (const r of [...exams, ...subjects]) tagAll(r.tags);
  const c = toCounts(
    exams.map((r) => r.data),
    subjects.map((r) => r.data),
  );
  return { bySubject: [...c.bySubject], byChapter: [...c.byChapter], total: c.total };
}

export async function apiQuestionCounts(track?: Track) {
  const parts = await Promise.all(tracksFor(track).map(apiCountsForTrack));
  const bySubject = new Map<string, number>();
  const byChapter = new Map<string, number>();
  let total = 0;
  for (const p of parts) {
    for (const [k, v] of p.bySubject) bySubject.set(k, (bySubject.get(k) ?? 0) + v);
    for (const [k, v] of p.byChapter) byChapter.set(k, (byChapter.get(k) ?? 0) + v);
    total += p.total;
  }
  return { bySubject, byChapter, total };
}

/* ----------------------------------------------------------------------- *
 * Question lists
 * ----------------------------------------------------------------------- */

function cardsOf(page: PublicChapter): QuestionCard[] {
  const exam = examFromApi(page.exam.slug);
  const sub = subjectFromApi(page.subject.segment, page.subject.name);
  if (!exam || !sub) return [];
  return page.questions.map((q) => toQuestionCard(q, { exam, subject: sub.subject }));
}

/** Upper bound on one chapter's listing (pages of 100); the largest JEE Main chapter is well under this. */
const CHAPTER_CARD_CAP = 1500;

/** One backend chapter's published questions, every page (the chapter page links each one: crawl paths). */
async function apiChapterCards(chapterSlug: string): Promise<QuestionCard[]> {
  "use cache";
  cacheLife(CONTENT);
  const out: QuestionCard[] = [];
  let cursor: string | undefined;
  do {
    const r = await publicChapter(chapterSlug, { limit: 100, cursor });
    tagAll(r.tags);
    out.push(...cardsOf(r.data));
    cursor = r.meta?.page?.next_cursor ?? undefined;
  } while (cursor && out.length < CHAPTER_CARD_CAP);
  return out;
}

export async function apiChapterQuestions(subject: SubjectId, chapter: string, track?: Track): Promise<QuestionCard[]> {
  const slugs: string[] = [];
  for (const tree of await allTrees(track)) {
    for (const s of tree.subjects) {
      if (subjectFromApi(s.segment, s.name)?.subject !== subject) continue;
      const c = s.chapters.find((x) => x.segment === chapter);
      if (c) slugs.push(c.slug);
    }
  }
  // One backend row per exam: a chapter shared by two exams of a track lists both rows.
  return (await Promise.all(slugs.map(apiChapterCards))).flat();
}

/** Published questions of one exam, capped (feeds generateStaticParams). */
async function apiExamCards(exam: ExamId): Promise<QuestionCard[]> {
  "use cache";
  cacheLife(CONTENT);
  const out: QuestionCard[] = [];
  let cursor: string | undefined;
  while (out.length < STATIC_PARAM_CAP) {
    const r = await practiceQuestions({ exam: examToApi(exam), limit: 50, cursor });
    tagAll(r.tags);
    out.push(...r.data.map(practiceToCard));
    cursor = r.meta?.page?.next_cursor ?? undefined;
    if (!cursor || r.data.length === 0) break;
  }
  return out.slice(0, STATIC_PARAM_CAP);
}

export async function apiPublicQuestions(track?: Track): Promise<QuestionCard[]> {
  const exams = (await Promise.all(tracksFor(track).map(apiExams))).flat();
  // Only public-page-eligible questions get a prerendered URL (AI-checked practice items do not).
  return (await Promise.all(exams.map(apiExamCards))).flat().filter((c) => c.publicPage).slice(0, STATIC_PARAM_CAP);
}

/* ----------------------------------------------------------------------- *
 * Question page
 * ----------------------------------------------------------------------- */

export type QuestionPageResult =
  | { status: "ok"; question: Question; solution: Solution }
  | { status: "moved"; slug: string }
  | { status: "missing" };

export async function apiQuestionPage(slug: string): Promise<QuestionPageResult> {
  "use cache";
  const r = await publicQuestion(slug);
  if (r.status === "ok") {
    cacheLife(CONTENT);
    tagAll([...r.tags, `qslug-${slug}`]);
    return { status: "ok", question: toQuestion(r.data), solution: toSolution(r.data) };
  }
  cacheLife(SHORT);
  cacheTag("web", `qslug-${slug}`);
  return r;
}

export async function apiRelatedQuestions(slug: string, limit: number): Promise<QuestionCard[]> {
  "use cache";
  cacheLife(CONTENT);
  const page = await apiQuestionPage(slug);
  if (page.status !== "ok") return [];
  const q = page.question;
  const r = await related(slug, limit);
  tagAll([...r.tags, `qslug-${slug}`]);
  return r.data.map((s) => toQuestionCard(s, { exam: q.exams[0]!, subject: q.subject }));
}

/** Chapter summary from the backend description, else the editorial overlay. Null when the chapter is unknown. */
export async function apiChapterSummary(subject: SubjectId, chapter: string, track: Track): Promise<string | null> {
  "use cache";
  cacheLife(CONTENT);
  for (const tree of await apiTrees(track)) {
    for (const s of tree.subjects) {
      if (subjectFromApi(s.segment, s.name)?.subject !== subject) continue;
      const c = s.chapters.find((x) => x.segment === chapter);
      if (!c) continue;
      const r = await publicChapter(c.slug, { limit: 1 });
      tagAll(r.tags);
      return chapterSummary(r.data, chapterOverlay);
    }
  }
  return null;
}

/* ----------------------------------------------------------------------- *
 * Sitemap
 * ----------------------------------------------------------------------- */

export async function apiSitemapQuestions(): Promise<{ track: Track; slug: string; updatedAt: string | null }[]> {
  "use cache";
  cacheLife(CONTENT);
  const out: { track: Track; slug: string; updatedAt: string | null }[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 50; page++) {
    const r = await sitemapQuestions(cursor, 1000);
    tagAll([...r.tags, "sitemap"]);
    for (const e of r.data) {
      const exam = examFromApi(e.exam_slug);
      if (exam) out.push({ track: trackOf(exam), slug: e.slug, updatedAt: e.updated_at });
    }
    cursor = r.meta?.page?.next_cursor ?? undefined;
    if (!cursor || r.data.length === 0) break;
  }
  return out;
}

/* ----------------------------------------------------------------------- *
 * Previous-year papers
 * ----------------------------------------------------------------------- */

/** Complete previous-year papers of a track's active exams (GET /public/papers), newest first. */
export async function apiPyqPapers(track: Track): Promise<PyqPaper[]> {
  "use cache";
  cacheLife(CONTENT);
  const exams = await apiExams(track);
  const lists = await Promise.all(exams.map((e) => listPapers(examToApi(e))));
  const out: PyqPaper[] = [];
  for (const r of lists) {
    tagAll(r.tags);
    for (const p of r.data) {
      const exam = examFromApi(p.exam.slug);
      if (!exam) continue;
      out.push({
        slug: p.slug,
        title: p.title,
        exam,
        year: p.year,
        examDate: p.exam_date,
        shift: p.shift,
        questionCount: p.question_count,
        durationMin: p.duration_min,
        numericalCounted: p.numerical_counted_per_subject ?? null,
        sections: p.sections.map((s) => ({ subject: subjectFromApi(s.subject.segment, s.subject.name)?.subject ?? null, name: s.subject.name, questionCount: s.question_count })),
        isDemo: false,
      });
    }
  }
  return out.sort((a, b) => b.year - a.year || (b.examDate ?? "").localeCompare(a.examDate ?? "") || (b.shift ?? 0) - (a.shift ?? 0));
}

/** TabbyPrep's own predicted practice papers. The kind check also covers an API that does not know the filter yet. */
export async function apiPredictedPapers(): Promise<PredictedPaper[]> {
  "use cache";
  cacheLife(CONTENT);
  const r = await listPapers("jee-main", "PREDICTED");
  tagAll(r.tags);
  return r.data
    .filter((p) => p.kind === "PREDICTED")
    .map((p) => ({
      slug: p.slug,
      title: p.title,
      exam: "jee-main" as const,
      summary: p.summary ?? "",
      questionCount: p.question_count,
      durationMin: p.duration_min,
      plus: p.access_tier === "PREMIUM",
    }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export async function apiPatternIndex() {
  "use cache";
  cacheLife(CONTENT);
  try {
    const r = await patternIndex("jee-main");
    tagAll(r.tags);
    return r.data;
  } catch (e) {
    // An API without the route yet. Caught here because an error leaving a cached read fails the whole prerender.
    if (isApiError(e) && e.status === 404) {
      cacheLife(SHORT);
      return null;
    }
    throw e;
  }
}

/** The free view of a chapter's patterns (what a signed-out visitor may read). Null when the chapter has none. */
export async function apiChapterPatterns(slug: string) {
  "use cache";
  cacheLife(CONTENT);
  try {
    const r = await chapterPatterns(slug);
    tagAll(r.tags);
    return r.data;
  } catch (e) {
    if (isApiError(e) && e.status === 404) {
      cacheLife(SHORT);
      return null;
    }
    throw e;
  }
}

/** A paper's questions in paper order (GET /public/papers/{slug}/questions), for the paper page's question list. */
export async function apiPyqPaperQuestions(slug: string, exam: ExamId): Promise<PyqPaperQuestion[]> {
  "use cache";
  let r: Awaited<ReturnType<typeof paperQuestions>>;
  try {
    r = await paperQuestions(slug);
  } catch {
    // Optional section of the paper page (and absent on API builds without the route): an error inside a cached
    // function fails the prerender even when the caller catches it, so it degrades to an empty list here, briefly cached.
    cacheLife(SHORT);
    cacheTag("web");
    return [];
  }
  cacheLife(CONTENT);
  tagAll(r.tags);
  const out: PyqPaperQuestion[] = [];
  for (const q of r.data) {
    const sub = subjectFromApi(q.subject.segment, q.subject.name);
    if (!sub) continue;
    out.push({ ...toQuestionCard(q, { exam, subject: sub.subject }), number: q.number, chapterName: q.chapter.name });
  }
  return out;
}
