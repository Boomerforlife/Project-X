import type { IconName } from "@/components/ui/Icon";
import { COPY } from "@/lib/copy";
import { TRACKS, TRACK_INFO, type Track } from "@/lib/exams";
import { DATA_SOURCE } from "@/lib/site";

/**
 * One navigation for the whole site (UX audit 2026-11-28, section E). The header picks items by auth state, not by
 * route: signing in changes what is personalised, never where things live or what they are called.
 *
 * Visitors: Entrance exams ▾ · Practice · Study plans · Pricing. The exams menu lists every exam section that has
 *           published questions (JEE, NEET) plus CUET UG, and ends with the all-exams page (/exams/); Practice is the
 *           cross-exam practice hub (/questions/). Neither favours one exam.
 * Signed in: Home · Practice · PYQs · Notebook · Progress, scoped to the student's own exam (Study plan and Account &
 *           billing sit in the avatar menu; the exam switcher changes the exam).
 */
/** `guest`: shown while the session loads and to visitors, so crawlers and visitors get the same exam-neutral links. */
export type Audience = "guest" | "signedOut" | "signedIn";

export type NavItem = {
  id: string;
  href: string;
  label: string;
  /** Path prefixes that light this item up; the most specific match across the nav wins. */
  match: readonly string[];
  audience: Audience;
  /** `/jee/...` links follow the signed-in student's exam track (`/neet/...` for NEET students). */
  trackScoped?: boolean;
  /** Renders as the exam-sections menu (`examSections`) instead of a single link. */
  examsMenu?: boolean;
  icon: IconName;
};

export const NAV: readonly NavItem[] = [
  { id: "home", href: "/dashboard/", label: COPY.home, match: ["/dashboard", "/plan"], audience: "signedIn", icon: "home" },
  { id: "exams", href: "/exams/", label: "Entrance exams", match: [...TRACKS.map((t) => `/${t}`), "/cuet", "/exams", "/practice", "/tests", "/cbt"], audience: "guest", examsMenu: true, icon: "target" },
  { id: "all-practice", href: "/questions/", label: COPY.practice, match: ["/questions"], audience: "guest", icon: "grid" },
  { id: "practice", href: "/jee/", label: COPY.practice, match: ["/jee", "/practice"], audience: "signedIn", trackScoped: true, icon: "target" },
  { id: "pyqs", href: "/jee/pyq/", label: COPY.pyqs, match: ["/jee/pyq", "/neet/pyq", "/tests", "/cbt"], audience: "signedIn", trackScoped: true, icon: "layers" },
  { id: "notebook", href: "/mistakes/", label: COPY.notebook, match: ["/mistakes", "/bookmarks", "/review"], audience: "signedIn", icon: "book" },
  { id: "progress", href: "/progress/", label: COPY.progress, match: ["/progress", "/leaderboard", "/results"], audience: "signedIn", icon: "chart" },
  { id: "plans", href: "/study-plans/", label: COPY.studyPlans, match: ["/study-plans"], audience: "signedOut", icon: "list" },
  { id: "pricing", href: "/pricing/", label: COPY.pricing, match: ["/pricing"], audience: "signedOut", icon: "zap" },
];

/**
 * Extra destinations in the signed-in avatar menu (desktop) and the phone menu, listed after Study plan. They are not
 * tabs: the signed-in bar keeps its five items.
 */
export const ACCOUNT_MENU_EXTRAS: readonly { href: string; label: string; icon: IconName }[] = [{ href: "/dashboard/cuet/", label: "CUET UG", icon: "grid" }];

export type AuthView = "loading" | "signedOut" | "signedIn";

/**
 * Items for an auth state. While the session is still loading only the exams menu renders: it is true for everyone,
 * and its links (every live exam's chapters and past papers) are in the server HTML for crawlers.
 */
export function navItems(view: AuthView, opts: { track?: Track } = {}): NavItem[] {
  const track = opts.track ?? "jee";
  return NAV.filter((n) => (n.audience === "guest" ? view !== "signedIn" : n.audience === view))
    .map((n) => (n.trackScoped && track !== "jee" ? { ...n, href: n.href.replace(/^\/jee\//, `/${track}/`), match: n.match.map((m) => m.replace(/^\/jee/, `/${track}`)) } : n));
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
