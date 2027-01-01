import { XP_RULES, type XpKind } from "@projectx/contracts";
import type { XpEarned } from "@/lib/demo/types";

/** Every number here comes from the shared XP rules, so the copy cannot drift from what the database pays. */
export const XP_LABEL: Record<XpKind, string> = {
  CORRECT: "New questions solved",
  ATTEMPT: "New questions attempted",
  FIXED: "Mistakes fixed later",
  GOAL_DAY: "Practice-day bonuses",
  PAPER: "Full papers finished",
  OPENING: "Earlier practice",
};

export const XP_WAYS: readonly { xp: number; what: string }[] = [
  { xp: XP_RULES.paper, what: "Finish a full paper with at least half of it answered. Once per paper." },
  { xp: XP_RULES.goalDay, what: `Earn XP on ${XP_RULES.goalDayAnswers} answers in one day.` },
  { xp: XP_RULES.fixed, what: "Get a question right on a later day, after getting it wrong." },
  { xp: XP_RULES.correct, what: "Answer a new question correctly." },
  { xp: XP_RULES.attempt, what: "Try a new question and miss it." },
];

export const XP_LIMITS = `Repeats and answers given in under ${XP_RULES.minAnswerMs / 1000} seconds earn nothing, and question XP stops at ${XP_RULES.dailyQuestionCap.toLocaleString("en-IN")} a day.`;

/** Under a finished session that earned nothing: the server says how much, not why, so both reasons are named. */
export const XP_ZERO = `Questions answered before, or in under ${XP_RULES.minAnswerMs / 1000} seconds, earn nothing.`;

/** The reason beside "+N XP" after an answer. Empty when the number says enough. */
export function earnedNote(e: XpEarned): string {
  if (e.xp === 0) return "No XP: answered before, or answered very quickly.";
  const parts = [e.kind === "FIXED" ? "mistake fixed" : "", e.goalDay ? `includes +${XP_RULES.goalDay} for ${XP_RULES.goalDayAnswers} questions today` : ""].filter(Boolean);
  return parts.join(", ");
}
