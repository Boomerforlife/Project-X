import type { IconName } from "@/components/ui/Icon";
import { COPY } from "@/lib/copy";
import { TRACKS, TRACK_INFO, type Track } from "@/lib/exams";
import { DATA_SOURCE } from "@/lib/site";

/**
 * One navigation for the whole site (UX audit 2026-11-28, section E). The header picks items by auth state, not by
 * route: signing in changes what is personalised, never where things live or what they are called.
 *
 * Visitors: Entrance exams ▾ · Practice · Accelerated Learning · Pricing. The exams menu lists every exam section that has
 *           published questions (JEE, NEET) plus CUET UG, and ends with the all-exams page (/exams/); Practice is the
 *           cross-exam practice hub (/questions/). Neither favours one exam.
 * Signed in: Home · Practice · PYQs · Accelerated Learning · Notebook · Progress, scoped to the student's own exam
 *           (Account & billing sits in the avatar menu; the exam switcher changes the exam). The desktop bar stops there:
 *           the leaderboard is reached from the level mark, the avatar menu and Progress. The phone tab bar keeps five:
 *           Accelerated Learning is reached there from the menu and Home, the leaderboard from the header's level mark,
 *           the menu and Progress.
 *
 * The study plan is part of Accelerated Learning: /plan/ and /study-plans/ keep their URLs and light up that item.
 * Accelerated Learning's papers and notebook are JEE Main, so CUET UG students do not get the item; their plan stays in
 * the avatar menu and on their dashboard.
 */
/** `guest`: shown while the session loads and to visitors, so crawlers and visitors get the same exam-neutral links. */
export type Audience = "guest" | "signedOut" | "signedIn";

export type NavItem = {
  id: string;
  href: string;
  label: string;
  /** Shorter label for the crowded signed-in desktop header; `label` stays the accessible name. */
  short?: string;
  /** Path prefixes that light this item up; the most specific match across the nav wins. */
  match: readonly string[];
  audience: Audience;
  /** `/jee/...` links follow the signed-in student's exam track (`/neet/...` for NEET students). */
  trackScoped?: boolean;
  /** Renders as the exam-sections menu (`examSections`) instead of a single link. */
  examsMenu?: boolean;
  /** Header only: not one of the phone's five bottom tabs. */
  desktopOnly?: boolean;
  /** Never in the desktop bar: reached from the level mark, the account menus and Progress. */
  menuOnly?: boolean;
  icon: IconName;
};

/** Accelerated Learning and the study plan that is part of it. */
const ACCELERATED_MATCH = ["/accelerated-learning", "/plan", "/study-plans"] as const;

export const NAV: readonly NavItem[] = [
  { id: "home", href: "/dashboard/", label: COPY.home, match: ["/dashboard"], audience: "signedIn", icon: "home" },
  { id: "exams", href: "/exams/", label: "Entrance exams", match: [...TRACKS.map((t) => `/${t}`), "/cuet", "/exams", "/practice", "/tests", "/cbt"], audience: "guest", examsMenu: true, icon: "target" },
  { id: "all-practice", href: "/questions/", label: COPY.practice, match: ["/questions"], audience: "guest", icon: "grid" },
  { id: "practice", href: "/jee/", label: COPY.practice, match: ["/jee", "/practice"], audience: "signedIn", trackScoped: true, icon: "target" },
  { id: "pyqs", href: "/jee/pyq/", label: COPY.pyqs, match: ["/jee/pyq", "/neet/pyq", "/tests", "/cbt"], audience: "signedIn", trackScoped: true, icon: "layers" },
  { id: "accelerated", href: "/accelerated-learning/", label: COPY.accelerated, short: "Accelerated", match: ACCELERATED_MATCH, audience: "signedIn", desktopOnly: true, icon: "zap" },
  { id: "notebook", href: "/mistakes/", label: COPY.notebook, match: ["/mistakes", "/bookmarks", "/review"], audience: "signedIn", icon: "book" },
  { id: "progress", href: "/progress/", label: COPY.progress, match: ["/progress", "/results"], audience: "signedIn", icon: "chart" },
  { id: "leaderboard", href: "/leaderboard/", label: COPY.leaderboard, match: ["/leaderboard"], audience: "signedIn", desktopOnly: true, menuOnly: true, icon: "trophy" },
  { id: "accelerated", href: "/accelerated-learning/", label: COPY.accelerated, match: ACCELERATED_MATCH, audience: "signedOut", icon: "zap" },
  { id: "pricing", href: "/pricing/", label: COPY.pricing, match: ["/pricing"], audience: "signedOut", icon: "zap" },
];

/** The signed-in student's exam section: a JEE/NEET track, or CUET UG (its own pages, chosen in the exam switcher). */
export type NavTrack = Track | "cuet";

