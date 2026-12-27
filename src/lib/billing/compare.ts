/**
 * Free vs Plus comparison for /pricing/. Every row is either enforced by the API today (see
 * apps/api/src/entitlements/policy.ts, problems/access.ts, billing quota, plans routes) or hidden.
 *
 * Rules (CLAUDE.md §2.4, §18.5: no invented capabilities):
 *  - Numbers for Free come from the server (`GET /entitlements` anonymous view, `GET /billing/plans`), never hardcoded.
 *  - A row whose feature is not visible in this build (papers flag, ads off) is left out instead of promised.
 *  - Plus limits mirror `planLimits("PLUS")` in the API policy: 30-day plans, 120 minutes a day, no variant cap.
 */
import type { Entitlements } from "@projectx/contracts";

/** "yes" = included, "no" = not included, "limited" = included with a cap (the text says which). */
export type Cell = { kind: "yes" | "no" | "limited"; text: string };
/** `highlight`: the one-line benefit shown on the Plus card (only rows where Plus adds something). */
export type CompareRow = { feature: string; detail?: string; free: Cell; plus: Cell; highlight?: string };
export type CompareGroup = { title: string; rows: CompareRow[] };

export type CompareInput = {
  /** Anonymous entitlements (free-tier limits). Null when the API could not be reached: capped rows are then omitted. */
  free: Entitlements | null;
  /** Free full papers a month (`GET /billing/plans` → free.full_papers_per_month). */
  freeFullPapersPerMonth: number | null;
  /** Full papers / CBT are reachable in this web build (NEXT_PUBLIC_FEATURE_PAPERS). */
  papersVisible: boolean;
  /** Display ads can actually run in this build (NEXT_PUBLIC_ADS not off and units configured). */
  adsLive: boolean;
  /** An ad publisher is configured, so Free is ad-supported (owner decision 2026-11-20: show "No ads" as a Plus benefit). */
  adsPlanned?: boolean;
  /** Predicted practice papers that are published (0 total = row hidden). */
  predicted?: { free: number; total: number };
  /** Recurring question patterns that are published (0 total = row hidden). */
  patterns?: { total: number };
  /** Published solutions carry alternatives / shortcuts / common mistakes (Plus-only extras). Off until content has them. */
  solutionExtras?: boolean;
};

const yes = (text = "Included"): Cell => ({ kind: "yes", text });
const no = (text = "Not included"): Cell => ({ kind: "no", text });
const limited = (text: string): Cell => ({ kind: "limited", text });

/** Plus plan-builder limits (API: planLimits("PLUS")). */
export const PLUS_PLAN_MAX_DAYS = 30;
export const PLUS_PLAN_MAX_DAILY_MINUTES = 120;

