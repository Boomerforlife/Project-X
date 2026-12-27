import type { MetadataRoute } from "next";
import { loadCuetMocks, loadCuetOverview, loadCuetPapers } from "@/components/cuet/site/data";
import { CUET_ROUTES, cuetSubjectIndexable } from "@/components/cuet/meta";
import { GUIDES } from "@/content/guides";
import { FULL_PAPERS, getChapters, getPatternIndex, getPredictedPapers, getPyqPapers, getQuestionCounts, getSitemapQuestions, getSubjects } from "@/lib/data";
import { routes } from "@/lib/routes";
import { TRACKS } from "@/lib/exams";
import { isChapterIndexable, isSubjectIndexable, isTrackIndexable } from "@/lib/indexing";
import { INDEXABLE, absoluteUrl } from "@/lib/site";

/** Lists only pages that are indexable — mirrors each page's robots decision. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!INDEXABLE) return [];
  const out: MetadataRoute.Sitemap = [{ url: absoluteUrl("/"), priority: 1 }, { url: absoluteUrl("/about/"), priority: 0.6 }, { url: absoluteUrl("/study-plans/"), priority: 0.6 }];
  // Editorial guides (/resources/ is noindex until at least one guide exists, so it is listed only then).
  if (GUIDES.length) {
    out.push({ url: absoluteUrl("/resources/"), priority: 0.7 });
    out.push(...GUIDES.map((g) => ({ url: absoluteUrl(`/resources/${g.slug}/`), lastModified: g.updated, priority: 0.7 })));
  }
  for (const track of TRACKS) {
    const [subjects, chapters, counts, papers] = await Promise.all([
      getSubjects(track),
      getChapters({ track }),
      getQuestionCounts(track),
      getPyqPapers(track).catch(() => []),
    ]);
    // Demo papers are never presented to crawlers as real PYQs.
    const real = papers.filter((p) => !p.isDemo);
    // A track with no active content (inactive exam) is a noindex "coming soon" page: not listed.
    if (subjects.length === 0) continue;
    // Hubs are listed only when they lead to real content (mirrors the pages' robots decision).
    if (isTrackIndexable(chapters, counts)) {
      out.push({ url: absoluteUrl(`/${track}/`), priority: 0.9 });
      // Weightage page is noindex only when the track has no questions, so it is listed with its hub.
      out.push({ url: absoluteUrl(`/${track}/chapter-weightage/`), priority: 0.8 });
    }
    out.push(
      ...subjects.filter((s) => isSubjectIndexable(s.id, chapters, counts)).map((s) => ({ url: absoluteUrl(`/${track}/${s.id}/`), priority: 0.8 })),
    );
    out.push(
      ...chapters
        .filter((c) => isChapterIndexable(counts.byChapter.get(`${c.subject}/${c.slug}`) ?? 0))
        .map((c) => ({ url: absoluteUrl(`/${track}/${c.subject}/${c.slug}/`), priority: 0.7 })),
    );
    if (real.length) out.push({ url: absoluteUrl(`/${track}/pyq/`), priority: 0.8 });
    if (real.length && FULL_PAPERS) out.push({ url: absoluteUrl(`/${track}/mock-tests/`), priority: 0.8 });
    out.push(...[...new Set(real.map((p) => p.year))].map((y) => ({ url: absoluteUrl(`/${track}/pyq/${y}/`), priority: 0.7 })));
    out.push(...real.map((p) => ({ url: absoluteUrl(routes.pyqPaper(track, p.year, p.slug)), priority: 0.6 })));
  }
  out.push(...(await acceleratedEntries()));
  out.push(...(await cuetEntries()));
  // The two cross-exam hubs are listed once any exam has content (each page sets noindex otherwise).
  if (out.some((e) => /\/(jee|neet|cuet)\//.test(e.url))) {
    out.push({ url: absoluteUrl("/questions/"), priority: 0.9 }, { url: absoluteUrl("/exams/"), priority: 0.9 });
  }
  // API mode: exactly the backend's /public/sitemap/questions (sitemap_include); mock: indexable fixtures.
  const questions = await getSitemapQuestions();
  out.push(
    ...questions.map((q) => ({
      url: absoluteUrl(`/${q.track}/questions/${q.slug}/`),
      ...(q.updatedAt ? { lastModified: q.updatedAt } : {}),
      priority: 0.5,
    })),
  );
  return out;
}

/** Accelerated Learning: the hub, and each part once it has content (mirrors the pages' robots decisions). */
async function acceleratedEntries(): Promise<MetadataRoute.Sitemap> {
  const [papers, index] = await Promise.all([getPredictedPapers().catch(() => []), getPatternIndex().catch(() => null)]);
  const page = (path: string, priority: number) => ({ url: absoluteUrl(path), priority });
  return [
    page(routes.accelerated, 0.8),
    ...(papers.length ? [page(routes.predictedPapers, 0.8), ...papers.map((p) => page(routes.predictedPaper(p.slug), 0.6))] : []),
    ...(index?.chapters.length
      ? [page(routes.mostRepeated, 0.8), ...index.chapters.map((c) => page(routes.mostRepeatedChapter(`${c.subject.segment}-${c.chapter.segment}`), 0.6))]
      : []),
  ];
}

/**
 * CUET UG pages, mirroring their robots decisions: the landing and syllabus hub once subjects exist, a subject page once
 * it has a syllabus, the mock-test hub once a mock is published, the past-papers hub once a paper is published. A CUET failure never takes the rest of the sitemap down.
 */
async function cuetEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    const [o, mocks, papers] = await Promise.all([loadCuetOverview(), loadCuetMocks(), loadCuetPapers()]);
    if (!o || o.subjects.length === 0) return [];
    const out: MetadataRoute.Sitemap = [{ url: absoluteUrl(CUET_ROUTES.landing), priority: 0.8 }];
    if (o.subjects.some((s) => s.unit_count > 0)) out.push({ url: absoluteUrl(CUET_ROUTES.syllabus), priority: 0.7 });
    out.push(...o.subjects.filter(cuetSubjectIndexable).map((s) => ({ url: absoluteUrl(CUET_ROUTES.subject(s.segment)), priority: 0.7 })));
    if (mocks.length) out.push({ url: absoluteUrl(CUET_ROUTES.mocks), priority: 0.6 });
    if (papers.length) out.push({ url: absoluteUrl(CUET_ROUTES.pastPapers), priority: 0.7 });
    return out;
  } catch {
    return [];
  }
}
