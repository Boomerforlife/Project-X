import { PLAN_CONFIG } from './config';
import { Rng } from './rng';
import { DIFFICULTIES, type ChapterEstimate, type ChapterInfo, type Difficulty, type PlanDay, type PlanInput, type PlanItem } from './types';

const LADDER_START: Record<ChapterEstimate['band'], number> = { weak: 0, unmeasured: 1, shaky: 1, strong: 2 };

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const totalSupply = (c: ChapterInfo) => c.supply.EASY + c.supply.MEDIUM + c.supply.HARD;

/** How much a chapter deserves time: weakness × (a little extra if unmeasured) × whether there is anything left to practise. */
export function priority(est: ChapterEstimate, info: ChapterInfo): number {
  const supply = Math.min(1, totalSupply(info) / 5);
  let p = 1 - est.mastery;
  if (est.band === 'unmeasured') p *= PLAN_CONFIG.unmeasuredBoost;
  if (est.band === 'strong') p = Math.min(p, PLAN_CONFIG.strongPriorityCap);
  return p * supply;
}

/** Difficulty to practise next: band start, one step up after a good run, then the nearest step that has supply. */
export function ladderStep(est: ChapterEstimate, info: ChapterInfo): Difficulty | null {
  let step = LADDER_START[est.band];
  const n = info.stepAttempts ?? 0;
  if (n >= PLAN_CONFIG.stepUpMinAttempts && (info.stepCorrect ?? 0) / n >= PLAN_CONFIG.stepUpAccuracy) step = Math.min(2, step + 1);
  const order = [step, step - 1, step - 2, step + 1, step + 2].filter((i) => i >= 0 && i <= 2);
  for (const i of order) if (info.supply[DIFFICULTIES[i]!] > 0) return DIFFICULTIES[i]!;
  return null;
}

interface ChState {
  info: ChapterInfo;
  est: ChapterEstimate;
  p: number;
  tie: number;
  offsets: readonly number[];
  occ: number[];
  usedProblems: Set<number>;
}

function dueDay(c: ChState): number | null {
  if (c.occ.length === 0) return null;
  const first = c.occ[0]!;
  const i = c.occ.length;
  return i < c.offsets.length ? first + c.offsets[i]! : c.occ[c.occ.length - 1]! + 7;
}

/** The last day of every week (days 7, 14, 21, 28 in the student's counting). */
const isCheckpointDay = (d: number, days: number) => d % 7 === 6 && d < days;

/** Checkpoint length that fits the day: about checkpointDayShare of the daily minutes, within the min/max. */
export function checkpointQuestions(dailyMinutes: number): number {
  const cfg = PLAN_CONFIG;
  const perQuestion = cfg.diagnosticSecPerQuestion / 60;
  return Math.max(cfg.checkpointMinQuestions, Math.min(cfg.checkpointMaxQuestions, Math.floor((dailyMinutes * cfg.checkpointDayShare) / perQuestion)));
}

/** Build a fresh plan from day 0. */
export function buildPlan(input: PlanInput): PlanDay[] {
  return replan([], input, 0);
}

/**
 * Re-plan from `todayIndex`: days before it are kept as they are, today's started or finished items are kept, and everything
 * else is regenerated from the current estimates. Deterministic for the same input.
 */
