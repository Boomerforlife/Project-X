/**
 * XP and levels: the one definition the API and the web share. The database awards XP (migration 0038); these numbers
 * describe it, and supabase/tests/xp.test.ts checks that they match what the triggers pay.
 *
 * XP measures practice done. It is not a mark, a percentile or a prediction of an exam rank.
 */
export const XP_KINDS = ['CORRECT', 'ATTEMPT', 'FIXED', 'GOAL_DAY', 'PAPER', 'OPENING'] as const;
export type XpKind = (typeof XP_KINDS)[number];

export const XP_RULES = {
  /** First answer to a question, and it is right. */
  correct: 10,
  /** First answer to a question, and it is wrong. */
  attempt: 2,
  /** Right on a question whose last answer was wrong, on a later day. */
  fixed: 15,
  /** `goalDayAnswers` XP-earning answers in one day (IST), once a day. */
  goalDay: 20,
  goalDayAnswers: 10,
  /** A full paper finished with at least half of it answered, once per paper. */
  paper: 50,
  /** Answers given faster than this earn nothing. */
  minAnswerMs: 4000,
  /** Most question XP (correct, attempt, fixed) in one day. */
  dailyQuestionCap: 1500,
} as const;

export const LEVEL_TIERS = [
  { min: 1, name: 'Novice' },
  { min: 5, name: 'Apprentice' },
  { min: 10, name: 'Scholar' },
  { min: 15, name: 'Adept' },
  { min: 20, name: 'Expert' },
  { min: 30, name: 'Master' },
] as const;

/** XP needed to reach level n: 50·n·(n−1). Level 2 at 100, 3 at 300, 10 at 4,500. */
export const levelStart = (n: number): number => 50 * n * (n - 1);

export interface LevelInfo {
  level: number;
  tier: string;
  /** XP earned inside this level, and the size of the level. */
  into: number;
  span: number;
  toNext: number;
}

export function levelForXp(xp: number): LevelInfo {
  const x = Math.max(0, Math.floor(xp));
  let n = Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * x) / 50)) / 2));
  while (levelStart(n + 1) <= x) n++;
  while (n > 1 && levelStart(n) > x) n--;
  const from = levelStart(n);
  const to = levelStart(n + 1);
  const tier = [...LEVEL_TIERS].reverse().find((t) => n >= t.min) ?? LEVEL_TIERS[0];
  return { level: n, tier: tier.name, into: x - from, span: to - from, toNext: to - x };
}
