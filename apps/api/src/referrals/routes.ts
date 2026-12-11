import { OpenAPIHono } from '@hono/zod-openapi';
import {
  AdminReferralsSchema,
  ClaimReferralBody,
  IdParam,
  ReferralMeSchema,
  ReferralSweepResultSchema,
  RejectReferralBody,
} from '@projectx/contracts';
import { z } from '@hono/zod-openapi';
import { deps, requireUser, send, valid, type AppEnv, type Ctx } from '../lib/http';
import { defineRoute, type Guards } from '../routes/define';
import * as referrals from './service';

type App = OpenAPIHono<AppEnv>;
const rdeps = (c: Ctx): referrals.ReferralDeps => {
  const d = deps(c);
  return { db: d.db, config: d.config, clock: d.clock, logger: d.logger };
};
const actor = (c: Ctx): referrals.AdminActor => ({ id: requireUser(c).id, requestId: c.get('requestId') ?? null });

export function registerReferrals(app: App, g: Guards): void {
  const me = defineRoute({
    method: 'get', path: '/referrals/me', summary: 'My invite code, invite counts and (if invited) my progress to the friend reward', tags: ['referrals'],
    description: 'Also settles pending referrals involving the caller (no cron). enabled=false when the feature is off.',
    access: 'user', cache: 'PRIVATE', data: ReferralMeSchema,
  })(g);
  app.openapi(me, async (c: Ctx) => send(c, 200, await referrals.getMe(rdeps(c), requireUser(c))));

  const claim = defineRoute({
    method: 'post', path: '/referrals/claim', summary: "Enter a friend's invite code (new accounts only, once)", tags: ['referrals'],
    description:
      'Refusals carry error.details.reason: REFERRAL_DISABLED, REFERRAL_CODE_INVALID, REFERRAL_SELF, REFERRAL_ALREADY_REFERRED, ' +
      'REFERRAL_ACCOUNT_TOO_OLD, REFERRAL_EMAIL_USED. Re-sending the code already used returns 200.',
    access: 'user', cache: 'PRIVATE', rl: 'RL_WRITE',
    request: { body: { content: { 'application/json': { schema: ClaimReferralBody } }, required: true } },
    data: ReferralMeSchema,
  })(g);
  app.openapi(claim, async (c: Ctx) => send(c, 200, await referrals.claim(rdeps(c), requireUser(c), valid(c, 'json', ClaimReferralBody).code)));

  // ---- admin
  const aList = defineRoute({
    method: 'get', path: '/admin/referrals', summary: 'Referral totals, top referrers and the latest 100 referrals', tags: ['admin', 'referrals'],
    access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN', data: AdminReferralsSchema,
  })(g);
  app.openapi(aList, async (c: Ctx) => send(c, 200, await referrals.adminOverview(rdeps(c))));

  const aReject = defineRoute({
    method: 'post', path: '/admin/referrals/{id}/reject', summary: 'Reject a referral and revoke any Plus days it granted', tags: ['admin', 'referrals'],
    access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN',
    request: { params: IdParam, body: { content: { 'application/json': { schema: RejectReferralBody } }, required: true } },
    data: z.object({ ok: z.literal(true) }),
  })(g);
  app.openapi(aReject, async (c: Ctx) =>
    send(c, 200, await referrals.adminReject(rdeps(c), actor(c), valid(c, 'param', IdParam).id, valid(c, 'json', RejectReferralBody).reason)),
  );

  const aSweep = defineRoute({
    method: 'post', path: '/admin/referrals/sweep', summary: 'Check every pending referral now and pay out the ones that qualified', tags: ['admin', 'referrals'],
    access: 'admin', cache: 'PRIVATE', rl: 'RL_ADMIN', data: ReferralSweepResultSchema,
  })(g);
  app.openapi(aSweep, async (c: Ctx) => send(c, 200, await referrals.adminSweep(rdeps(c))));
}
