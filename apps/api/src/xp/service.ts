/**
 * XP summary and leaderboard. XP itself is awarded by the database (migration 0038): nothing here, and nothing a client
 * sends, can add any. Boards read the running totals through their rank indexes and never load every student.
 */
import {
  LEADERBOARD_MAX_PAGE,
  LEADERBOARD_PAGE_SIZE,
  XP_RULES,
  levelForXp,
  type Leaderboard,
  type LeaderboardPeriod,
  type LeaderboardVisibility,
  type XpKind,
  type XpSummary,
} from '@projectx/contracts';
import type { Db, SqlTx as Tx } from '@projectx/db';
import { notFound } from '../lib/errors';
import { publicName } from './alias';

export interface XpDeps {
  db: Db;
  clock: () => Date;
}

const DAY = 86_400_000;
const rows = async <T>(tx: Tx, sql: string, p: readonly unknown[] = []): Promise<T[]> => (await tx.query<T>(sql, p)).rows;

/** Today and this week's Monday in IST, whatever the student's own timezone is (as in the database). */
export function istDates(now: Date): { today: string; weekStart: string } {
  const ist = new Date(now.getTime() + 5.5 * 3_600_000);
  const monday = new Date(ist.getTime() - ((ist.getUTCDay() + 6) % 7) * DAY);
  return { today: ist.toISOString().slice(0, 10), weekStart: monday.toISOString().slice(0, 10) };
}

export async function summary(d: XpDeps, userId: string): Promise<XpSummary> {
  const { today, weekStart } = istDates(d.clock());
  return d.db.withService(async (tx) => {
    const [t] = await rows<{ total: number; week: number; today: number; answers: number; goal: boolean }>(
      tx,
      `select coalesce((select total_xp from public.user_xp where user_id=$1), 0)::int as total,
              coalesce((select xp from public.user_xp_weekly where user_id=$1 and week_start=$3::date), 0)::int as week,
              coalesce(sum(e.xp) filter (where e.kind <> 'OPENING'), 0)::int as today,
              count(*) filter (where e.kind in ('CORRECT', 'ATTEMPT', 'FIXED'))::int as answers,
              coalesce(bool_or(e.kind = 'GOAL_DAY'), false) as goal
         from public.xp_events e where e.user_id=$1 and e.day=$2::date`,
      [userId, today, weekStart],
    );
    const breakdown = await rows<{ kind: XpKind; xp: number; count: number }>(
      tx,
      `select kind, sum(xp)::int as xp, count(*)::int as count from public.xp_events where user_id=$1 group by kind order by 2 desc, 1`,
      [userId],
    );
    const total = t?.total ?? 0;
    return {
      total,
      level: levelForXp(total).level,
      today: t?.today ?? 0,
      this_week: t?.week ?? 0,
      week_start: weekStart,
      goal_day: { answers: Math.min(t?.answers ?? 0, XP_RULES.goalDayAnswers), needed: XP_RULES.goalDayAnswers, earned: t?.goal ?? false },
      breakdown,
    };
  });
}

interface BoardRow {
  user_id: string;
  xp: number;
  total: number;
  display_name: string | null;
  alias: string | null;
  visibility: LeaderboardVisibility;
  rank: number;
}

export async function leaderboard(d: XpDeps, userId: string, period: LeaderboardPeriod, page: number): Promise<Leaderboard> {
  const { weekStart } = istDates(d.clock());
  const week = period === 'week';
  // $1 is the week on both boards, so the two share their parameters.
  const board = week
    ? `(select user_id, xp, reached_at from public.user_xp_weekly where week_start=$1::date and xp > 0)`
    : `(select user_id, total_xp as xp, reached_at from public.user_xp where total_xp > 0 and $1::date is not null)`;
  const shown = `${board} b join public.profiles p on p.id = b.user_id and p.leaderboard_visibility <> 'HIDDEN'`;

  return d.db.withService(async (tx) => {
    const [me] = await rows<{ xp: number; total: number; display_name: string | null; alias: string | null; visibility: LeaderboardVisibility }>(
      tx,
      `select coalesce((select b.xp from ${board} b where b.user_id = p.id), 0)::int as xp,
              coalesce((select total_xp from public.user_xp where user_id = p.id), 0)::int as total,
              p.display_name, p.leaderboard_alias as alias, p.leaderboard_visibility as visibility
         from public.profiles p where p.id=$2`,
      [weekStart, userId],
    );
    if (!me) throw notFound('Profile');

    const [pos] = await rows<{ total: number; above: number; next_xp: number | null }>(
      tx,
      `select count(*)::int as total, count(*) filter (where b.xp > $2)::int as above, min(b.xp) filter (where b.xp > $2)::int as next_xp from ${shown}`,
      [weekStart, me.xp],
    );
    const offset = (page - 1) * LEADERBOARD_PAGE_SIZE;
    // The inner limit stops at the end of this page, so rank() only ever sorts what the page needs (at most 500 rows).
    const list = await rows<BoardRow>(
      tx,
      `select r.*, coalesce(x.total_xp, 0)::int as total from (
         select t.*, rank() over (order by t.xp desc)::int as rank from (
           select b.user_id, b.xp::int as xp, b.reached_at, p.display_name, p.leaderboard_alias as alias, p.leaderboard_visibility as visibility
             from ${shown} order by b.xp desc, b.reached_at, b.user_id limit $2) t) r
         left join public.user_xp x on x.user_id = r.user_id
        order by r.xp desc, r.reached_at, r.user_id offset $3`,
      [weekStart, offset + LEADERBOARD_PAGE_SIZE + 1, offset],
    );

    const ranked = me.xp > 0 && me.visibility !== 'HIDDEN';
    return {
      period,
      week_start: weekStart,
      page,
      has_more: list.length > LEADERBOARD_PAGE_SIZE && page < LEADERBOARD_MAX_PAGE,
      total_ranked: pos?.total ?? 0,
      rows: list.slice(0, LEADERBOARD_PAGE_SIZE).map((r) => ({
        rank: r.rank,
        name: publicName(r.user_id, r.display_name, r.visibility, r.alias),
        level: levelForXp(r.total).level,
        xp: r.xp,
        is_you: r.user_id === userId,
      })),
      me: {
        rank: ranked ? (pos?.above ?? 0) + 1 : null,
        xp: me.xp,
        level: levelForXp(me.total).level,
        name: publicName(userId, me.display_name, me.visibility, me.alias),
        visibility: me.visibility,
        xp_to_next: ranked && pos?.next_xp != null ? pos.next_xp - me.xp + 1 : null,
      },
    };
  });
}
