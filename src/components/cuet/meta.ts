/**
 * Shared CUET UG presentation metadata (labels, accents, status copy) for the public pages, the student app and admin.
 * Accents reuse existing theme variables (globals.css), so CUET follows light/dark automatically and adds no new
 * :root tokens. Data (counts, statuses, syllabus versions) always comes from the API, never from here.
 */
import type { CuetCategory, CuetContentStatus } from "@projectx/contracts";

export const CUET_NAME = "CUET UG";

export const CATEGORY_ORDER: CuetCategory[] = ["LANGUAGE", "DOMAIN", "GENERAL"];

export const CATEGORY: Record<CuetCategory, { label: string; plural: string; blurb: string; accent: string }> = {
  LANGUAGE: {
    label: "Language",
    plural: "Languages",
    blurb: "Reading comprehension and verbal ability in 13 languages.",
    accent: "var(--biology)",
  },
  DOMAIN: {
    label: "Domain subject",
    plural: "Domain subjects",
    blurb: "23 subject papers, based on the Class XII syllabus.",
    accent: "var(--physics)",
  },
  GENERAL: {
    label: "General Aptitude",
    plural: "General Aptitude Test",
    blurb: "General knowledge, current affairs, reasoning and numerical ability.",
    accent: "var(--mathematics)",
  },
};

/** Subjects shared with JEE/NEET keep their familiar colour; everything else takes its category accent. */
const SUBJECT_ACCENT: Record<string, string> = {
  physics: "var(--physics)",
  chemistry: "var(--chemistry)",
  mathematics: "var(--mathematics)",
  biology: "var(--biology)",
};
export function subjectAccent(segment: string, category: CuetCategory): string {
  return SUBJECT_ACCENT[segment] ?? CATEGORY[category].accent;
}

/**
 * Honest availability labels (CLAUDE.md §18: never imply a subject is populated when it is not).
 * The status is computed by the API from published, verified questions.
 */
export const CONTENT_STATUS: Record<CuetContentStatus, { label: string; long: string; color: string }> = {
  NOT_STARTED: {
    label: "Syllabus only",
    long: "Practice questions for this subject are being prepared. The official syllabus is available now.",
    color: "var(--fg-subtle)",
  },
  IN_PROGRESS: {
    label: "Questions being added",
    long: "Some verified practice questions are live; more are being added and checked.",
    color: "var(--review)",
  },
  READY: {
    label: "Practice ready",
    long: "Enough verified questions for full-length practice and at least one mock test.",
    color: "var(--ok)",
  },
};

/** Shown wherever a syllabus is a provisional baseline (target year later than the NTA document's year). */
export function provisionalNote(officialYear: number, targetYear: number): string {
  return `Based on the official CUET UG ${officialYear} syllabus. NTA has not yet published the ${targetYear} syllabus; we will update this page when it does.`;
}

/** Subject selection on Tabby Prep is for study planning only. */
export const SELECTION_DISCLAIMER =
  "Choosing subjects here only sets up your practice. It is not your NTA application, and it does not decide eligibility for any university programme. Check each university's requirements and the official NTA bulletin.";

export const CUET_ROUTES = {
  landing: "/cuet/",
  syllabus: "/cuet/syllabus/",
  mocks: "/cuet/mock-tests/",
  /** NTA past papers (official final keys), one per subject sitting. */
  pastPapers: "/cuet/past-papers/",
  subject: (segment: string) => `/cuet/${segment}/`,
  dashboard: "/dashboard/cuet/",
  /** Learning-mode player (inherits /practice/session/ ad and layout rules). */
  practice: "/practice/session/cuet/",
  /** Timed mock in the exam shell (inherits /cbt/ rules: no ads, no mascot). */
  mock: (slug: string) => `/cbt/cuet/?mock=${encodeURIComponent(slug)}`,
  /** A past paper as a timed full-paper session, in the same exam shell. */
  paper: (slug: string) => `/cbt/cuet/?paper=${encodeURIComponent(slug)}`,
  results: (sessionId: string) => `/results/cuet/?session=${encodeURIComponent(sessionId)}`,
} as const;

/**
 * Whether a CUET subject page is worth indexing (CLAUDE.md §5: no thin or duplicate programmatic pages). A subject is
 * indexed once it has published practice questions, or a syllabus of at least 4 units. The 13 language papers share one
 * 2-unit NTA syllabus, so their pages stay noindex (still linked and usable) until they carry real questions. The page's
 * robots tag and the sitemap both use this rule.
 */
export const CUET_INDEX_MIN_UNITS = 4;
export function cuetSubjectIndexable(s: { unit_count: number; published_questions: number }): boolean {
  return s.unit_count > 0 && (s.published_questions > 0 || s.unit_count >= CUET_INDEX_MIN_UNITS);
}
