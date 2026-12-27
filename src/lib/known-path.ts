import { TRACK_INFO, isTrack } from "@/lib/exams";

/**
 * Top-level URL segments that belong to a real route other than /[track]/ (every route group under src/app, plus the
 * extension-less metadata route opengraph-image). A first segment outside this list and outside TRACKS can only be a
 * not-found page. Add a new top-level route here, or it answers 404.
 */
const STATIC_ROOTS = new Set([
  "opengraph-image",
  "about",
  "accelerated-learning",
  "account",
  "admin",
  "billing",
  "bookmarks",
  "cbt",
  "contact",
  // CUET UG has its own route tree (/cuet/...), outside TRACKS.
  "cuet",
  "dashboard",
  // Cross-exam hubs: every entrance exam, and practice across exams.
  "exams",
  // Invite friends (referrals) and invite links /r/CODE/.
  "invite",
  "leaderboard",
  "login",
  "mistakes",
  "onboarding",
  "pay",
  "plan",
  "practice",
  "pricing",
  "privacy",
  "progress",
  "questions",
  "r",
  "refund-policy",
  "reset-password",
  "resources",
  "results",
  "review",
  "signup",
  "study-plans",
  "terms",
  "tests",
]);

/**
 * Top-level routes that are one page with nothing under them: a deeper path is a not-found page. (CUET question URLs
 * such as /questions/<slug>/ come from the API's generic question path but have no page yet.)
 */
const SINGLE_PAGE_ROOTS = new Set(["exams", "questions"]);

/**
 * False when a path cannot be a page: an unknown first segment, an unknown subject under a track, a malformed PYQ year
 * or a deeper path than the route has. Only the URL's shape is checked (no data): chapters, question slugs and papers
 * are left to the page, which knows which exist.
 *
 * Why: with streamed rendering the 200 status is sent before a page can call notFound(), so these URLs answered
 * "200 Page not found" (soft 404s in Google's eyes). The proxy sends them to a real 404 instead.
 */
export function isPossiblePath(pathname: string): boolean {
  const s = pathname.split("/").filter(Boolean);
  if (s.length === 0) return true;
  const [root, second, third, fourth] = s;
  if (STATIC_ROOTS.has(root!)) return !SINGLE_PAGE_ROOTS.has(root!) || s.length === 1;
  if (!isTrack(root!)) return false;
  if (s.length === 1) return true;
  if (second === "chapter-weightage" || second === "mock-tests") return s.length === 2;
  if (second === "questions") return s.length === 3;
  if (second === "pyq") {
    if (s.length === 2) return true;
    if (!/^\d{4}$/.test(third!)) return false;
    return s.length === 3 || (s.length === 4 && !!fourth);
  }
  if (!(TRACK_INFO[root].subjects as string[]).includes(second!)) return false;
  return s.length <= 3;
}
