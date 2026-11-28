/**
 * Answer-feedback copy and helpers. Messages are picked on the client, after a check, never during render or SSR.
 * The picker avoids repeating the previous line in the same pool.
 */
export type FeedbackKind = "correct" | "wrong" | "partial";

export const FEEDBACK_POOLS: Record<FeedbackKind, readonly string[]> = {
  correct: ["That's the one!", "Nicely done!", "Another one conquered.", "Good work!", "Keep that momentum.", "Clean solve."],
  wrong: [
    "You'll get the next one.",
    "Now you know something you didn't before.",
    "Close. The solution shows the step that matters.",
    "Keep going. You've got this.",
    "Better to slip here than in the exam.",
  ],
  partial: ["Some of it is right. Check which option is missing.", "Part of the way there. The solution shows the rest."],
};

const last: Partial<Record<FeedbackKind, number>> = {};

export function pickFeedback(kind: FeedbackKind): string {
  const pool = FEEDBACK_POOLS[kind];
  let i = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && i === last[kind]) i = (i + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  last[kind] = i;
  return pool[i];
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** A tiny tap on touch devices only, and never when reduced motion is requested. */
export function lightHaptic(): void {
  if (typeof window === "undefined" || typeof navigator === "undefined" || typeof window.matchMedia !== "function") return;
  if (prefersReducedMotion() || !window.matchMedia("(pointer: coarse)").matches) return;
  try {
    navigator.vibrate?.(12);
  } catch {
    /* unsupported */
  }
}
