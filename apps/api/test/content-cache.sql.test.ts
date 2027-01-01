import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, createTestUser, type TestDb } from '@projectx/db/testing';
import { parseConfig } from '../src/config';
import { createContentCache } from '../src/repositories/sql/content-cache';
import { createSqlStore } from '../src/repositories/sql/store';
import { makeHarness, SECRET, token, type Harness } from './helpers';

/** A practice session must read the same with question content served from memory as straight from Postgres. */
type J = { data?: any; error?: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const j = async (r: Response): Promise<J> => (await r.json()) as J;

let db: TestDb;
let plain: Harness;
let cached: Harness;
const cache = createContentCache({ version: { peek: () => 'v1' }, ttlMs: 3_600_000, maxBytes: 5_000_000 });

beforeAll(async () => {
  db = await createTestDb({ fixtures: true });
  const config = parseConfig({
    APP_ENV: 'test', AUTH_MODE: 'test', TEST_JWT_SECRET: SECRET,
    SIGNING_SECRET: 'sign-secret-sign-secret-sign-secret-1234', IP_HASH_SECRET: 'ip-secret-ip-secret-ip-secret-ip-secret-1234',
    PUBLIC_ASSETS_BASE_URL: 'https://assets.test', FILES_BASE_URL: 'https://api.test/api/v1/files', CORS_ALLOWED_ORIGINS: 'https://app.test',
  });
  plain = makeHarness({ store: createSqlStore(db), db });
  cached = makeHarness({ store: createSqlStore(db, { contentCache: cache }), db });
  plain.deps.config = config;
  cached.deps.config = config;
}, 120_000);
afterAll(() => db.close());

describe('practice sessions with the content cache', () => {
  it('returns the same session before and after answers, and keeps students apart', async () => {
    const t = await token((await createTestUser(db, { email: 'cache-a@test.local' })).id);
    const other = await token((await createTestUser(db, { email: 'cache-b@test.local' })).id);
    const s = await j(await cached.req('/practice/sessions', { method: 'POST', token: t, json: { client_request_id: crypto.randomUUID(), mode: 'MIXED', exam: 'jee-main', size: 3, ui_mode: 'test' } }));
    const path = `/practice/sessions/${s.data.session.id}`;
    const same = async () => {
      const want = (await j(await plain.req(path, { token: t }))).data;
      for (let i = 0; i < 2; i++) expect((await j(await cached.req(path, { token: t }))).data).toEqual(want);
      return want;
    };
    expect((await same()).items).toHaveLength(3);
    expect(cache.stats().entries).toBeGreaterThan(0);

    for (const q of s.data.questions) {
      const response = q.question_type === 'NUMERICAL' ? { type: 'NUMERICAL', value: '987654321' } : q.question_type === 'MULTI_MCQ' ? { type: 'MULTI_MCQ', option_ids: [q.options[0].id] } : { type: 'SINGLE_MCQ', option_id: q.options[0].id };
      const a = await cached.req('/practice/attempts', { method: 'POST', token: t, json: { client_attempt_id: crypto.randomUUID(), question_id: q.id, session_id: s.data.session.id, response, time_spent_ms: 1000 } });
      expect(a.status).toBe(201);
      await same();
    }
    expect((await same()).items.every((x: { attempt: unknown }) => x.attempt !== null)).toBe(true);
    expect((await cached.req(path, { token: other })).status).toBe(404);
  });

  it('returns the same public question and related list', async () => {
    const slugs = (await db.withService(async (tx) => (await tx.query<{ slug: string }>(`select slug from questions where publication_status = 'PUBLISHED'`)).rows)).map((x) => x.slug);
    let pages = 0;
    for (const slug of slugs) {
      for (const path of [`/public/questions/${slug}`, `/public/questions/${slug}/related`, `/public/questions/${slug}/related?limit=1`]) {
        const want = await plain.req(path);
        const body = await j(want);
        for (let i = 0; i < 2; i++) {
          const got = await cached.req(path);
          expect(got.status).toBe(want.status);
          expect((await j(got)).data).toEqual(body.data);
        }
        pages += want.status === 200 ? 1 : 0;
      }
    }
    expect(pages).toBeGreaterThan(3);
  });
});
