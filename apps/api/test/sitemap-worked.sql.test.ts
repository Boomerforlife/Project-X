/**
 * The question sitemap lists only pages with a worked solution: a question whose current solution has no steps
 * (official answer key only) is a thin page and stays out, even when it is otherwise indexable.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '@projectx/db/testing';
import { createSqlStore } from '../src/repositories/sql/store';
import { makeHarness, type Harness } from './helpers';

let db: TestDb;
let h: Harness;
const sitemap = async () => ((await (await h.req('/public/sitemap/questions')).json()) as { data: { slug: string }[] }).data.map((e) => e.slug);

beforeAll(async () => {
  db = await createTestDb({ fixtures: true });
  h = makeHarness({ store: createSqlStore(db), db });
}, 120_000);
afterAll(async () => {
  await db.close();
});

describe('GET /public/sitemap/questions', () => {
  it('leaves out a question whose solution has no worked steps', async () => {
    // The fixtures list nothing in the sitemap: add the indexable questions that have worked steps.
    await db.withService(async (tx) => {
      await tx.query(
        `update public.questions q set sitemap_include = true from public.solution_versions s
          where s.id = q.current_solution_id and q.is_indexable and q.access_tier = 'FREE' and jsonb_array_length(s.steps) > 0`,
      );
    });
    const before = await sitemap();
    expect(before.length).toBeGreaterThan(0);
    const slug = before[0]!;
    await db.withService(async (tx) => {
      // Versions are immutable: add an approved answer-only version (no steps) and make it current.
      await tx.query(
        `with cur as (
           select s.* from public.solution_versions s join public.questions q on s.id = q.current_solution_id where q.slug = $1
         ), ins as (
           insert into public.solution_versions (question_id, version, final_answer, summary, steps, provenance, review_status)
           select question_id, version + 1, final_answer, summary, '[]'::jsonb, provenance, 'APPROVED' from cur
           returning id, question_id
         )
         update public.questions q set current_solution_id = ins.id from ins where q.id = ins.question_id`,
        [slug],
      );
    });
    const after = await sitemap();
    expect(after).not.toContain(slug);
    expect(after.length).toBe(before.length - 1);
  });
});
