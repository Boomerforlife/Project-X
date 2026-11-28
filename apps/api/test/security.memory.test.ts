import { describe, expect, it } from 'vitest';
import { SignJWT } from 'jose';
import { createMemoryRateLimiter } from '@projectx/edge';
import { clientIp } from '../src/middleware/core';
import { IDS, memoryHarness, SECRET, token } from './helpers';

/** Pre-launch security regressions (2026-11-29 audit): forged tokens, rate-limit key spoofing, cross-user reads. */

const enc = (s: string) => new TextEncoder().encode(s);
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

describe('forged and malformed tokens are refused', () => {
  it('alg=none, wrong secret, wrong audience, expired, missing sub', async () => {
    const { req } = memoryHarness();
    const now = Math.floor(Date.now() / 1000);
    const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: IDS.user, role: 'authenticated', aud: 'authenticated', exp: now + 3600 })}.`;
    const wrongSecret = await new SignJWT({ role: 'authenticated' }).setProtectedHeader({ alg: 'HS256' }).setSubject(IDS.user).setAudience('authenticated').setExpirationTime('1h').sign(enc('x'.repeat(40)));
    const wrongAud = await new SignJWT({ role: 'authenticated' }).setProtectedHeader({ alg: 'HS256' }).setSubject(IDS.user).setAudience('anon').setExpirationTime('1h').sign(enc(SECRET));
    const expired = await new SignJWT({ role: 'authenticated' }).setProtectedHeader({ alg: 'HS256' }).setSubject(IDS.user).setAudience('authenticated').setExpirationTime(now - 60).sign(enc(SECRET));
    const noSub = await new SignJWT({ role: 'authenticated' }).setProtectedHeader({ alg: 'HS256' }).setAudience('authenticated').setExpirationTime('1h').sign(enc(SECRET));
    for (const t of [none, wrongSecret, wrongAud, expired, noSub, 'garbage']) {
      const r = await req('/users/me', { token: t });
      expect(r.status, t.slice(0, 20)).toBe(401);
    }
    // Sanity: a properly signed token works.
    expect((await req('/users/me', { token: await token(IDS.user) })).status).toBe(200);
  });

  it('a student token cannot reach admin routes', async () => {
    const { req } = memoryHarness();
    const r = await req('/admin/metrics', { token: await token(IDS.user2) });
    expect([401, 403]).toContain(r.status);
  });
});

describe('rate-limit client IP', () => {
  it('uses the right-most X-Forwarded-For hop (the one Cloud Run appends)', () => {
    expect(clientIp('6.6.6.6, 203.0.113.9')).toBe('203.0.113.9');
    expect(clientIp('203.0.113.9')).toBe('203.0.113.9');
    expect(clientIp(' 1.1.1.1 ,  2.2.2.2  ')).toBe('2.2.2.2');
    expect(clientIp(undefined)).toBe('unknown');
    expect(clientIp('')).toBe('unknown');
  });

  it('a spoofed leading X-Forwarded-For entry does not buy a fresh bucket', async () => {
    const rateLimiter = createMemoryRateLimiter({
      RL_PUBLIC: { limit: 2, periodSec: 60 },
      RL_WRITE: { limit: 100, periodSec: 60 },
      RL_ATTEMPTS: { limit: 100, periodSec: 60 },
      RL_ADMIN: { limit: 100, periodSec: 60 },
      RL_SEARCH: { limit: 100, periodSec: 60 },
    });
    const { req } = memoryHarness({ rateLimiter });
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await req('/taxonomy/exams', { headers: { 'X-Forwarded-For': `10.0.0.${i}, 198.51.100.7`, 'CF-Connecting-IP': `10.9.9.${i}` } });
      statuses.push(r.status);
    }
    expect(statuses).toContain(429);
  });
});

describe('cross-user isolation (IDOR)', () => {
  it("another student's bookmarks are invisible and untouchable", async () => {
    const { req } = memoryHarness();
    const a = await token(IDS.user);
    const b = await token(IDS.user2);
    expect((await req('/users/me/bookmarks', { method: 'POST', token: a, json: { question_id: IDS.qSingle } })).status).toBeLessThan(300);
    const theirs = (await (await req('/users/me/bookmarks', { token: b })).json()) as { data: unknown[] };
    expect(theirs.data).toEqual([]);
    // Deleting someone else's bookmark by id only touches your own (no-op), never theirs.
    await req(`/users/me/bookmarks/${IDS.qSingle}`, { method: 'DELETE', token: b });
    const mine = (await (await req('/users/me/bookmarks', { token: a })).json()) as { data: unknown[] };
    expect(mine.data.length).toBe(1);
  });
});