export function compareGroups(i: CompareInput): CompareGroup[] {
  const lim = i.free?.limits;
  const practice: CompareRow[] = [
    { feature: "Practice questions", detail: "Chapter, subject and mixed sets", free: yes("Unlimited"), plus: yes("Unlimited") },
    // Previous-year questions carry the official answer key; written step-by-step solutions exist only for some questions
    // (2026-11-21: none of the indexed PYQs has one yet), so the row promises answers and "solutions where written".
    { feature: "Answers and solutions", detail: "Official answer key on previous-year questions; step-by-step solutions where written", free: yes(), plus: yes() },
  ];
  // The API strips these for free users, but no published solution has them yet (2026-11-20), so the row stays off
  // until content does; switch `solutionExtras` on then.
  if (i.solutionExtras) {
    practice.push({
      feature: "Solution extras",
      detail: "Alternative methods, shortcuts and common mistakes",
      free: no(),
      plus: yes(),
      highlight: "Alternative methods, shortcuts and common mistakes in solutions",
    });
  }
  if (lim && lim.variants_per_problem !== null) {
    practice.push({
      feature: "Problem library versions",
      detail: "Fresh numbers for the same problem, to practise it again",
      free: limited(`${lim.variants_per_problem} per problem`),
      plus: yes("Every version"),
      highlight: "Every version of each library problem",
    });
  }

  const planning: CompareRow[] = [];
  planning.push({
    feature: "Study plan",
    detail: "Built from your own diagnostic and practice results, weakest chapters first",
    free: no(),
    plus: yes("1 week, 2 weeks or 1 month"),
    highlight: "A 1-week, 2-week or 1-month study plan built from your own results",
  });
  planning.push({
    feature: "Diagnostic report",
    free: limited("Subject summary + top 3 focus chapters"),
    plus: yes("Every chapter"),
    highlight: "The full diagnostic report, chapter by chapter",
  });

  const exams: CompareRow[] = [];
  if (i.papersVisible) {
    exams.push({
      feature: "Full previous-year papers",
      detail: "In the exam-style CBT, as a timed test, or untimed",
      free: i.freeFullPapersPerMonth !== null ? limited(`${i.freeFullPapersPerMonth} a month`) : limited("Monthly limit"),
      plus: yes("Unlimited"),
      highlight: "Unlimited full papers, in the CBT or timed",
    });
    exams.push({
      feature: "Paper analysis",
      detail: "Chapter-by-chapter marks, time per question, comparison with your last attempt",
      free: limited("Score and subject totals"),
      plus: yes(),
      highlight: "Marks by chapter and time per question after every paper",
    });
  }

  if (i.papersVisible && i.predicted?.total) {
    const { free, total } = i.predicted;
    exams.push({
      feature: "Predicted practice papers",
      detail: "Original full-length JEE Main 2027 practice papers. Not official papers",
      free: limited(`${free} of ${total}`),
      plus: yes(`All ${total}`),
      highlight: `All ${total} JEE Main predicted practice papers`,
    });
  }
  if (i.patterns?.total) {
    // Wholly Plus: the Free column says what stays visible.
    practice.push({
      feature: "Most Repeated Question Notebook",
      detail: "JEE Main question types that keep coming back, chapter by chapter",
      free: limited("Pattern names and counts"),
      plus: yes("Every pattern"),
      highlight: "Every pattern in the Most Repeated Question Notebook",
    });
  }

  const tracking: CompareRow[] = [
    { feature: "Bookmarks and review list", free: yes(), plus: yes() },
    {
      feature: "Mistake notebook",
      detail: "Wrong answers are saved for everyone; opening and reattempting them needs Plus",
      free: no(),
      plus: yes(),
      highlight: "Mistake notebook: reattempt every question you got wrong",
    },
    { feature: "Progress, streaks and history", free: yes(), plus: yes() },
  ];
  if (i.adsLive || i.adsPlanned) {
    tracking.push({ feature: "Ads", detail: "Never inside questions, tests or the CBT", free: limited("Ad-supported"), plus: yes("No ads"), highlight: "No ads, anywhere" });
  }

  return [
    { title: "Practice", rows: practice },
    { title: "Planning", rows: planning },
    ...(exams.length ? [{ title: "Exam practice", rows: exams }] : []),
    { title: "Tracking", rows: tracking },
  ];
}

/** Strongest reason to upgrade first; rows not named here follow in table order. */
const HIGHLIGHT_ORDER = ["Study plan", "Full previous-year papers", "Predicted practice papers", "Most Repeated Question Notebook", "Mistake notebook", "Paper analysis", "Diagnostic report"];

/** The "what Plus adds" list for the Plus card. */
export function plusHighlights(groups: CompareGroup[]): string[] {
  const at = (r: CompareRow) => (HIGHLIGHT_ORDER.indexOf(r.feature) + 1 || HIGHLIGHT_ORDER.length + 1);
  return groups
    .flatMap((g) => g.rows)
    .sort((a, b) => at(a) - at(b))
    .flatMap((r) => (r.highlight ? [r.highlight] : []));
}
