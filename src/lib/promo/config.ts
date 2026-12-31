/**
 * Every timing and frequency number for the sign-in prompts, and the timing experiment. Change them here, or per build
 * with NEXT_PUBLIC_PROMO_POLICY (JSON, times in seconds), e.g.
 *   {"reminderEverySec":60,"arms":{"standard":{"weight":100},"late":{"weight":0},"control":{"weight":0}}}
 *
 * Two kinds of ask. A *prompt* is a small card or banner that covers nothing that matters. A *gate* is the whole sign-in
 * window put in the way at a natural break: after pressing "Next question", or a few pages into browsing. It never opens
 * mid-question, and never on the page a visitor lands on (search engines mark that down, and they should).
 *
 * The experiment: each browser session draws one arm. `standard` has prompts and gates, `gentle` prompts only,
 * `control` neither (feature buttons that need an account still open the window). Comparing standard with gentle shows
 * what the gates buy in accounts and cost in questions answered. The arm lives in session storage with the rest of the
 * prompt state: nothing identifies a person, and it ends with the tab.
 */

export type Arm = "standard" | "gentle" | "control";

export type ArmConfig = {
  /** Share of sessions, relative to the other arms. */
  weight: number;
  /** Active time before the card that follows a first answered question. Ignored for `control`. */
  afterQuestionMs: number;
  /** Active time before the banner shown to someone who is only browsing. */
  browsingMs: number;
  /** Whether this arm gets the window put in its way. */
  gates: boolean;
};

export type GateConfig = {
  /** The first "Next question" that opens the window is the one after this many answers… */
  firstAnswer: number;
  /** …and then after this many more each time. */
  everyAnswers: number;
  /** While only browsing: not before this many pages and this much active time. */
  firstPage: number;
  browsingMs: number;
  /** Active time before browsing opens it again. */
  pageGapMs: number;
  /** Never two closer than this. */
  minGapMs: number;
  maxPerSession: number;
};

export type PromoConfig = {
  gate: GateConfig;
  arms: Record<Arm, ArmConfig>;
  /** Active time between a dismissal and the next reminder. */
  reminderEveryMs: number;
  maxReminders: number;
  /** An ignored prompt leaves by itself after this long on screen, and counts as dismissed. */
  promptVisibleMs: number;
  /** No pointer, key or scroll for this long = not active; the clock stops. */
  idleAfterMs: number;
};

export const DEFAULT_PROMO: PromoConfig = {
  arms: {
    standard: { weight: 80, afterQuestionMs: 20_000, browsingMs: 30_000, gates: true },
    gentle: { weight: 10, afterQuestionMs: 20_000, browsingMs: 30_000, gates: false },
    control: { weight: 10, afterQuestionMs: 20_000, browsingMs: 30_000, gates: false },
  },
  gate: { firstAnswer: 2, everyAnswers: 3, firstPage: 3, browsingMs: 45_000, pageGapMs: 5 * 60_000, minGapMs: 30_000, maxPerSession: 4 },
  reminderEveryMs: 4 * 60_000,
  maxReminders: 3,
  promptVisibleMs: 60_000,
  idleAfterMs: 60_000,
};

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Merge the JSON override into the defaults, clamped. Three reminders is the ceiling whatever the override says. */
export function resolvePromo(json: string): PromoConfig {
  if (!json) return DEFAULT_PROMO;
  let o: Record<string, unknown>;
  try {
    o = obj(JSON.parse(json));
  } catch {
    return DEFAULT_PROMO;
  }
  const d = DEFAULT_PROMO;
  const ms = (v: unknown, fallback: number) => num(v, 5, 86_400, fallback / 1000) * 1000;
  const arm = (name: Arm): ArmConfig => {
    const a = obj(obj(o.arms)[name]);
    return {
      weight: num(a.weight, 0, 100, d.arms[name].weight),
      afterQuestionMs: ms(a.afterQuestionSec, d.arms[name].afterQuestionMs),
      browsingMs: ms(a.browsingSec, d.arms[name].browsingMs),
      gates: typeof a.gates === "boolean" ? a.gates : d.arms[name].gates,
    };
  };
  const g = obj(o.gate);
  return {
    gate: {
      firstAnswer: num(g.firstAnswer, 1, 100, d.gate.firstAnswer),
      everyAnswers: num(g.everyAnswers, 1, 100, d.gate.everyAnswers),
      firstPage: num(g.firstPage, 2, 100, d.gate.firstPage),
      browsingMs: ms(g.browsingSec, d.gate.browsingMs),
      pageGapMs: ms(g.pageGapSec, d.gate.pageGapMs),
      minGapMs: ms(g.minGapSec, d.gate.minGapMs),
      maxPerSession: num(g.maxPerSession, 0, 10, d.gate.maxPerSession),
    },
    arms: { standard: arm("standard"), gentle: arm("gentle"), control: arm("control") },
    reminderEveryMs: ms(o.reminderEverySec, d.reminderEveryMs),
    maxReminders: num(o.maxReminders, 0, 3, d.maxReminders),
    promptVisibleMs: ms(o.promptVisibleSec, d.promptVisibleMs),
    idleAfterMs: ms(o.idleAfterSec, d.idleAfterMs),
  };
}

export const PROMO: PromoConfig = resolvePromo((process.env.NEXT_PUBLIC_PROMO_POLICY ?? "").trim());

export function drawArm(cfg: PromoConfig, random: number): Arm {
  const arms = Object.entries(cfg.arms) as [Arm, ArmConfig][];
  const total = arms.reduce((n, [, a]) => n + a.weight, 0);
  let at = random * total;
  for (const [name, a] of arms) {
    at -= a.weight;
    if (at < 0) return name;
  }
  return "standard";
}
