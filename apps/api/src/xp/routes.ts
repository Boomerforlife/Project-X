import type { OpenAPIHono } from '@hono/zod-openapi';
import { LeaderboardQuery, LeaderboardSchema, XpSummarySchema } from '@projectx/contracts';
import { deps, requireUser, send, valid, type AppEnv, type Ctx } from '../lib/http';
import { defineRoute, type Guards } from '../routes/define';
import * as xp from './service';

const xdeps = (c: Ctx): xp.XpDeps => {
  const d = deps(c);
  return { db: d.db, clock: d.clock };
};

export function registerXp(app: OpenAPIHono<AppEnv>, g: Guards): void {
  const mine = defineRoute({
    method: 'get', path: '/users/me/xp', summary: 'My XP: total, level, today, this week and what earned it', tags: ['student'],
    description: 'XP is awarded by the server when an answer is graded (rules: XP_RULES in packages/contracts). Days and weeks are IST.',
    access: 'user', cache: 'PRIVATE', data: XpSummarySchema,
  })(g);
  app.openapi(mine, async (c: Ctx) => send(c, 200, await xp.summary(xdeps(c), requireUser(c).id)));

  const board = defineRoute({
    method: 'get', path: '/leaderboard', summary: 'Practice XP leaderboard (this week or all time) and my place on it', tags: ['student'],
    description:
      'Signed-in students only. Students appear under an alias unless they chose to show their first name; hidden students are left out. ' +
      'Equal XP shares a rank. Lists the top 500; `me` is exact at any rank.',
    access: 'user', cache: 'PRIVATE', rl: 'RL_PUBLIC', request: { query: LeaderboardQuery }, data: LeaderboardSchema,
  })(g);
  app.openapi(board, async (c: Ctx) => {
    const q = valid(c, 'query', LeaderboardQuery);
    return send(c, 200, await xp.leaderboard(xdeps(c), requireUser(c).id, q.period, q.page));
  });
}
