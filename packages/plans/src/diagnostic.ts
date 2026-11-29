import { PLAN_CONFIG } from './config';
import { Rng } from './rng';
import { DIFFICULTIES, type Candidate, type Diagnostic, type DiagnosticPick, type Difficulty, type DifficultyCounts } from './types';

const zero = (): DifficultyCounts => ({ EASY: 0, MEDIUM: 0, HARD: 0 });

/** Where a difficulty's shortfall goes, nearest first. */
const FALLBACK: Record<Difficulty, Difficulty[]> = {
  HARD: ['MEDIUM', 'EASY'],
  EASY: ['MEDIUM', 'HARD'],
  MEDIUM: ['HARD', 'EASY'],
};

/** round(N × share) per difficulty, with the rounding remainder on MEDIUM so the quotas sum to N. */
export function requestedMix(length: number, mix: Record<Difficulty, number> = PLAN_CONFIG.mix): DifficultyCounts {
  const total = mix.EASY + mix.MEDIUM + mix.HARD || 1;
  const q = zero();
  q.EASY = Math.round((length * mix.EASY) / total);
  q.HARD = Math.round((length * mix.HARD) / total);
  q.MEDIUM = Math.max(0, length - q.EASY - q.HARD);
  return q;
}

/** Cap each quota at supply and move the shortfall to the nearest difficulty that has room. */
export function fitMix(requested: DifficultyCounts, supply: DifficultyCounts): DifficultyCounts {
  const q = { ...requested };
  for (const d of ['HARD', 'EASY', 'MEDIUM'] as const) {
    let excess = Math.max(0, q[d] - supply[d]);
    q[d] -= excess;
    for (const f of FALLBACK[d]) {
      if (excess === 0) break;
      const room = Math.max(0, supply[f] - q[f]);
      const moved = Math.min(room, excess);
      q[f] += moved;
      excess -= moved;
    }
  }
  return q;
}

/**
 * Assemble a diagnostic: the requested difficulty mix where supply allows, spread across chapters round-robin (no chapter
 * gets a second question until every chapter with supply has one, subjects taking turns), untried problems first, one
 * variant per problem.
 *
 * `onePerChapter` (the whole-syllabus diagnostic): exactly one question from every chapter that has any, so the length is the
 * number of chapters. The difficulty mix is still the target; a chapter that can't supply a difficulty still in quota gives
 * its nearest available one, so no chapter is left out.
 */
export function assembleDiagnostic(
  candidates: readonly Candidate[],
  opts: { length?: number; onePerChapter?: boolean; seed: string; mix?: Record<Difficulty, number> },
): Diagnostic {
  const rng = new Rng(`diag:${opts.seed}`);
  const seen = new Set<string>();
  const unique = candidates.filter((c) => c.questionIds.length > 0 && !seen.has(c.familyId) && seen.add(c.familyId));

  const supply = zero();
  for (const c of unique) supply[c.difficulty]++;
  const length = opts.onePerChapter ? new Set(unique.map((c) => c.chapterId)).size : (opts.length ?? 0);
  const requested = requestedMix(length, opts.mix);
  const quota = fitMix(requested, supply);

  // Per chapter, per difficulty: untried first, each tier shuffled.
  const byChapter = new Map<string, Record<Difficulty, Candidate[]>>();
  for (const c of unique) {
    const row = byChapter.get(c.chapterId) ?? { EASY: [], MEDIUM: [], HARD: [] };
    row[c.difficulty].push(c);
    byChapter.set(c.chapterId, row);
  }
  for (const row of byChapter.values()) {
    for (const d of DIFFICULTIES) {
      const xs = row[d];
      row[d] = [...rng.shuffle(xs.filter((x) => !x.tried)), ...rng.shuffle(xs.filter((x) => x.tried))];
    }
  }
  // Chapters in a shuffled order that rotates through subjects (physics, chemistry, maths, physics, ...), so a whole-syllabus
  // test stays balanced across subjects even when it is shorter than the number of chapters.
  const subjectOf = new Map(unique.map((c) => [c.chapterId, c.subjectId]));
  const bySubject = new Map<string, string[]>();
  for (const ch of [...byChapter.keys()].sort()) bySubject.set(subjectOf.get(ch)!, [...(bySubject.get(subjectOf.get(ch)!) ?? []), ch]);
  const queues = rng.shuffle([...bySubject.keys()].sort()).map((s) => rng.shuffle(bySubject.get(s)!));
  const chapters: string[] = [];
  while (queues.some((q) => q.length)) for (const q of queues) if (q.length) chapters.push(q.shift()!);
  // Prefer untried globally: a chapter only offers a tried problem when no chapter has an untried one at that difficulty.
  const untriedLeft = (d: Difficulty) => [...byChapter.values()].some((r) => r[d].some((x) => !x.tried));

  const picked: Candidate[] = [];
  const left = { ...quota };
  if (opts.onePerChapter) {
    // Nearest difficulty when the quota can't be met here: Medium first, then Easy, then Hard.
    const fallback: Difficulty[] = ['MEDIUM', 'EASY', 'HARD'];
    for (const ch of chapters) {
      const row = byChapter.get(ch)!;
      const inQuota = DIFFICULTIES.filter((d) => left[d] > 0 && row[d].length > 0 && (!row[d][0]!.tried || !untriedLeft(d)));
      inQuota.sort((a, b) => left[b] - left[a] || DIFFICULTIES.indexOf(b) - DIFFICULTIES.indexOf(a));
      const d = inQuota[0] ?? fallback.find((x) => row[x].some((c) => !c.tried)) ?? fallback.find((x) => row[x].length > 0);
      if (!d) continue;
      picked.push(row[d].shift()!);
      left[d] = Math.max(0, left[d] - 1);
    }
  }
  let progress = !opts.onePerChapter;
  while (progress && DIFFICULTIES.some((d) => left[d] > 0)) {
    progress = false;
    for (const ch of chapters) {
      const row = byChapter.get(ch)!;
      const options = DIFFICULTIES.filter((d) => left[d] > 0 && row[d].length > 0 && (!row[d][0]!.tried || !untriedLeft(d)));
      if (options.length === 0) continue;
      // Largest remaining quota first; ties go to the harder label (keeps the test informative).
      options.sort((a, b) => left[b] - left[a] || DIFFICULTIES.indexOf(b) - DIFFICULTIES.indexOf(a));
      const d = options[0]!;
      picked.push(row[d].shift()!);
      left[d]--;
      progress = true;
    }
  }

  const picks: DiagnosticPick[] = picked.map((c) => ({
    questionId: c.questionIds[rng.int(c.questionIds.length)]!,
    familyId: c.familyId,
    chapterId: c.chapterId,
    subjectId: c.subjectId,
    difficulty: c.difficulty,
  }));

  const actual = zero();
  for (const p of picks) actual[p.difficulty]++;
  return { picks: orderPicks(picks, candidates), requestedMix: requested, actualMix: actual, shortBy: Math.max(0, length - picks.length) };
}

/** Group by subject (in the order subjects first appear in the input), interleaving difficulties within each subject. */
function orderPicks(picks: DiagnosticPick[], candidates: readonly Candidate[]): DiagnosticPick[] {
  const subjectOrder = [...new Set(candidates.map((c) => c.subjectId))];
  const out: DiagnosticPick[] = [];
  for (const s of subjectOrder) {
    const buckets = DIFFICULTIES.map((d) => picks.filter((p) => p.subjectId === s && p.difficulty === d));
    while (buckets.some((b) => b.length)) for (const b of buckets) if (b.length) out.push(b.shift()!);
  }
  return out;
}
