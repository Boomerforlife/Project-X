/**
 * Lines and eligibility rules for the occasional cat cameo (see CatCameo.tsx).
 * Pure functions only, so the rules can be unit-tested.
 */

export const CAMEO_LINES = {
  wisdom: [
    "The secret is showing up, even on days you don't feel like it.",
    "A little progress every day adds up.",
    "A difficult question isn't an impossible one.",
    "Your mistakes are part of your preparation.",
    "Focus on what you can solve today.",
  ],
  funny: [
    "I've been supervising your studying. You're welcome.",
    "The syllabus is big. So is my confidence in you.",
    "Even I need a break sometimes.",
    "Psst. Hydration check.",
    "The cat has calculated that you deserve a break.",
  ],
  motivation: ["One question at a time.", "Don't let one bad mock define you.", "Stay curious. Stay consistent."],
} as const;

export const ALL_CAMEO_LINES: readonly string[] = [
  ...CAMEO_LINES.wisdom,
  ...CAMEO_LINES.funny,
  ...CAMEO_LINES.motivation,
];

/** Pick a random line that differs from `last` (when there is more than one line). `rand` is injectable for tests. */
export function pickCameoLine(last: string | null, rand: () => number = Math.random): string {
  const pool = ALL_CAMEO_LINES.filter((l) => l !== last);
  const list = pool.length > 0 ? pool : ALL_CAMEO_LINES;
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
}

const DENY_PREFIXES = [
  "/practice",
  "/tests",
  "/test",
  "/cbt",
  "/exam",
  "/results",
  "/plan",
  "/pricing",
  "/checkout",
  "/billing",
  "/pay",
  "/onboarding",
  "/login",
  "/signup",
  "/admin",
  "/account",
  "/api",
  "/refund-policy",
  "/privacy",
  "/terms",
  "/contact",
];

const ALLOW_EXACT = ["/", "/dashboard", "/progress", "/bookmarks", "/mistakes", "/review", "/leaderboard", "/study-plans", "/about"];

function hasPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * Calm browsing pages only: home/dashboard, landing, exam hub/subject/chapter listings, PYQ hub and year pages,
 * progress, notebook lists, guides. Never practice, tests/CBT, results, plan, billing, auth, admin or question pages.
 */
export function isCameoRouteAllowed(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (DENY_PREFIXES.some((p) => hasPrefix(path, p))) return false;
  if (ALLOW_EXACT.includes(path)) return true;
  if (hasPrefix(path, "/resources")) return true;
  const seg = path.split("/").filter(Boolean);
  if ((seg[0] === "jee" || seg[0] === "neet") && seg.length <= 3) {
    // /jee, /jee/pyq, /jee/pyq/2025, /jee/physics, /jee/physics/electrostatics (never /jee/questions/*)
    return seg[1] !== "questions";
  }
  return false;
}