export function replan(previous: readonly PlanDay[], input: PlanInput, todayIndex: number): PlanDay[] {
  const cfg = PLAN_CONFIG;
  const rng = new Rng(`plan:${input.seed}`);
  const from = Math.max(0, Math.min(todayIndex, input.days));
  const estById = new Map(input.estimates.map((e) => [e.chapterId, e]));
  const order = rng.shuffle(input.chapters.map((c) => c.chapterId).sort());

  const chapters = new Map<string, ChState>();
  for (const info of input.chapters) {
    const est = estById.get(info.chapterId);
    if (!est) continue;
    chapters.set(info.chapterId, {
      info,
      est,
      p: priority(est, info),
      tie: order.indexOf(info.chapterId),
      offsets: cfg.spacing[est.band],
      occ: [],
      usedProblems: new Set(),
    });
  }

  const subjects = [...new Set(input.chapters.map((c) => c.subjectId))];
  const lastSeen = new Map<string, number>(subjects.map((s) => [s, -1]));
  const days: PlanDay[] = [];

  const note = (day: PlanDay) => {
    const seenToday = new Set<string>();
    for (const it of day.items) {
      if (it.subjectId) lastSeen.set(it.subjectId, day.index);
      if (it.chapterId && !seenToday.has(it.chapterId)) {
        seenToday.add(it.chapterId);
        const c = chapters.get(it.chapterId);
        if (c) {
          c.occ.push(day.index);
          for (const n of it.problems ?? []) c.usedProblems.add(n);
        }
      } else if (it.chapterId) {
        for (const n of it.problems ?? []) chapters.get(it.chapterId)?.usedProblems.add(n);
      }
    }
  };

  // Keep the past as it was.
  for (const d of previous) {
    if (d.index < from) {
      days.push(d);
      note(d);
    }
  }

  for (let d = from; d < input.days; d++) {
    const prevToday = d === from ? previous.find((x) => x.index === d) : undefined;
    const kept = (prevToday?.items ?? []).filter((it) => it.startedAt || it.completedAt);
    note({ index: d, date: '', items: kept, light: false });
    const items: PlanItem[] = [...kept];
    let budget = input.dailyMinutes - kept.reduce((s, it) => s + it.minutes, 0);
    const has = (k: PlanItem['kind']) => items.some((it) => it.kind === k);
    const push = (it: Omit<PlanItem, 'key'>) => {
      let pos = items.length;
      while (items.some((x) => x.key === `d${d}-${pos}`)) pos++;
      items.push({ ...it, key: `d${d}-${pos}` });
      budget -= it.minutes;
    };

    if (d === 0 && !has('REVIEW_DIAGNOSTIC')) {
      push(blank('REVIEW_DIAGNOSTIC', Math.min(cfg.reviewDiagnosticMinutes, Math.round(input.dailyMinutes / 3))));
    }
    if (isCheckpointDay(d, input.days) && !has('CHECKPOINT')) {
      const size = checkpointQuestions(input.dailyMinutes);
      const timeLimitSec = size * cfg.diagnosticSecPerQuestion;
      push({ ...blank('CHECKPOINT', Math.round(timeLimitSec / 60)), size, timeLimitSec });
    }

    const keptChapters = new Set(kept.map((it) => it.chapterId).filter(Boolean) as string[]);
    const picked = pickChapters(d, input.days, chapters, keptChapters, lastSeen, budget);
    // Keep the day inside its minutes (a few minutes' slack): drop the least important picks until each one's smallest useful
    // session fits. A short checkpoint day may end up with the checkpoint alone.
    while (picked.length > 0 && picked.reduce((s, c) => s + minimumMinutes(c), 0) > budget + 5) picked.pop();
    // Each chapter gets its minimum, then the rest of the day is shared out by priority (weaker chapters get more).
    const share = picked.reduce((s, c) => s + c.p, 0) || 1;
    const spare = Math.max(0, budget - picked.reduce((s, c) => s + minimumMinutes(c), 0));
    for (const c of picked) {
      let mins = minimumMinutes(c) + Math.floor((spare * c.p) / share);
      const occIdx = c.occ.length;
      if (hasMistakesDue(c)) {
        const size = Math.min(c.info.openMistakes, 5);
        push({ ...blank('MISTAKES', size * 4), chapterId: c.info.chapterId, subjectId: c.info.subjectId, size });
        mins -= size * 4;
      }
      const step = ladderStep(c.est, c.info);
      if (step && mins > 0) {
        const cost = cfg.minutesPerQuestion[step];
        const size = Math.max(cfg.sessionMin, Math.min(cfg.sessionMax, Math.floor(mins / cost)));
        const base = { chapterId: c.info.chapterId, subjectId: c.info.subjectId, difficulty: step };
        const fresh = (c.info.problems?.[step] ?? []).filter((n) => !c.usedProblems.has(n));
        if (c.est.slow && occIdx >= 1) {
          push({ ...blank('TIMED', size * cost), ...base, size, timeLimitSec: size * cfg.timeBudgetSec[step] });
        } else if (occIdx % 2 === 1 && fresh.length >= 2) {
          const n = Math.max(2, Math.min(cfg.problemsMax, Math.floor(mins / cost), fresh.length));
          const problems = fresh.slice(0, n);
          problems.forEach((x) => c.usedProblems.add(x));
          push({ ...blank('PROBLEMS', n * cost), ...base, problems });
        } else {
          push({ ...blank('PRACTICE', size * cost), ...base, size });
        }
      }
      c.occ.push(d);
      lastSeen.set(c.info.subjectId, d);
    }
    const light = !items.some((it) => it.chapterId) && !has('CHECKPOINT');
    // Stable order after a re-plan: the diagnostic review and checkpoint lead the day, whatever was started first.
    const rank = (it: PlanItem) => (it.kind === 'REVIEW_DIAGNOSTIC' ? 0 : it.kind === 'CHECKPOINT' ? 1 : 2);
    items.sort((a, b) => rank(a) - rank(b));
    days.push({ index: d, date: addDays(input.startDate, d), items, light });
  }
  return days;
}

