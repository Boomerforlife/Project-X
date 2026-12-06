/**
 * Cached server loaders for the public CUET UG pages (/cuet/...). Same rules as src/lib/data/api.ts:
 *
 * - Every loader is a `"use cache"` function (cacheComponents would fail the prerender on uncached data). The calls are
 *   anonymous, so the cached copy holds nothing personal; the API's `X-Cache-Tags` plus "cuet" are copied into Next's
 *   cache so `/api/revalidate/` can purge them when content is published.
 * - No fixture fallback. A network/5xx failure throws: the route error boundary renders at runtime (or the stale cached
 *   copy is served), and a build without a reachable API fails exactly like the JEE pages.
 * - A 404 (unknown subject, or an API that has no CUET routes yet) is a normal result (`null`), cached briefly so it
 *   flips quickly once the content exists.
 * - Mock mode (no API configured) has no CUET data at all: loaders return null/[] and the pages render an honest
 *   "not available in this build" state, never sample content.
 */
import { cacheLife, cacheTag } from "next/cache";
import type { CuetMockSummary, CuetOverview, CuetSubjectDetail, PaperSummary } from "@projectx/contracts";
import { CUET_EXAM, cuetMocks, cuetOverview, cuetSubject } from "@/lib/api/cuet";
import { listPapers } from "@/lib/api/public";
import { isApiError } from "@/lib/api/errors";
import { DATA_SOURCE } from "@/lib/site";

/** CUET data exists only when the whole app reads the real API (CLAUDE.md §14: no per-entity mock fallback). */
export const CUET_DATA = DATA_SOURCE === "api";

/** Published content: purged by the backend webhook on publish/unpublish/edit. */
const CONTENT = { stale: 60, revalidate: 3_600, expire: 86_400 } as const;
/** Negative results must flip quickly once a subject goes live. */
const SHORT = { stale: 30, revalidate: 60, expire: 300 } as const;

const MAX_TAGS = 120;
const tagAll = (tags: string[]) => cacheTag("web", "cuet", ...tags.slice(0, MAX_TAGS));

const notFound = (e: unknown) => isApiError(e) && e.status === 404;

export async function loadCuetOverview(): Promise<CuetOverview | null> {
  "use cache";
  if (!CUET_DATA) {
    cacheLife(SHORT);
    return null;
  }
  try {
    const r = await cuetOverview();
    cacheLife(CONTENT);
    tagAll(r.tags);
    return r.data;
  } catch (e) {
    if (!notFound(e)) throw e;
    cacheLife(SHORT);
    tagAll([]);
    return null;
  }
}

/** null for an unknown or inactive subject (render notFound()). */
export async function loadCuetSubject(segment: string): Promise<CuetSubjectDetail | null> {
  "use cache";
  if (!CUET_DATA || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(segment)) {
    cacheLife(SHORT);
    return null;
  }
  try {
    const r = await cuetSubject(segment);
    cacheLife(CONTENT);
    tagAll(r.tags);
    return r.data;
  } catch (e) {
    if (!notFound(e)) throw e;
    cacheLife(SHORT);
    tagAll([]);
    return null;
  }
}

/** Every published mock test (all subjects), as an anonymous visitor sees them. */
export async function loadCuetMocks(): Promise<CuetMockSummary[]> {
  "use cache";
  if (!CUET_DATA) {
    cacheLife(SHORT);
    return [];
  }
  try {
    const r = await cuetMocks();
    cacheLife(CONTENT);
    tagAll(r.tags);
    return r.data;
  } catch (e) {
    if (!notFound(e)) throw e;
    cacheLife(SHORT);
    tagAll([]);
    return [];
  }
}

/**
 * NTA past papers of CUET UG (GET /public/papers?exam=cuet-ug): only complete papers, every question keyed by NTA's final
 * answer key. Newest first, one paper per subject sitting.
 */
export async function loadCuetPapers(): Promise<PaperSummary[]> {
  "use cache";
  if (!CUET_DATA) {
    cacheLife(SHORT);
    return [];
  }
  try {
    const r = await listPapers(CUET_EXAM);
    cacheLife(r.data.length ? CONTENT : SHORT);
    tagAll(r.tags);
    return r.data;
  } catch (e) {
    if (!notFound(e)) throw e;
    cacheLife(SHORT);
    tagAll([]);
    return [];
  }
}
