/**
 * TabbyPrep's own promotions: the words, the colour of their fire, and which one a space gets. Every line must be true of
 * what the API enforces (docs/FEATURE_GATING.md). Numbers and prices are never written here: they are passed in live.
 * The choice uses the page address and a per-session counter, nothing about the person.
 */
import type { PlacementId } from "@/lib/ads/policy";

export type CampaignId =
  | "save"
  | "player_one"
  | "burning"
  | "mock_tests"
  | "study_plan"
  | "diagnostic"
  | "ad_free"
  | "library"
  | "patterns"
  | "mistakes";

export type Colour = "ember" | "blaze" | "frost" | "toxic" | "gold" | "violet";
export type SpriteName = "disk" | "star" | "flame" | "heart" | "flag" | "target" | "off" | "dice" | "repeat" | "swords";
/** `signup` asks for a free account (opens the sign-in window); `plus` goes to pricing. */
export type Kind = "signup" | "plus";
/** Where a promotion sits: in the page, down either side, or stuck to the bottom of a narrow screen. */
export type Slot = "inline" | "left" | "right" | "dock";

export type Campaign = {
  id: CampaignId;
  kind: Kind;
  /** The headline, one short line per entry. `{n}` is the free papers a month. */
  shout: [string, string];
  body: string;
  cta: string;
  fire: Colour;
  sprite: SpriteName;
};

const c = (id: CampaignId, kind: Kind, shout: [string, string], body: string, cta: string, fire: Colour, sprite: SpriteName): Campaign => ({
  id,
  kind,
  shout,
  body,
  cta,
  fire,
  sprite,
});

export const CAMPAIGNS: Record<CampaignId, Campaign> = {
  save: c("save", "signup", ["Don't lose", "your streak"], "A free account keeps every answer, bookmark and streak.", "Save it free", "blaze", "flame"),
  player_one: c("player_one", "signup", ["Player one,", "press start"], "Daily goal, bookmarks and history on every device. Free.", "Create account", "frost", "star"),
  burning: c("burning", "signup", ["Your answers", "are burning"], "Close this tab and they're gone. A free account keeps them.", "Save my answers", "ember", "disk"),

  mock_tests: c("mock_tests", "plus", ["{n} papers.", "Then what?"], "Free gives you {n} full papers a month. Plus gives you every one, in the CBT.", "Unlock all papers", "ember", "heart"),
  study_plan: c("study_plan", "plus", ["Stop", "guessing"], "A day-by-day plan from your own diagnostic, weakest chapters first.", "Get my plan", "toxic", "flag"),
  diagnostic: c("diagnostic", "plus", ["Find the", "leak"], "Where are your marks going? Plus opens the report for every chapter.", "Show me", "gold", "target"),
  ad_free: c("ad_free", "plus", ["Sick of", "these?"], "Fair. Plus turns off every ad, this one included.", "Go ad-free", "violet", "off"),
  library: c("library", "plus", ["Same trick,", "new numbers"], "Every version of every library problem, until it sticks.", "Unlock versions", "frost", "dice"),
  patterns: c("patterns", "plus", ["They", "repeat"], "The JEE Main question patterns that keep coming back, chapter by chapter.", "See which", "blaze", "repeat"),
  mistakes: c("mistakes", "plus", ["Lost once?", "Rematch"], "The mistake notebook collects what you missed, ready to try again.", "Start the rematch", "ember", "swords"),
};

/** A promotion with its live numbers in. */
export function fill(campaign: Campaign, freePapers: number): Campaign {
  const f = (s: string) => s.replace("{n}", String(freePapers));
  return { ...campaign, shout: [f(campaign.shout[0]), f(campaign.shout[1])], body: f(campaign.body) };
}

export type Context = {
  path: string;
  slot: Slot;
  /** The ad placement an inline card stands in for. */
  placement?: PlacementId;
  visitor: boolean;
  /** Plus can be bought right now. */
  plus: boolean;
  /** Full papers can be promoted: the feature is on and the free allowance is known. */
  papers: boolean;
};

const SIGNUP: CampaignId[] = ["save", "player_one", "burning"];
const PLUS: CampaignId[] = ["mock_tests", "study_plan", "diagnostic", "patterns", "mistakes", "library", "ad_free"];

/** CUET has its own papers and syllabus: only what Plus truly adds there (docs/CUET_UG.md). */
const CUET_PLUS: CampaignId[] = ["mistakes", "ad_free"];

/** The page's own Plus promotions, best first. */
function fitting(path: string, placement: PlacementId | undefined): CampaignId[] {
  // Home already promotes papers, patterns and the plan in its Accelerated Learning card.
  if (placement === "dashboard-bottom") return ["ad_free", "library", "mistakes"];
  if (/^\/(jee|neet)\/(mock-tests|pyq)\//.test(path)) return ["mock_tests"];
  if (path.startsWith("/study-plans/")) return ["study_plan", "diagnostic"];
  if (path.startsWith("/progress/")) return ["diagnostic", "study_plan"];
  if (/^\/(review|bookmarks|mistakes)\//.test(path)) return ["mistakes", "study_plan"];
  if (path === "/practice/") return ["library"];
  if (/\/questions\//.test(path)) return ["patterns", "mistakes"];
  if (/^\/jee\/[^/]+\/[^/]+\//.test(path)) return ["patterns", "library"];
  return [];
}

/**
 * What a space may show, the preferred ones marked `lead`. A visitor is mostly asked for an account (left side, in the
 * page and along the bottom) and shown Plus on the right; a signed-in free student sees Plus everywhere.
 */
export function campaignsFor({ path, slot, placement, visitor, plus, papers }: Context): (Campaign & { lead: boolean })[] {
  const p = path.endsWith("/") ? path : `${path}/`;
  const wantsAccount = visitor && slot !== "right";
  const lead = new Set<CampaignId>(wantsAccount ? SIGNUP : fitting(p, placement));
  let ids: CampaignId[];
  if (wantsAccount) ids = [...SIGNUP];
  else if (placement === "dashboard-bottom") ids = ["ad_free", "library", "mistakes"];
  else ids = [...lead, ...PLUS.filter((x) => !lead.has(x))];
  return ids
    .filter((id) => CAMPAIGNS[id].kind === "signup" || plus)
    .filter((id) => (papers || id !== "mock_tests") && !(p.startsWith("/neet/") && id === "patterns"))
    .filter((id) => !p.includes("/cuet/") || CAMPAIGNS[id].kind === "signup" || CUET_PLUS.includes(id))
    .map((id) => ({ ...CAMPAIGNS[id], lead: lead.has(id) }));
}

/**
 * Rotates with the turn counter, never repeats the one just shown and never one already on the page. A page's own
 * promotions win two turns in three.
 */
export function pickCampaign<T extends { id: CampaignId; lead: boolean }>(list: T[], turn: number, last: CampaignId | null, taken: ReadonlySet<CampaignId> = new Set()): T | null {
  const free = list.filter((x) => !taken.has(x.id));
  if (free.length === 0) return null;
  const leads = free.filter((x) => x.lead);
  const others = free.filter((x) => !x.lead);
  const pool = leads.length && (turn % 3 !== 2 || !others.length) ? leads : others.length ? others : free;
  const usable = pool.filter((x) => x.id !== last);
  const from = usable.length ? usable : free.filter((x) => x.id !== last);
  return from.length ? from[turn % from.length]! : free[0]!;
}
