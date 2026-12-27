/**
 * Loads the predicted papers and question patterns (docs/accelerated-learning/README.md).
 *
 *   DATABASE_URL   required
 *   CONTENT_DIR    folder with predicted/*.json and patterns/*.json (default .local/accelerated-learning at the repository root)
 *   DRY_RUN        default true: everything runs in one transaction that is rolled back. "false" keeps it.
 *
 * Safe to run again: a paper that is already there is left alone, a chapter's patterns are replaced.
 * Run it only when the API that knows `paper_only` (migration 0040) is serving.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createPostgresDb } from '@projectx/db/postgres';
import { loadPatterns, loadPredictedPaper } from '../content/accelerated-learning';

const url = process.env['DATABASE_URL'];
if (!url) throw new Error('DATABASE_URL is required');
const dir = resolve(process.env['CONTENT_DIR'] ?? join(import.meta.dirname, '../../../../.local/accelerated-learning'));
const dryRun = process.env['DRY_RUN'] !== 'false';
const files = (sub: string): unknown[] => {
  const d = join(dir, sub);
  if (!existsSync(d)) return [];
  return readdirSync(d).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(d, f), 'utf8')) as unknown);
};
const papers = files('predicted');
const patterns = files('patterns');
if (!papers.length && !patterns.length) throw new Error(`No content in ${dir}`);

class DryRun extends Error {}
const db = createPostgresDb({ url, max: 1 });
try {
  await db.withService(async (tx) => {
    for (const p of papers) console.log(JSON.stringify(await loadPredictedPaper(tx, p)));
    const total = { chapters: 0, patterns: 0, questions: 0, skipped: 0 };
    for (const p of patterns) {
      const r = await loadPatterns(tx, p);
      total.chapters += 1;
      total.patterns += r.patterns;
      total.questions += r.questions;
      total.skipped += r.skipped;
    }
    console.log(JSON.stringify(total));
    if (dryRun) throw new DryRun();
  });
  console.log('Saved.');
} catch (e) {
  if (!(e instanceof DryRun)) throw e;
  console.log('Dry run: nothing was saved. Set DRY_RUN=false to save.');
} finally {
  await db.close();
}