/**
 * The same five signed-in tabs for a CUET UG student, pointed at the CUET app: Home is the CUET dashboard, whose
 * Review section is the CUET notebook (kept apart from JEE/NEET's) and whose weak units and recent sessions are its
 * progress.
 */
const CUET_TABS: Record<string, Pick<NavItem, "href" | "match">> = {
  home: { href: "/dashboard/cuet/", match: ["/dashboard/cuet", "/plan", "/study-plans"] },
  practice: { href: "/cuet/", match: ["/cuet", "/practice/session/cuet"] },
  pyqs: { href: "/cuet/past-papers/", match: ["/cuet/past-papers", "/cuet/mock-tests", "/cbt/cuet", "/results/cuet"] },
  notebook: { href: "/dashboard/cuet/#review", match: [] },
  progress: { href: "/dashboard/cuet/#progress", match: [] },
};

export type AuthView = "loading" | "signedOut" | "signedIn";

/**
 * Items for an auth state. While the session is still loading only the exams menu renders: it is true for everyone,
 * and its links (every live exam's chapters and past papers) are in the server HTML for crawlers.
 */
export function navItems(view: AuthView, opts: { track?: NavTrack } = {}): NavItem[] {
  const track = opts.track ?? "jee";
  const items = NAV.filter((n) => (n.audience === "guest" ? view !== "signedIn" : n.audience === view));
  if (track === "cuet") return items.filter((n) => !(n.id === "accelerated" && n.audience === "signedIn")).map((n) => (n.audience === "signedIn" && CUET_TABS[n.id] ? { ...n, ...CUET_TABS[n.id] } : n));
  return items
    .map((n) => (n.trackScoped && track !== "jee" ? { ...n, href: n.href.replace(/^\/jee\//, `/${track}/`), match: n.match.map((m) => m.replace(/^\/jee/, `/${track}`)) } : n));
}

/**
 * The phone's bottom tabs. Pages without a tab of their own light the tab that links to them: the leaderboard lights
 * Progress, Accelerated Learning and the study plan light Home.
 */
export function tabItems(track: NavTrack): NavItem[] {
  const extra: Record<string, readonly string[]> = { progress: ["/leaderboard"], home: track === "cuet" ? [] : ACCELERATED_MATCH };
  return navItems("signedIn", { track })
    .filter((n) => !n.desktopOnly)
    .map((n) => (extra[n.id] ? { ...n, match: [...n.match, ...extra[n.id]!] } : n));
}

/** `id` is the section's URL root (`/jee/` → "jee"). */
export type ExamSection = { id: string; name: string; note: string; links: { href: string; label: string }[] };

/** The link that closes the exams menu: every exam on one page. */
export const ALL_EXAMS_LINK = { href: "/exams/", label: "All entrance exams" } as const;

/** CUET UG's pages read the real API only (no fixtures), so its section is listed only then. */
const CUET_LIVE = DATA_SOURCE === "api";

const CUET_SECTION: ExamSection = {
  id: "cuet",
  name: "CUET UG",
  note: "Central universities · languages, domain subjects, General Aptitude",
  links: [
    { href: "/cuet/", label: "Subjects and syllabus" },
    { href: "/cuet/past-papers/", label: "Previous year papers" },
  ],
};

/** What each exam section is for, in a few words. A track without a line here shows its subjects instead. */
const SECTION_NOTE: Partial<Record<Track, string>> = {
  jee: "Engineering · Physics, Chemistry, Mathematics",
  neet: "Medical · Physics, Chemistry, Biology",
};

/**
 * The exam sections for the "Entrance exams" menu, in `TRACKS` order. `hidden` holds the section roots the layout hides
 * because they have no published questions yet (`/neet/` before NEET went live), so a new exam appears on its own once
 * it has content.
 */
export function examSections(hidden: readonly string[] = [], opts: { cuet?: boolean } = {}): ExamSection[] {
  const tracks = TRACKS.filter((t) => !hidden.includes(`/${t}/`)).map((t): ExamSection => ({
    id: t,
    name: TRACK_INFO[t].name,
    note: SECTION_NOTE[t] ?? TRACK_INFO[t].subjects.map((s) => s[0]!.toUpperCase() + s.slice(1)).join(", "),
    links: [
      { href: `/${t}/`, label: "Chapter practice" },
      { href: `/${t}/pyq/`, label: "Previous year papers" },
    ],
  }));
  return (opts.cuet ?? CUET_LIVE) && !hidden.includes("/cuet/") ? [...tracks, CUET_SECTION] : tracks;
}

export function isActive(pathname: string, match: readonly string[], nav: readonly NavItem[] = NAV) {
  // Most specific match wins: "/jee/pyq" should not also light up "Practice".
  const hit = nav
    .flatMap((n) => n.match.map((m) => ({ m, href: n.href })))
    .filter(({ m }) => pathname === m || pathname.startsWith(m + "/"))
    .sort((a, b) => b.m.length - a.m.length)[0];
  return hit ? match.includes(hit.m) : false;
}
