/**
 * Site visit counting for the admin overview (signed-in counts alone hide how many people arrive). Counted in the browser
 * and sent through the privacy-light counters in `@/lib/analytics`: no user id, no IP, no cookie, nothing that identifies
 * a person or a device reaches the server, only "one more visit to this section today".
 *
 * - page_view: every page shown (first load and each client-side navigation).
 * - visit: the first page after 30 minutes without one in this browser (the usual web-analytics session rule).
 * - new_visitor: the first visit this browser has ever made (a local flag; cleared site data counts as new again).
 *
 * The only things kept in the browser are two values in localStorage: the time of the last page and a "seen before"
 * flag. Neither is sent anywhere. Admin pages and known bots are not counted.
 */

export const VISIT_GAP_MS = 30 * 60_000;
const LAST = "tp-last-page-at";
const SEEN = "tp-seen";

/** Fixed list of sections a page can count under (the counters accept short codes only). */
const SECTIONS = new Set([
  "jee",
  "neet",
  "cuet",
  "exams",
  "questions",
  "study-plans",
  "pricing",
  "resources",
  "about",
  "accelerated-learning",
  "dashboard",
  "practice",
  "plan",
  "tests",
  "cbt",
  "results",
  "progress",
  "mistakes",
  "bookmarks",
  "review",
  "login",
  "signup",
  "onboarding",
  "account",
]);

/** The site section a path belongs to: its first segment when listed, "home" for /, otherwise "other". */
export function sectionOf(pathname: string): string {
  const first = pathname.split("/").filter(Boolean)[0] ?? "";
  if (!first) return "home";
  return SECTIONS.has(first) ? first.replace(/-/g, "_") : "other";
}

const BOT = /bot|crawl|spider|slurp|bingpreview|lighthouse|headless|pagespeed|preview|facebookexternalhit|embedly|whatsapp|telegram/i;

export function isBot(ua: string, webdriver: boolean): boolean {
  return webdriver || BOT.test(ua);
}

/** Pages that are never counted (staff tools). */
export function excluded(pathname: string): boolean {
  return /^\/admin(\/|$)/.test(pathname);
}

export type Store = { get(k: string): string | null; set(k: string, v: string): void };

/**
 * Record one page shown at `now` and say which counters it adds to. Pure apart from the given store, so it can be tested.
 * A broken or unavailable store counts every page as a new visit rather than failing.
 */
export function onPage(store: Store, now: number): { visit: boolean; newVisitor: boolean } {
  let last = NaN;
  let seen = false;
  try {
    last = Number(store.get(LAST));
    seen = store.get(SEEN) === "1";
  } catch {
    /* treat as a fresh browser */
  }
  const visit = !Number.isFinite(last) || last <= 0 || now - last >= VISIT_GAP_MS || now < last;
  try {
    store.set(LAST, String(now));
    if (!seen) store.set(SEEN, "1");
  } catch {
    /* storage full or blocked: counts stay approximate */
  }
  return { visit, newVisitor: visit && !seen };
}