/** A chapter's mistakes are redone on every second visit. */
const hasMistakesDue = (c: ChState) => c.info.openMistakes > 0 && c.occ.length % 2 === 1;

/** The fewest minutes worth giving a chapter today: its mistakes (when due) plus a minimum-size session at its ladder step. */
function minimumMinutes(c: ChState): number {
  const cfg = PLAN_CONFIG;
  const step = ladderStep(c.est, c.info);
  return (hasMistakesDue(c) ? Math.min(c.info.openMistakes, 5) * 4 : 0) + (step ? cfg.sessionMin * cfg.minutesPerQuestion[step] : 0);
}

function blank(kind: PlanItem['kind'], minutes: number): Omit<PlanItem, 'key'> {
  return { kind, chapterId: null, subjectId: null, difficulty: null, size: null, problems: null, timeLimitSec: null, minutes: Math.max(1, minutes) };
}

/**
 * Chapters for one day, one per minutesPerChapterSlot of budget (at most maxChaptersPerDay), in this order:
 *  1. a neglected subject's most deserving chapter (due review, else a new chapter, else the one practised longest ago);
 *  2. due reviews of weak chapters (they come back on 0, 2, 5 and 9 days), up to half of the day's slots;
 *  3. today's share of new chapters: the ones not yet in the plan are spread evenly over the days left, so a plan long enough
 *     reaches the whole syllabus (weakest first, strong chapters last);
 *  4. other reviews that are due (expanding intervals);
 *  5. any other new chapters;
 *  6. not-yet-strong chapters practised longest ago, so no day is empty while something is worth practising.
 */
function pickChapters(d: number, planDays: number, chapters: Map<string, ChState>, keptToday: Set<string>, lastSeen: Map<string, number>, budget: number): ChState[] {
  const cfg = PLAN_CONFIG;
  const slots = Math.min(cfg.maxChaptersPerDay, Math.max(1, Math.floor(budget / cfg.minutesPerChapterSlot))) - keptToday.size;
  if (slots <= 0 || budget < 10) return [];
  const eligible = [...chapters.values()].filter(
    (c) => !keptToday.has(c.info.chapterId) && c.p > 0 && (totalSupply(c.info) > 0 || c.info.openMistakes > 0),
  );
  const byP = (a: ChState, b: ChState) => b.p - a.p || a.tie - b.tie;
  const lastVisit = (c: ChState) => c.occ[c.occ.length - 1] ?? -1;
  const isDue = (c: ChState) => (dueDay(c) ?? Infinity) <= d;
  const due = eligible.filter(isDue).sort((a, b) => dueDay(a)! - dueDay(b)! || byP(a, b));
  const fresh = eligible.filter((c) => c.occ.length === 0).sort(byP);
  const stale = eligible.filter((c) => c.est.band !== 'strong' && c.occ.length > 0 && !isDue(c) && lastVisit(c) < d).sort((a, b) => lastVisit(a) - lastVisit(b) || byP(a, b));
  // On days with three or more slots, keep one for a due review so weak chapters are reinforced, not just visited once.
  const quota = Math.min(Math.ceil(fresh.length / Math.max(1, planDays - d)), slots - (slots >= 3 && due.length ? 1 : 0));

  const ordered: ChState[] = [];
  for (const [s, last] of lastSeen) {
    if (d - last > cfg.maxSubjectGapDays) {
      const pick = [due, fresh, stale].map((xs) => xs.find((c) => c.info.subjectId === s)).find(Boolean);
      if (pick) ordered.push(pick);
    }
  }
  const weakDue = due.filter((c) => c.est.band === 'weak').slice(0, Math.max(1, Math.floor(slots / 2)));
  const taken = new Set(ordered);
  // Within each tier, rotate subjects so a day mixes them; the tier order itself is kept.
  for (const tier of [weakDue, fresh.slice(0, Math.max(0, quota)), due, fresh, stale]) {
    for (const c of rotateSubjects(tier.filter((x) => !taken.has(x)), ordered)) {
      taken.add(c);
      ordered.push(c);
    }
  }
  return ordered.slice(0, slots);
}

/** Reorder so subjects take turns, starting with ones not yet in `before`; order within a subject is kept. */
function rotateSubjects(xs: ChState[], before: readonly ChState[]): ChState[] {
  const queues = new Map<string, ChState[]>();
  for (const c of xs) queues.set(c.info.subjectId, [...(queues.get(c.info.subjectId) ?? []), c]);
  const seen = new Set(before.map((c) => c.info.subjectId));
  const order = [...queues.keys()].sort((a, b) => Number(seen.has(a)) - Number(seen.has(b)));
  const out: ChState[] = [];
  while (out.length < xs.length) for (const s of order) if (queues.get(s)!.length) out.push(queues.get(s)!.shift()!);
  return out;
}
