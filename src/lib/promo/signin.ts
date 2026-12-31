/**
 * When a signed-out visitor is asked to sign in. Pure: state in, state out. Time here is *active* time (tab visible,
 * someone there), counted by the ticker in ./controller.ts.
 *
 * One first ask (a card after a first answered question, else a banner while browsing), then up to three small reminders,
 * each a snooze apart. Separately, the whole window is put in the way at some natural breaks (`gateDue`). Nothing appears
 * on a suppressed page or while the visitor is busy with a question.
 */
import type { Arm, PromoConfig } from "./config";

export type PromptKind = "card" | "banner" | "reminder";

export type SigninState = {
  v: 1;
  arm: Arm;
  activeMs: number;
  answered: number;
  /** The one first ask has happened. */
  asked: boolean;
  reminders: number;
  /** activeMs when the last prompt left the screen. */
  closedAt: number;
  visible: { kind: PromptKind; shownMs: number } | null;
  optedOut: boolean;
  /** Signed in during this session: finished for good. */
  done: boolean;
  /** "Eligible" has been counted for the ask that is waiting. */
  eligible: boolean;
  /** Pages visited, and the windows put in the way: how many, after how many answers, at what active time. */
  pages: number;
  gates: number;
  gateAnswered: number;
  gateAt: number;
};

/** Is this page one where prompts may show, and is the visitor free to be interrupted? */
export type Where = { allowed: boolean; busy: boolean };

export const newState = (arm: Arm): SigninState => ({
  v: 1,
  arm,
  activeMs: 0,
  answered: 0,
  asked: false,
  reminders: 0,
  closedAt: 0,
  visible: null,
  optedOut: false,
  done: false,
  eligible: false,
  pages: 0,
  gates: 0,
  gateAnswered: 0,
  gateAt: 0,
});

export type GateReason = "next" | "page";

export const paged = (s: SigninState): SigninState => ({ ...s, pages: s.pages + 1 });

/** Should the window be put in the way now? `next`: they pressed "Next question". `page`: they moved to another page. */
export function gateDue(s: SigninState, cfg: PromoConfig, reason: GateReason): boolean {
  const g = cfg.gate;
  if (s.done || s.optedOut || !cfg.arms[s.arm].gates || s.gates >= g.maxPerSession) return false;
  if (s.gates > 0 && s.activeMs - s.gateAt < g.minGapMs) return false;
  if (reason === "next") return s.answered >= (s.gateAnswered === 0 ? g.firstAnswer : s.gateAnswered + g.everyAnswers);
  return s.pages >= g.firstPage && s.activeMs >= g.browsingMs && (s.gates === 0 || s.activeMs - s.gateAt >= g.pageGapMs);
}

/** The window has been put in the way: that is also an ask, so the small prompts wait their turn. */
export const gated = (s: SigninState): SigninState => ({
  ...s,
  gates: s.gates + 1,
  gateAnswered: s.answered,
  gateAt: s.activeMs,
  visible: null,
  asked: true,
  eligible: false,
  closedAt: s.activeMs,
});

export function advance(s: SigninState, ms: number, where: Where): SigninState {
  const onScreen = s.visible && where.allowed && !where.busy;
  return {
    ...s,
    activeMs: s.activeMs + ms,
    visible: onScreen ? { kind: s.visible!.kind, shownMs: s.visible!.shownMs + ms } : s.visible,
  };
}

/** The prompt that is due now, ignoring where the visitor is. */
function due(s: SigninState, cfg: PromoConfig): PromptKind | null {
  if (s.done || s.optedOut || s.arm === "control") return null;
  if (!s.asked) {
    const arm = cfg.arms[s.arm];
    if (s.answered > 0) return s.activeMs >= arm.afterQuestionMs ? "card" : null;
    return s.activeMs >= arm.browsingMs ? "banner" : null;
  }
  return s.reminders < cfg.maxReminders && s.activeMs - s.closedAt >= cfg.reminderEveryMs ? "reminder" : null;
}

export type OfferEvent = "eligible" | "shown";

/** Puts a due prompt on screen when the visitor can be interrupted, and retires one that has been ignored long enough. */
export function offer(s: SigninState, cfg: PromoConfig, where: Where): { state: SigninState; events: OfferEvent[] } {
  if (s.visible) {
    return { state: s.visible.shownMs >= cfg.promptVisibleMs ? close(s) : s, events: [] };
  }
  const kind = due(s, cfg);
  if (!kind) return { state: s, events: [] };
  const events: OfferEvent[] = s.eligible ? [] : ["eligible"];
  if (!where.allowed || where.busy) return { state: events.length ? { ...s, eligible: true } : s, events };
  events.push("shown");
  return {
    state: {
      ...s,
      visible: { kind, shownMs: 0 },
      asked: true,
      reminders: kind === "reminder" ? s.reminders + 1 : s.reminders,
      eligible: false,
    },
    events,
  };
}

export const answered = (s: SigninState): SigninState => ({ ...s, answered: s.answered + 1 });
export const close = (s: SigninState): SigninState => (s.visible ? { ...s, visible: null, closedAt: s.activeMs } : s);
export const optOut = (s: SigninState): SigninState => ({ ...s, visible: null, optedOut: true });
export const signedIn = (s: SigninState): SigninState => (s.done ? s : { ...s, visible: null, done: true });
/** The sign-in window was opened by a button the visitor pressed: that is an ask, so snooze the unprompted ones. */
export const takeOver = (s: SigninState): SigninState => ({ ...s, visible: null, asked: true, eligible: false, closedAt: s.activeMs });
