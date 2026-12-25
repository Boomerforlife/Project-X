import { z } from '@hono/zod-openapi';
import { XP_KINDS } from '../domain/xp';
import { DateStringSchema } from '../primitives';

export const XpKindSchema = z.enum(XP_KINDS).openapi('XpKind');

/** ALIAS (default): ranked under a made-up name. NAME: first name and last initial. HIDDEN: not on the board. */
export const LeaderboardVisibilitySchema = z.enum(['ALIAS', 'NAME', 'HIDDEN']).openapi('LeaderboardVisibility');
export type LeaderboardVisibility = z.infer<typeof LeaderboardVisibilitySchema>;

export const XpSummarySchema = z
  .object({
    total: z.int(),
    level: z.int(),
    today: z.int().describe('XP earned today (IST)'),
    this_week: z.int().describe('XP since Monday 00:00 IST'),
    week_start: DateStringSchema,
    goal_day: z.object({ answers: z.int(), needed: z.int(), earned: z.boolean() }).describe("Progress to today's practice-day bonus"),
    breakdown: z.array(z.object({ kind: XpKindSchema, xp: z.int(), count: z.int() })).describe('All-time XP by what earned it'),
  })
  .openapi('XpSummary');
export type XpSummary = z.infer<typeof XpSummarySchema>;

/** XP a submitted answer earned. `earned` is 0 for repeats, rushed answers and past the daily cap. */
export const XpEarnedSchema = z
  .object({
    earned: z.int(),
    kind: XpKindSchema.nullable().describe('What the answer itself earned'),
    goal_day: z.boolean().describe("This answer also completed today's practice-day bonus (included in `earned`)"),
  })
  .openapi('XpEarned');
export type XpEarned = z.infer<typeof XpEarnedSchema>;

export const LeaderboardPeriodSchema = z.enum(['week', 'all']).openapi('LeaderboardPeriod');
export type LeaderboardPeriod = z.infer<typeof LeaderboardPeriodSchema>;

export const LEADERBOARD_PAGE_SIZE = 25;
export const LEADERBOARD_MAX_PAGE = 20;

export const LeaderboardQuery = z.object({
  period: LeaderboardPeriodSchema.default('week'),
  page: z.coerce.number().int().min(1).max(LEADERBOARD_MAX_PAGE).default(1),
});

/** Never carries a user id, an email or a full name. */
export const LeaderboardRowSchema = z
  .object({ rank: z.int(), name: z.string(), level: z.int(), xp: z.int(), is_you: z.boolean() })
  .openapi('LeaderboardRow');
export type LeaderboardRow = z.infer<typeof LeaderboardRowSchema>;

export const LeaderboardSchema = z
  .object({
    period: LeaderboardPeriodSchema,
    week_start: DateStringSchema,
    page: z.int(),
    has_more: z.boolean(),
    total_ranked: z.int().describe('Students on this board'),
    rows: z.array(LeaderboardRowSchema).describe('Equal XP shares a rank (1, 2, 2, 4)'),
    me: z.object({
      rank: z.int().nullable().describe('Null with no XP in this period, or when hidden'),
      xp: z.int(),
      level: z.int(),
      name: z.string().describe('How other students see you'),
      visibility: LeaderboardVisibilitySchema,
      xp_to_next: z.int().nullable().describe('XP needed to pass the student above; null at the top or unranked'),
    }),
  })
  .openapi('Leaderboard');
export type Leaderboard = z.infer<typeof LeaderboardSchema>;
