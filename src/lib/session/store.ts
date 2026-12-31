"use client";

/**
 * API-mode student store (integration plan, in git history: 2.4, 1.7, 1.8).
 *
 * Exposes the same hooks/actions as the local demo store so screens barely
 * change. The state it publishes is shaped like `DemoState`, but every number
 * in it comes from the server: attempts are graded by the API, streaks and
 * progress are server-owned, and `tabby-demo-v2` is never written.
 *
 * Local-only by design (labelled in the UI): test-mode drafts
 * (`projectx-drafts-v1:*`), review list and mistake categories
 * (`projectx-prefs-v1:*`), and flagged demo paper attempts.
 */
import { track } from "@/lib/analytics";
import { signupSource } from "@/lib/promo/source";
import { PlusFeatureError, plusFeatureOf } from "@/lib/billing/plus-feature";
import { TERMS_VERSION } from "@/lib/legal";
import { QuotaExceededError, type QuotaDetails } from "@/lib/billing/quota";
import { useSyncExternalStore } from "react";
import type { ExamId, Question, Response, SubjectId, Solution } from "@/contracts";
import { toast } from "@/components/ui/Toast";
import { examFromApi, examOfChapterSlug, examToApi, subjectFromApi } from "@/lib/api/adapters/ids";
import { setTokenProvider } from "@/lib/api/auth";
import { browserBaseUrl, flags } from "@/lib/api/env";
import { ApiError, isApiError } from "@/lib/api/errors";
import { authSignOut, getAccessToken, onAuthChange } from "@/lib/auth/session";
import { visitChannel } from "@/lib/channel";
import { catalog } from "@/lib/data/catalog";
import { dayKey, daysAgo } from "@/lib/demo/dates";
import { EXAMS } from "@/lib/exams";
import type { Attempt, AttemptSection, DemoState, DemoUser, MistakeCategory, MistakeRecord } from "@/lib/demo/types";
import * as api from "@/lib/api/student";
import { practiceQuestions, publicQuestion } from "@/lib/api/public";
import { apiFetch } from "@/lib/api/http";
import { PracticeQuestionSchema, levelForXp } from "@projectx/contracts";
import type { AttemptResult, MistakeItem, PatchMeInput, PublicSolution, SessionDetail, SessionListItem } from "@/lib/api/schemas";
import { toQuestion as publicToQuestion, solutionFromApi } from "@/lib/api/adapters/content";
import { fromAnswerResponse, toAnswerResponse, toPracticeQuestion } from "@/lib/api/adapters/practice";
import { CUET_SLUG, toDayActivity, toDemoUser, toMistakeRecords, toXpState } from "@/lib/api/adapters/student";
import { RELEASE } from "@/lib/release";
import { clearUserDrafts, deleteDraft, newClientId, readDraft, writeDraft, type Draft } from "./drafts";
import { DEFAULT_PREFS, readPrefs, writePrefs, type Prefs } from "./prefs";
import { registry } from "./registry";

/* ------------------------------------------------------------------ state */

/** Client-only list sessions (see "list sessions" below). */
const LIST_PREFIX = "list_";

const EMPTY: DemoState = { v: 2, user: null, attempts: {}, bookmarks: {}, review: {}, mistakes: {}, activity: {} };

export type AuthStatus = "loading" | "ready" | "signedOut" | "error";
export type SubmitState = { phase: "running" | "paused" | "done"; done: number; total: number; message?: string };

let state: DemoState = EMPTY;
let snapshot: DemoState | null = null; // null until the first auth/user load finishes
let status: AuthStatus = "loading";
let statusMessage = "";
let userId: string | null = null;
let prefs: Prefs = DEFAULT_PREFS;
let initStarted = false;
const submits = new Map<string, SubmitState>();
const pending = new Set<string>();
const listeners = new Set<() => void>();
let uiVersion = 0;

function emit() {
  uiVersion++;
  snapshot = status === "loading" ? null : { ...state };
  listeners.forEach((l) => l());
}
function set(next: DemoState) {
  state = next;
  emit();
}
function patchState(fn: (s: DemoState) => DemoState) {
  set(fn(state));
}

function subscribe(l: () => void) {
  listeners.add(l);
  ensureInit();
  const off = registry.subscribe(emit);
  return () => {
    listeners.delete(l);
    off();
  };
}

/** `null` until hydrated on the client (render a skeleton). */
export function useDemo(): DemoState | null {
  return useSyncExternalStore(subscribe, () => snapshot, () => null);
}
export function getDemoState() {
  return state;
}
const noopSubscribe = () => () => {};

export function useAuthStatus(): { status: AuthStatus; message: string } {
  const v = useSyncExternalStore(subscribe, () => uiVersion, () => 0);
  void v;
  // During hydration report what the server rendered ("loading"). The session may already be resolved in this module by
  // then; returning it straight away made the first client render differ from the HTML (React #418 on /pricing/).
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return hydrated ? { status, message: statusMessage } : { status: "loading", message: "" };
}
export function useSubmitState(attemptId: string): SubmitState | null {
  useSyncExternalStore(subscribe, () => uiVersion, () => 0);
  return submits.get(attemptId) ?? null;
}
export function usePending(attemptId: string, qid: string): boolean {
  useSyncExternalStore(subscribe, () => uiVersion, () => 0);
  return pending.has(`${attemptId}:${qid}`);
}
export function demoSaveFailed() {
  return draftSaveFailed;
}
let draftSaveFailed = false;

/* ------------------------------------------------------------------ init */

function ensureInit() {
  if (initStarted || typeof window === "undefined") return;
  initStarted = true;
  setTokenProvider(getAccessToken);
  onAuthChange(() => {
    // Signing in or up fires this before the form navigates on. Until the account has loaded, report "loading" rather
    // than the stale "signed out", or the next page's guard bounces a student who just signed up back to /login/.
    if (status === "signedOut") {
      status = "loading";
      emit();
    }
    void refreshAll();
  });
  void refreshAll();
}

export function retryLoad() {
  status = "loading";
  emit();
  void refreshAll();
}

function signedOut() {
  userId = null;
  prefs = DEFAULT_PREFS;
  seenReleases.clear();
  registry.clear();
  submits.clear();
  pending.clear();
  reservedIds.clear();
  status = "signedOut";
  statusMessage = "";
  state = EMPTY;
  emit();
}

let refreshing: Promise<void> | null = null;
let refreshAgain = false;
/** The access token the running (or last) load used. */
let loadedToken: string | null = null;
function refreshAll(): Promise<void> {
  // An auth change while a load is running (signing in before the first load finished) needs one more load: the running
  // one may have read the old token. Supabase also announces the session it restored on every page load; when that is
  // the token already in use, a second load would only fetch everything twice.
  if (refreshing) {
    refreshAgain = true;
    return refreshing;
  }
  refreshing = doRefresh().finally(async () => {
    refreshing = null;
    if (!refreshAgain) return;
    refreshAgain = false;
    const token = await getAccessToken().catch(() => null);
    if (status !== "ready" || token !== loadedToken) void refreshAll();
  });
  return refreshing;
}

async function doRefresh() {
  const token = await getAccessToken();
  loadedToken = token;
  if (!token) return signedOut();
  try {
    const [me] = await Promise.all([api.me(), registry.loadTaxonomy()]);
    // Auth events also fire for the same user (token refresh, tab regaining focus). Keep what is already loaded then:
    // wiping it lost in-memory sessions (single questions have no server copy) and showed "Session not found".
    const sameUser = userId === me.id && state.user !== null;
    userId = me.id;
    prefs = readPrefs(me.id);
    for (const stub of Object.values(prefs.reviewStubs)) if (!registry.getQuestion(stub.id)) registry.putQuestion(stub);
    const user = toDemoUser(me, prefs);
    if (user.lastSeenRelease !== undefined && seenReleases.has(RELEASE.id)) user.lastSeenRelease = RELEASE.id;
    status = "ready";
    statusMessage = "";
    set(sameUser ? { ...state, user, review: prefs.review, attempts: { ...state.attempts, ...loadLocalPapers(me.id) } } : { ...EMPTY, user, review: prefs.review, attempts: loadLocalPapers(me.id) });
    if (user.onboarded) await loadPrivate(user.exam);
  } catch (e) {
    if (isApiError(e) && e.status === 401) return signedOut();
    status = "error";
    statusMessage = isApiError(e) && e.code === "NETWORK" ? "We couldn't reach the server." : "Something went wrong loading your account.";
    emit();
  }
}

/* ------------------------------------------------------- derived server data */

function subjectOf(segment: string, name?: string): SubjectId | null {
  return subjectFromApi(segment, name)?.subject ?? null;
}

async function loadPrivate(exam: ExamId) {
  const from = dayKey(daysAgo(125));
  const [progress, streak, activity, bookmarks, mistakes, sessions] = await Promise.allSettled([
    api.progress(examToApi(exam)),
    api.streak(),
    api.activity(from, dayKey()),
    api.listBookmarks({ limit: 100 }).then((r) => r.data),
    api.listMistakes({ status: "all", limit: 100 }).then((r) => r.data),
    api.listSessions({ status: ["ACTIVE", "COMPLETED"], limit: 10 }).then((r) => r.data),
    refreshXp(),
  ]);
  const all = [progress, streak, activity, bookmarks, mistakes];
  for (const r of all) if (r.status === "rejected" && isApiError(r.reason) && r.reason.status === 401) return signedOut();
  if (all.every((r) => r.status === "rejected")) {
    status = "error";
    statusMessage = "We couldn't reach the server.";
    emit();
    return;
  }

  patchState((s) => {
    const next: DemoState = { ...s, server: s.server ?? { streak: null, chapters: [], subjects: [], weak: [] } };
    if (streak.status === "fulfilled") {
      const x = streak.value;
      next.server = { ...next.server!, streak: { current: x.current_streak, longest: x.longest_streak, todayAttempts: x.today_attempts, goalMetToday: x.goal_met_today } };
    }
    if (progress.status === "fulfilled") {
      const p = progress.value;
      const chapters: NonNullable<DemoState["server"]>["chapters"] = [];
      for (const c of p.chapters) {
        const hit = registry.chapterLookup(c.chapter.slug);
        if (hit) chapters.push({ subject: hit.subject, chapter: hit.chapter, answered: c.attempts, correct: c.correct });
      }
      const subjects: NonNullable<DemoState["server"]>["subjects"] = [];
      for (const x of p.subjects) {
        const sub = subjectOf(x.subject.segment, x.subject.name);
        if (!sub) continue;
        const prev = subjects.find((y) => y.subject === sub);
        if (prev) {
          prev.answered += x.attempts;
          prev.correct += x.correct;
        } else subjects.push({ subject: sub, answered: x.attempts, correct: x.correct });
      }
      const weak: NonNullable<DemoState["server"]>["weak"] = [];
      for (const w of p.weak_areas) {
        const hit = registry.chapterLookup(w.chapter.slug);
        if (hit) weak.push({ subject: hit.subject, chapter: hit.chapter, answered: w.attempts, accuracy: w.accuracy });
      }
      next.server = { ...next.server!, chapters, subjects, weak };
    }
    if (activity.status === "fulfilled") next.activity = toDayActivity(activity.value);
    if (bookmarks.status === "fulfilled") {
      next.bookmarks = Object.fromEntries(
        bookmarks.value.filter((b) => ownExam(b.question)).map((b) => (registry.stubFromSummary(b.question), [b.question.id, b.created_at])),
      );
    }
    if (mistakes.status === "fulfilled") {
      next.mistakes = mistakesFrom(mistakes.value.filter((m) => ownExam(m.question)));
      delete next.mistakesLocked;
    } else if (plusFeatureOf(mistakes.reason) === "mistake_notebook" && isApiError(mistakes.reason)) {
      // Without Plus the list is refused; only the count comes back. Drop anything kept from a lapsed pass.
      next.mistakes = {};
      next.mistakesLocked = (mistakes.reason.details as { count?: number } | undefined)?.count ?? 0;
    }
    // (mistakesFrom applies the local category overlay and registers list stubs)
    return next;
  });
  registry.touch();

  if (sessions.status === "fulfilled") void hydrateSessions(sessions.value);
}

/** The XP total from the server. An API without XP (404) leaves it unset, and the older derived number is shown. */
export async function refreshXp(): Promise<void> {
  const uid = userId;
  if (!uid) return;
  try {
    const xp = toXpState(await api.xp());
    if (userId === uid) patchState((s) => ({ ...s, xp }));
  } catch {
    /* keep the last known total */
  }
}

/** Show what an answer earned straight away; the next refresh replaces the sum with the server's. */
export function applyXp(earned: AttemptResult["xp"], key?: string): void {
  if (!earned) return;
  const total = state.xp?.total;
  if (total !== undefined && levelForXp(total + earned.earned).level > levelForXp(total).level) {
    toast(`Level ${levelForXp(total + earned.earned).level} reached`, { icon: "trophy", tone: "good" });
  }
  patchState((s) => ({
    ...s,
    ...(s.xp ? { xp: { ...s.xp, total: s.xp.total + earned.earned, today: s.xp.today + earned.earned, week: s.xp.week + earned.earned } } : {}),
    ...(key ? { earned: { ...s.earned, [key]: { xp: earned.earned, kind: earned.kind, goalDay: earned.goal_day } } } : {}),
  }));
}

/** Bookmarks and mistakes of exams this catalog does not serve (CUET UG) belong to their own screens, not the Notebook. */
function ownExam(q: { chapter: { slug: string } }): boolean {
  return examOfChapterSlug(q.chapter.slug) !== null;
}

function mistakesFrom(items: MistakeItem[]): Record<string, MistakeRecord> {
  const out = toMistakeRecords(items);
  for (const m of items) {
    registry.stubFromSummary(m.question);
    out[m.question.id] = { ...out[m.question.id]!, category: prefs.categories[m.question.id] ?? null };
  }
  return out;
}

let derivedTimer: number | undefined;
/** Debounced refresh of server-derived numbers after attempts. */
function refreshDerivedSoon(delay = 1200) {
  if (typeof window === "undefined") return;
  window.clearTimeout(derivedTimer);
  derivedTimer = window.setTimeout(() => {
    const exam = state.user?.exam;
    if (exam && state.user?.onboarded) void loadPrivateDerived(exam);
  }, delay);
}
async function loadPrivateDerived(exam: ExamId) {
  const sessions = state.attempts;
  await loadPrivate(exam);
  void sessions;
}

/* ----------------------------------------------------------------- sessions */

const SESSION_MODE = { chapter: "CHAPTER", subject: "SUBJECT", quick: "MIXED", mistakes: "MISTAKES", bookmarks: "BOOKMARKS" } as const;

type PaperRules = { countedNumerical?: number | null; numericalNegative?: string | null };

function sectionsFor(exam: ExamId, questionIds: string[], rules: PaperRules = {}): AttemptSection[] {
  const by = new Map<SubjectId, string[]>();
  for (const id of questionIds) {
    const q = registry.getQuestion(id);
    if (q) by.set(q.subject, [...(by.get(q.subject) ?? []), id]);
  }
  return [...by.entries()].map(([subject, ids]) => ({
    id: subject,
    name: catalog.subject(subject)?.name ?? subject,
    subject,
    questionIds: ids,
    // Display-only: the server's score is what results show (scoreAttempt prefers it).
    marking: withPaperMarking({ single_correct: { correct: 4, incorrect: -1, unattempted: 0, partial: false }, numerical: { correct: 4, incorrect: -1, unattempted: 0, partial: false }, multiple_correct: { correct: 4, incorrect: -2, unattempted: 0, partial: false }, ...EXAMS[exam].marking }, rules),
    ...(rules.countedNumerical ? { countBest: { type: "numerical" as const, n: rules.countedNumerical } } : {}),
  }));
}

/** A paper's own numerical negative mark (e.g. none in JEE Main 2021) replaces the exam default in the displayed rules. */
function withPaperMarking(m: AttemptSection["marking"], rules: PaperRules): AttemptSection["marking"] {
  if (rules.numericalNegative == null || !m.numerical) return m;
  return { ...m, numerical: { ...m.numerical, incorrect: -Number(rules.numericalNegative) } };
}

function titleFor(mode: string, qs: { subject: SubjectId; chapter: string }[]): string {
  if (mode === "MISTAKES") return "Mistake revision";
  if (mode === "BOOKMARKS") return "Bookmarked questions";
  const first = qs[0];
  if (first && qs.every((q) => q.subject === first.subject && q.chapter === first.chapter)) {
    const c = catalog.chapter(first.subject, first.chapter);
    if (c) return c.name;
  }
  if (first && qs.every((q) => q.subject === first.subject)) return `${catalog.subject(first.subject)?.name ?? first.subject} · quick practice`;
  return "Quick practice · mixed";
}

const blank = (questionId: string): Response => ({ questionId, answer: null, checked: false, markedForReview: false, visited: false, timeSpentSec: 0, savedAt: null });

type SessionLike = SessionDetail["session"] | SessionListItem;

/** Practice results carry no answer-key source: our own questions never have an official key, for past ones it stays "unknown". */
function toSolution(q: Question, s: PublicSolution): Solution {
  return solutionFromApi(q.id, s, "processed", new Map(q.options.flatMap((o) => (o.ref ? [[o.ref, o.id] as const] : []))), q.source.kind === "original" ? "derived" : "unknown");
}

function buildAttempt(session: SessionLike, allItems: SessionDetail["items"]): Attempt {
  // Items with an exam/subject this web build doesn't know are skipped, not fatal.
  const items: SessionDetail["items"] = [];
  const questions: Question[] = [];
  for (const item of allItems) {
    try {
      questions.push(toPracticeQuestion(item.question));
      items.push(item);
    } catch {
      /* unsupported exam/subject */
    }
  }
  registry.putQuestions(questions);
  const exam = examFromApi(items[0]?.question.exam.slug ?? "") ?? state.user?.exam ?? "jee-main";
  const draft = userId ? readDraft(userId, session.id) : null;
  const completed = session.status !== "ACTIVE";
  // The server only knows learning/test; a CBT attempt is a test the browser shows in the exam shell.
  const mode = draft?.mode === "cbt" ? "cbt" : (session.ui_mode ?? draft?.mode ?? "learning");
  const paper = session.mode === "PYQ_PAPER" ? (session.paper ?? null) : null;
  const responses: Record<string, Response> = {};
  let firstOpen = -1;
  items.forEach((item, i) => {
    const q = questions[i]!;
    const d = draft?.responses[q.id];
    const r = blank(q.id);
    if (item.attempt) {
      const at = item.attempt;
      registry.putOutcome(`${session.id}:${q.id}`, { isCorrect: at.is_correct, score: at.score });
      registry.putSolution(toSolution(q, at.solution));
      responses[q.id] = {
        ...r,
        answer: at.response ? fromAnswerResponse(q, at.response) : (d?.answer ?? null),
        checked: true,
        visited: true,
        markedForReview: d?.markedForReview ?? false,
        timeSpentSec: at.time_spent_ms != null ? Math.round(at.time_spent_ms / 1000) : (d?.timeSpentSec ?? 0),
        savedAt: at.submitted_at,
      };
    } else {
      if (firstOpen < 0) firstOpen = i;
      responses[q.id] = { ...r, answer: d?.answer ?? null, markedForReview: d?.markedForReview ?? false, visited: d?.visited ?? false, timeSpentSec: d?.timeSpentSec ?? 0, savedAt: d?.answer ? (d.savedAt ?? null) : null };
    }
  });
  const ids = questions.map((q) => q.id);
  const started = session.started_at;
  const listed = session as SessionListItem;
  return {
    id: session.id,
    exam,
    mode,
    kind: session.mode === "PYQ_PAPER" ? "paper" : "practice",
    ...(paper ? { paperId: paper.slug } : {}),
    title: draft?.title ?? paper?.title ?? titleFor(session.mode, questions),
    scope: { source: scopeFromMode(session.mode) },
    questionIds: ids,
    sections: sectionsFor(exam, ids, { countedNumerical: paper?.numerical_counted_per_subject ?? null, numericalNegative: paper?.numerical_negative_marks ?? null }),
    ...(paper?.counted_blocks?.length
      ? { countFirst: paper.counted_blocks.map((b) => ({ questionIds: b.question_ids.filter((id) => ids.includes(id)), n: b.count })) }
      : {}),
    durationSec: session.time_limit_sec ?? draft?.durationSec ?? null,
    startedAt: started,
    updatedAt: listed.last_activity_at ?? draft?.savedAt ?? started,
    submittedAt: completed ? ((session as SessionDetail["session"]).completed_at ?? listed.completed_at ?? started) : null,
    status: completed ? "submitted" : "in_progress",
    current: Math.min(ids.length - 1, Math.max(0, draft?.current ?? (firstOpen < 0 ? 0 : firstOpen))),
    elapsedSec: draft?.elapsedSec ?? 0,
    responses,
  };
}

function scopeFromMode(mode: string): NonNullable<Attempt["scope"]>["source"] {
  return mode === "CHAPTER" ? "chapter" : mode === "SUBJECT" ? "subject" : mode === "MISTAKES" ? "mistakes" : mode === "BOOKMARKS" ? "bookmarks" : "quick";
}

/** Load one session (items + attempts) into state. Server wins over any local draft. */
export async function loadSession(id: string): Promise<Attempt | null> {
  try {
    const d = await api.getSession(id);
    if (d.session.status === "ABANDONED") return null;
    const a = buildAttempt(d.session, d.items);
    const earned = d.xp_earned;
    patchState((s) => ({ ...s, attempts: { ...s.attempts, [id]: a }, ...(earned !== undefined ? { sessionXp: { ...s.sessionXp, [id]: earned } } : {}) }));
    return a;
  } catch (e) {
    handleError(e, "load");
    return null;
  }
}

async function hydrateSessions(all: SessionListItem[]) {
  // Sessions of exams this catalog does not serve (CUET UG) are shown on their own screens.
  const list = all.filter((s) => examFromApi(s.exam.slug) !== null);
  const active = list.filter((s) => s.status === "ACTIVE").slice(0, 3);
  const done = list.filter((s) => s.status === "COMPLETED").slice(0, 5);
  await Promise.allSettled([...active, ...done].map((s) => (state.attempts[s.id] ? Promise.resolve(null) : loadSession(s.id))));
}

/** On-demand load used by the session and results screens (deep link / reload / second device). */
export async function ensureAttempt(id: string): Promise<Attempt | null> {
  if (state.attempts[id]) return state.attempts[id]!;
  if (id.startsWith(LIST_PREFIX)) return restoreList(id);
  if (id.startsWith("single_") || id.startsWith("att_")) return null;
  return loadSession(id);
}

export class NoQuestionsError extends Error {
  constructor() {
    super("No eligible questions");
    this.name = "NoQuestionsError";
  }
}

export type StartOpts = {
  exam: ExamId;
  mode: "learning" | "test";
  title: string;
  questionIds: string[];
  scope?: Attempt["scope"];
  durationSec?: number | null;
  /** API mode: how many questions the server should pick (1..50, test mode <= 20). */
  count?: number;
  difficulty?: "easy" | "medium" | "hard";
  /** API mode: include questions already solved (default false). */
  includeSolved?: boolean;
  /** API mode: previous-year questions from these years only (inclusive). */
  yearFrom?: number;
  yearTo?: number;
  /** API mode: only the past questions of this recurring pattern (its slug); needs the pattern's own chapter in `scope`. */
  pattern?: string;
};

export async function startPractice(opts: StartOpts): Promise<string> {
  const src = opts.scope?.source ?? "quick";
  if (src === "single") return startSingle(opts);
  if (src === "review") throw new Error("The review list can't start a session yet.");
  const exam = opts.exam;
  const body: Parameters<typeof api.createSession>[0] = {
    client_request_id: newClientId(),
    mode: SESSION_MODE[src],
    exam: examToApi(exam),
    size: Math.max(1, Math.min(opts.mode === "test" ? 20 : 50, opts.count ?? (opts.questionIds.length || 10))),
    filters: {
      ...(opts.difficulty ? { difficulty: [opts.difficulty.toUpperCase() as "EASY" | "MEDIUM" | "HARD"] } : {}),
      ...(opts.yearFrom ? { year_from: opts.yearFrom } : {}),
      ...(opts.yearTo ? { year_to: opts.yearTo } : {}),
      exclude_correct: src === "bookmarks" || src === "mistakes" ? false : !opts.includeSolved,
    },
    ui_mode: opts.mode,
    ...(opts.pattern ? { pattern: opts.pattern } : {}),
    ...(opts.durationSec ? { time_limit_sec: Math.max(60, Math.round(opts.durationSec)) } : {}),
  };
  if (opts.scope?.subject) {
    const sub = registry.apiSubject(exam, opts.scope.subject);
    if (sub) body.subject = sub.apiSlug;
  }
  if (opts.scope?.chapter && opts.scope.subject) {
    const ch = registry.apiChapter(exam, opts.scope.subject, opts.scope.chapter);
    if (ch) {
      body.chapter = ch.apiSlug;
      body.subject = ch.subjectApiSlug;
    }
  }
  try {
    const created = await api.createSession(body);
    const a = buildAttempt(
      { ...created.session, completed_at: null },
      created.questions.map((question) => ({ question, attempt: null })),
    );
    const attempt: Attempt = { ...a, mode: opts.mode, title: opts.title || a.title, durationSec: opts.durationSec ?? a.durationSec, scope: opts.scope ?? a.scope, startedAt: created.session.started_at };
    if (userId) writeDraft(userId, attempt.id, { v: 1, current: 0, elapsedSec: 0, savedAt: new Date().toISOString(), responses: {}, mode: opts.mode, durationSec: attempt.durationSec, title: attempt.title });
    patchState((s) => ({ ...s, attempts: { ...s.attempts, [attempt.id]: attempt } }));
    track("session_started", { mode: opts.mode });
    return attempt.id;
  } catch (e) {
    if (isApiError(e) && e.status === 422 && (e.details as { reason?: string } | undefined)?.reason === "NO_QUESTIONS") throw new NoQuestionsError();
    if (isApiError(e) && e.code === "QUOTA_EXCEEDED") throw new QuotaExceededError(e.details as QuotaDetails);
    const locked = plusFeatureOf(e);
    if (locked) throw new PlusFeatureError(locked);
    handleError(e, "start");
    throw e;
  }
}

/**
 * Adopt a session the server created for another feature (diagnostic, checkpoint, plan item) so the player opens it with the
 * right title and timer instead of a generic one. Same bookkeeping as `startPractice`.
 */
export function adoptSession(
  created: { session: Omit<SessionDetail["session"], "completed_at">; questions: SessionDetail["items"][number]["question"][] },
  title: string,
): string {
  const a = buildAttempt({ ...created.session, completed_at: null }, created.questions.map((question) => ({ question, attempt: null })));
  const attempt: Attempt = { ...a, title, startedAt: created.session.started_at };
  if (userId) writeDraft(userId, attempt.id, { v: 1, current: 0, elapsedSec: 0, savedAt: new Date().toISOString(), responses: {}, mode: attempt.mode, durationSec: attempt.durationSec, title });
  patchState((s) => ({ ...s, attempts: { ...s.attempts, [attempt.id]: attempt } }));
  return attempt.id;
}

/** One question, no server session: attempts are posted without `session_id`. */
function startSingle(opts: StartOpts): string {
  const qid = opts.questionIds[0];
  const q = qid ? registry.getQuestion(qid) : null;
  if (!q || !qid) throw new Error("Question not loaded");
  const id = `single_${qid}_${Date.now().toString(36)}`;
  const t = new Date().toISOString();
  const a: Attempt = {
    id,
    exam: opts.exam,
    mode: "learning",
    kind: "practice",
    title: opts.title || "Single question",
    scope: { source: "single" },
    questionIds: [qid],
    sections: sectionsFor(opts.exam, [qid]),
    durationSec: null,
    startedAt: t,
    updatedAt: t,
    submittedAt: null,
    status: "in_progress",
    current: 0,
    elapsedSec: 0,
    responses: { [qid]: blank(qid) },
  };
  patchState((s) => ({ ...s, attempts: { ...s.attempts, [id]: a } }));
  return id;
}

/** Question id inside a single-question session id (`single_<questionId>_<time>`), else null. */
export function singleQuestionId(attemptId: string): string | null {
  const m = /^single_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})_[a-z0-9]+$/.exec(attemptId);
  return m ? m[1]! : null;
}

/**
 * Slug of a question's free public page, looked up by question id (the API answers an id with a redirect to the
 * slug, which the browser follows here). Null when the question has no public page (e.g. AI-checked practice items).
 */
export async function publicSlugForQuestion(questionId: string): Promise<string | null> {
  const res = await fetch(`${browserBaseUrl()}/public/questions/${encodeURIComponent(questionId)}`, { headers: { Accept: "application/json" } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Question lookup failed (${res.status})`);
  const body = (await res.json()) as { data?: { slug?: unknown } };
  return typeof body.data?.slug === "string" ? body.data.slug : null;
}

/** Public question page -> practice: load the question (no solution is kept) and start a single attempt. */
export async function startSingleBySlug(slug: string, exam: ExamId, hint: { subject?: SubjectId; chapter?: string } = {}): Promise<string> {
  let r = await publicQuestion(slug);
  if (r.status === "moved") r = await publicQuestion(r.slug);
  // Verified questions come from their public page. AI-checked practice items have none (404), so find them in the
  // practice list, which serves every published free question without its answer.
  const q = r.status === "ok" ? publicToQuestion(r.data) : await findPracticeQuestion(slug, exam, hint);
  if (!q) throw new Error("Question not found");
  registry.putQuestions([q]); // deliberately not putSolution: the answer is revealed only via an attempt
  return startSingle({ exam: q.exams[0] ?? exam, mode: "learning", title: "Single question", questionIds: [q.id], scope: { source: "single" } });
}

/** Looks a question up by slug in GET /practice/questions, narrowed to its chapter when known (one or two pages). */
async function findPracticeQuestion(slug: string, exam: ExamId, hint: { subject?: SubjectId; chapter?: string }): Promise<Question | null> {
  await registry.loadTaxonomy();
  // A question id (shared single-question link): ask for exactly that question.
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(slug)) {
    const one = await practiceQuestions({ exam: examToApi(exam), id: slug, limit: 1 });
    return one.data[0] ? toPracticeQuestion(one.data[0]) : null;
  }
  const ch = hint.subject && hint.chapter ? registry.apiChapter(exam, hint.subject, hint.chapter) : null;
  let cursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    const r = await practiceQuestions({ exam: examToApi(exam), ...(ch ? { chapter: ch.apiSlug } : {}), limit: 50, ...(cursor ? { cursor } : {}) });
    const hit = r.data.find((x) => x.slug === slug || x.id === slug); // a question id also works (shared links)
    if (hit) return toPracticeQuestion(hit);
    cursor = r.meta?.page?.next_cursor ?? undefined;
    if (!cursor || r.data.length === 0) break;
  }
  return null;
}

/* ------------------------------------------------------- list sessions (client) */

/**
 * A practice session over an ordered list the student was looking at (a page of the problem library, a chapter list):
 * Previous/Next walk the list, starting at the item they opened. Nothing is created on the server up front; each Check
 * posts a standalone attempt (POST /practice/attempts without session_id), so progress, streaks and the mistake
 * notebook update exactly as for any other answer. Items resolve lazily: a library problem becomes a concrete question
 * (GET /problems/{n}/next) only when the student reaches it, with the neighbours prefetched. The list itself is kept in
 * sessionStorage, so a reload in the same tab rebuilds it (answers already checked stay on the server).
 */
export type ListItem = { questionId: string } | { problem: number };
export type StartListOpts = { exam: ExamId; title: string; items: ListItem[]; startIndex?: number; scope?: Attempt["scope"] };

const PROBLEM_REF = "problem:";
const QUESTION_REF = "question:";
const listKey = (id: string) => `projectx-list-v1:${id}`;
const isPlaceholder = (qid: string) => qid.startsWith(PROBLEM_REF) || qid.startsWith(QUESTION_REF);
const resolving = new Map<string, Promise<void>>();

const refOf = (it: ListItem) => ("questionId" in it ? (registry.getQuestion(it.questionId) ? it.questionId : `${QUESTION_REF}${it.questionId}`) : `${PROBLEM_REF}${it.problem}`);

export async function startList(opts: StartListOpts): Promise<string> {
  const ids = [...new Set(opts.items.map(refOf))];
  if (!ids.length) throw new NoQuestionsError();
  const id = `${LIST_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const start = Math.max(0, Math.min(ids.length - 1, opts.startIndex ?? 0));
  const t = nowIso();
  const a: Attempt = {
    id,
    exam: opts.exam,
    mode: "learning",
    kind: "practice",
    title: opts.title,
    scope: opts.scope ?? { source: "quick" },
    questionIds: ids,
    sections: sectionsFor(opts.exam, ids.filter((q) => !isPlaceholder(q))),
    durationSec: null,
    startedAt: t,
    updatedAt: t,
    submittedAt: null,
    status: "in_progress",
    current: start,
    elapsedSec: 0,
    responses: Object.fromEntries(ids.map((q, i) => [q, { ...blank(q), visited: i === start }])),
  };
  patchState((s) => ({ ...s, attempts: { ...s.attempts, [id]: a } }));
  saveList(a);
  await resolveItem(id, start);
  const now = state.attempts[id];
  if (!now || isPlaceholder(now.questionIds[now.current] ?? "")) {
    discardList(id);
    throw new Error("Couldn't open that question");
  }
  void resolveAround(id, now.current);
  track("session_started", { mode: "learning" });
  return id;
}

/** Fetch the concrete question behind a placeholder and swap it into the list in place. */
function resolveItem(attemptId: string, index: number): Promise<void> {
  const a = state.attempts[attemptId];
  const ref = a?.questionIds[index];
  if (!a || !ref || !isPlaceholder(ref)) return Promise.resolve();
  const key = `${attemptId}:${ref}`;
  const running = resolving.get(key);
  if (running) return running;
  const p = (async () => {
    try {
      const q = ref.startsWith(PROBLEM_REF) ? await problemQuestion(Number(ref.slice(PROBLEM_REF.length))) : await questionById(ref.slice(QUESTION_REF.length), a.exam);
      if (!q) return;
      registry.putQuestions([q]); // never a solution: the answer is revealed only through an attempt
      patchState((s) => {
        const cur = s.attempts[attemptId];
        const i = cur ? cur.questionIds.indexOf(ref) : -1;
        if (!cur || i < 0) return s;
        const dup = cur.questionIds.includes(q.id);
        const questionIds = dup ? cur.questionIds.filter((x) => x !== ref) : cur.questionIds.map((x) => (x === ref ? q.id : x));
        const responses = { ...cur.responses };
        const r = responses[ref];
        delete responses[ref];
        if (!dup) responses[q.id] = { ...(r ?? blank(q.id)), questionId: q.id };
        const next: Attempt = {
          ...cur,
          questionIds,
          responses,
          current: Math.min(cur.current, questionIds.length - 1),
          sections: sectionsFor(cur.exam, questionIds.filter((x) => !isPlaceholder(x))),
        };
        saveList(next);
        return { ...s, attempts: { ...s.attempts, [attemptId]: next } };
      });
    } catch (e) {
      handleError(e, "load", true);
    } finally {
      resolving.delete(key);
    }
  })();
  resolving.set(key, p);
  return p;
}

/** The current item now, its neighbours in the background. */
async function resolveAround(attemptId: string, index: number) {
  await resolveItem(attemptId, index);
  const cur = state.attempts[attemptId]?.current ?? index;
  void resolveItem(attemptId, cur + 1);
  void resolveItem(attemptId, cur - 1);
}

async function problemQuestion(n: number): Promise<Question> {
  const token = await getAccessToken();
  const r = await apiFetch(`/problems/${n}/next`, { schema: PracticeQuestionSchema, token, base: "browser" });
  return toPracticeQuestion(r.data);
}

async function questionById(id: string, exam: ExamId): Promise<Question | null> {
  const r = await practiceQuestions({ exam: examToApi(exam), id, limit: 1 });
  return r.data[0] ? toPracticeQuestion(r.data[0]) : null;
}

type StoredList = { exam: ExamId; title: string; scope: Attempt["scope"]; ids: string[]; current: number; startedAt: string };

function saveList(a: Attempt) {
  try {
    const v: StoredList = { exam: a.exam, title: a.title, scope: a.scope, ids: a.questionIds, current: a.current, startedAt: a.startedAt };
    sessionStorage.setItem(listKey(a.id), JSON.stringify(v));
  } catch {
    /* private mode / full storage: the list still works until the tab closes */
  }
}
function clearList(id: string) {
  try {
    sessionStorage.removeItem(listKey(id));
  } catch {
    /* ignore */
  }
}
function discardList(id: string) {
  clearList(id);
  patchState((s) => {
    const attempts = { ...s.attempts };
    delete attempts[id];
    return { ...s, attempts };
  });
}

/** Rebuild a list after a reload: every question becomes a placeholder again and resolves as the student moves. */
async function restoreList(id: string): Promise<Attempt | null> {
  let v: StoredList | null = null;
  try {
    v = JSON.parse(sessionStorage.getItem(listKey(id)) ?? "null") as StoredList | null;
  } catch {
    v = null;
  }
  if (!v || !v.ids?.length) return null;
  const ids = v.ids.map((q) => (isPlaceholder(q) || registry.getQuestion(q) ? q : `${QUESTION_REF}${q}`));
  const current = Math.max(0, Math.min(ids.length - 1, v.current));
  const a: Attempt = {
    id,
    exam: v.exam,
    mode: "learning",
    kind: "practice",
    title: v.title,
    scope: v.scope,
    questionIds: ids,
    sections: sectionsFor(v.exam, ids.filter((q) => !isPlaceholder(q))),
    durationSec: null,
    startedAt: v.startedAt,
    updatedAt: nowIso(),
    submittedAt: null,
    status: "in_progress",
    current,
    elapsedSec: 0,
    responses: Object.fromEntries(ids.map((q, i) => [q, { ...blank(q), visited: i === current }])),
  };
  patchState((s) => ({ ...s, attempts: { ...s.attempts, [id]: a } }));
  await resolveAround(id, current);
  return state.attempts[id] ?? null;
}

/* ------------------------------------------------------- demo papers (flagged) */

const papersKey = (uid: string) => `projectx-demo-papers-v1:${uid}`;
function loadLocalPapers(uid: string): Record<string, Attempt> {
  if (flags.papers !== "demo") return {};
  try {
    const raw = localStorage.getItem(papersKey(uid));
    return raw ? (JSON.parse(raw) as Record<string, Attempt>) : {};
  } catch {
    return {};
  }
}
function saveLocalPapers() {
  if (!userId || flags.papers !== "demo") return;
  try {
    localStorage.setItem(papersKey(userId), JSON.stringify(Object.fromEntries(Object.entries(state.attempts).filter(([, a]) => a.local))));
  } catch {
    /* demo data is best effort */
  }
}

/** What starting an API paper needs, remembered from the paper list (GET /public/papers). */
const paperInfo = new Map<string, { exam: ExamId; title: string; durationSec: number }>();
export function rememberPapers(list: { slug: string; title: string; exam: ExamId; durationMin: number }[]) {
  for (const p of list) paperInfo.set(p.slug, { exam: p.exam, title: p.title, durationSec: p.durationMin * 60 });
}

/** API papers (flag "on"): a full paper is a PYQ_PAPER server session; the Free monthly allowance is enforced there. */
async function startServerPaper(slug: string, mode: "cbt" | "test" | "learning", retryOf?: string): Promise<string> {
  const prev = retryOf ? state.attempts[retryOf] : undefined;
  const info = paperInfo.get(slug) ?? (prev ? { exam: prev.exam, title: prev.title, durationSec: prev.durationSec ?? 3 * 3600 } : null);
  if (!info) throw new Error(`Unknown paper ${slug}`);
  const timed = mode !== "learning";
  try {
    const created = await api.createSession({
      client_request_id: newClientId(),
      mode: "PYQ_PAPER",
      exam: examToApi(info.exam),
      paper: slug,
      ui_mode: timed ? "test" : "learning",
      ...(timed ? { time_limit_sec: info.durationSec } : {}),
    });
    const a = buildAttempt(
      { ...created.session, completed_at: null },
      created.questions.map((question) => ({ question, attempt: null })),
    );
    const attempt: Attempt = {
      ...a,
      mode,
      kind: "paper",
      paperId: slug,
      title: info.title,
      durationSec: timed ? info.durationSec : null,
      ...(retryOf ? { retryOf } : {}),
      startedAt: created.session.started_at,
    };
    if (userId) writeDraft(userId, attempt.id, { v: 1, current: 0, elapsedSec: 0, savedAt: new Date().toISOString(), responses: {}, mode, durationSec: attempt.durationSec, title: attempt.title });
    patchState((s) => ({ ...s, attempts: { ...s.attempts, [attempt.id]: attempt } }));
    track("session_started", { mode });
    return attempt.id;
  } catch (e) {
    if (isApiError(e) && e.code === "QUOTA_EXCEEDED") throw new QuotaExceededError(e.details as QuotaDetails);
    const locked = plusFeatureOf(e);
    if (locked) throw new PlusFeatureError(locked);
    handleError(e, "start", true); // both callers show their own message; a second toast said the same thing
    throw e;
  }
}

export async function startPaper(paperId: string, mode: "cbt" | "test" | "learning", retryOf?: string): Promise<string> {
  if (flags.papers === "on") return startServerPaper(paperId, mode, retryOf);
  if (flags.papers !== "demo") throw new Error("Papers are not available yet.");
  const p = catalog.paper(paperId);
  if (!p) throw new Error(`Unknown paper ${paperId}`);
  const id = `att_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const t = new Date().toISOString();
  const questionIds = p.sections.flatMap((s) => s.questionIds);
  const a: Attempt = {
    id,
    exam: p.exam,
    mode,
    kind: "paper",
    title: p.title,
    paperId,
    ...(retryOf ? { retryOf } : {}),
    questionIds,
    sections: p.sections.map((s) => ({ ...s })),
    durationSec: mode === "learning" ? null : p.durationMinutes * 60,
    startedAt: t,
    updatedAt: t,
    submittedAt: null,
    status: "in_progress",
    current: 0,
    elapsedSec: 0,
    responses: Object.fromEntries(questionIds.map((q) => [q, blank(q)])),
    local: true,
  };
  patchState((s) => ({ ...s, attempts: { ...s.attempts, [id]: a } }));
  saveLocalPapers();
  return id;
}

/* --------------------------------------------------------------- local edits */

/** Sessions that live only in this browser: one question (`single_`) or a list (`list_`). Answers post as standalone attempts. */
export const isClientSession = (id: string) => id.startsWith("single_") || id.startsWith(LIST_PREFIX);
const isLocal = (a: Attempt) => Boolean(a.local) || isClientSession(a.id);
const nowIso = () => new Date().toISOString();

function persistDraft(a: Attempt) {
  if (a.local) return saveLocalPapers();
  if (a.id.startsWith(LIST_PREFIX)) return saveList(a);
  if (!userId || a.id.startsWith("single_")) return;
  const prev = readDraft(userId, a.id);
  const responses: Draft["responses"] = {};
  for (const [qid, r] of Object.entries(a.responses)) {
    responses[qid] = {
      answer: r.answer,
      markedForReview: r.markedForReview,
      visited: r.visited,
      timeSpentSec: r.timeSpentSec,
      savedAt: r.savedAt ?? undefined,
      clientAttemptId: prev?.responses[qid]?.clientAttemptId,
    };
  }
  draftSaveFailed = !writeDraft(userId, a.id, { v: 1, current: a.current, elapsedSec: a.elapsedSec, savedAt: nowIso(), responses, mode: a.mode, durationSec: a.durationSec, title: a.title });
}

function patchAttempt(id: string, fn: (a: Attempt) => Attempt) {
  const a = state.attempts[id];
  if (!a || a.status === "submitted") return;
  const next = { ...fn(a), updatedAt: nowIso() };
  set({ ...state, attempts: { ...state.attempts, [id]: next } });
  persistDraft(next);
}

export function setResponse(attemptId: string, qid: string, patch: Partial<Response>) {
  patchAttempt(attemptId, (a) => {
    const prev = a.responses[qid] ?? blank(qid);
    if (prev.checked && patch.answer !== undefined) return a; // locked once the server has the answer
    const next = { ...prev, ...patch, savedAt: patch.answer !== undefined ? nowIso() : prev.savedAt };
    return { ...a, responses: { ...a.responses, [qid]: next } };
  });
}

export function setCurrent(attemptId: string, index: number) {
  patchAttempt(attemptId, (a) => {
    const i = Math.max(0, Math.min(a.questionIds.length - 1, index));
    const qid = a.questionIds[i]!;
    const r = a.responses[qid] ?? blank(qid);
    return { ...a, current: i, responses: { ...a.responses, [qid]: { ...r, visited: true } } };
  });
  if (attemptId.startsWith(LIST_PREFIX)) void resolveAround(attemptId, state.attempts[attemptId]?.current ?? index);
}

export function tick(attemptId: string, qid: string, seconds: number) {
  patchAttempt(attemptId, (a) => {
    const r = a.responses[qid] ?? blank(qid);
    return { ...a, elapsedSec: a.elapsedSec + seconds, responses: { ...a.responses, [qid]: { ...r, timeSpentSec: r.timeSpentSec + seconds } } };
  });
}

/* ---------------------------------------------------------- checking / submit */

/** Reserved ids also live in memory so a failed localStorage write can't mint a new id on retry. */
const reservedIds = new Map<string, string>();

function reserveClientId(a: Attempt, qid: string): string {
  const memKey = `${userId ?? ""}:${a.id}:${qid}`;
  if (!userId || a.local) {
    const id = reservedIds.get(memKey) ?? newClientId();
    reservedIds.set(memKey, id);
    return id;
  }
  const d = readDraft(userId, a.id) ?? { v: 1 as const, current: a.current, elapsedSec: a.elapsedSec, savedAt: nowIso(), responses: {} };
  const cur = d.responses[qid] ?? { answer: a.responses[qid]?.answer ?? null, markedForReview: false, visited: true, timeSpentSec: 0 };
  const id = cur.clientAttemptId ?? reservedIds.get(memKey) ?? newClientId();
  reservedIds.set(memKey, id);
  // Written BEFORE the request so a retry after a network failure is idempotent.
  d.responses[qid] = { ...cur, clientAttemptId: id };
  writeDraft(userId, a.id, d);
  return id;
}

function applyResult(a: Attempt, qid: string, res: AttemptResult) {
  const q = registry.getQuestion(qid);
  if (q) registry.putSolution(toSolution(q, res.solution));
  registry.putOutcome(`${a.id}:${qid}`, { isCorrect: res.is_correct, score: res.score });
  applyXp(res.xp, `${a.id}:${qid}`);
  const cur = state.attempts[a.id];
  if (!cur) return;
  const r = cur.responses[qid] ?? blank(qid);
  set({
    ...state,
    attempts: {
      ...state.attempts,
      [a.id]: { ...cur, updatedAt: nowIso(), responses: { ...cur.responses, [qid]: { ...r, checked: true, savedAt: res.submitted_at } } },
    },
  });
  registry.touch();
  refreshDerivedSoon();
}

export async function postOne(a: Attempt, qid: string): Promise<AttemptResult | "already"> {
  const q = registry.getQuestion(qid);
  const r = a.responses[qid];
  if (!q || !r?.answer) throw new Error("nothing to send");
  const response = toAnswerResponse(q, r.answer);
  if (!response) throw new ApiError(400, "VALIDATION_ERROR", "Invalid answer");
  const clientAttemptId = reserveClientId(a, qid);
  try {
    return await api.submitAttempt({
      client_attempt_id: clientAttemptId,
      question_id: qid,
      ...(isClientSession(a.id) ? {} : { session_id: a.id }),
      response,
      time_spent_ms: Math.max(0, Math.min(10_800_000, Math.round(r.timeSpentSec * 1000))),
    });
  } catch (e) {
    // Server wins: a lost-response retry with an edited answer hits IDEMPOTENCY_CONFLICT; reload instead of pausing forever.
    if (isApiError(e) && (e.code === "ALREADY_ATTEMPTED" || e.code === "IDEMPOTENCY_CONFLICT")) return "already";
    throw e;
  }
}

/**
 * A signed-in student answered on a public question page: record it as a standalone attempt (POST /practice/attempts,
 * no session) so it counts for progress, streaks and the mistake notebook like any other answer. The page grades in
 * the browser against the same official key; the server stays the authority. Resolves to the server's verdict, or null
 * when nothing was recorded (signed out, invalid answer, network error).
 */
export async function recordStandaloneAttempt(input: { questionId: string; response: AnswerResponseInput; timeSpentSec: number }): Promise<{ isCorrect: boolean } | null> {
  if (!userId) return null;
  try {
    const res = await api.submitAttempt({
      client_attempt_id: newClientId(),
      question_id: input.questionId,
      response: input.response,
      time_spent_ms: Math.max(0, Math.min(10_800_000, Math.round(input.timeSpentSec * 1000))),
    });
    applyXp(res.xp);
    refreshDerivedSoon();
    return { isCorrect: res.is_correct };
  } catch (e) {
    handleError(e, "check", true);
    return null;
  }
}
export type AnswerResponseInput = Parameters<typeof api.submitAttempt>[0]["response"];

/** Learning mode "Check": store the attempt on the server, then show what it returns. */
export async function checkAnswer(attemptId: string, qid: string): Promise<void> {
  const a = state.attempts[attemptId];
  const r = a?.responses[qid];
  const key = `${attemptId}:${qid}`;
  if (!a || a.mode !== "learning" || a.status === "submitted" || !r?.answer || r.checked || pending.has(key)) return;
  const q = registry.getQuestion(qid);
  if (q && !toAnswerResponse(q, r.answer)) {
    toast("Enter a number such as 12.5 before checking", { icon: "alert", tone: "warn" });
    return;
  }
  pending.add(key);
  emit();
  try {
    const res = await postOne(a, qid);
    if (res === "already") {
      if (!isClientSession(a.id)) await loadSession(a.id);
      toast("This question was already answered", { icon: "info" });
    } else applyResult(a, qid, res);
  } catch (e) {
    handleError(e, "check");
  } finally {
    pending.delete(key);
    emit();
  }
}

const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/**
 * Finish a session. Test mode posts every answered, unsent question one by one
 * (each with a pre-reserved `client_attempt_id`), then completes the session.
 * Returns true when finished; false when paused (call again to retry).
 */
export async function submitAttempt(attemptId: string): Promise<boolean> {
  const a0 = state.attempts[attemptId];
  if (!a0 || a0.status === "submitted") return true;
  if (isLocal(a0)) {
    // A list may hold items the student never reached (still placeholders): results show only real questions.
    const kept = a0.questionIds.filter((q) => !isPlaceholder(q));
    const done: Attempt = { ...a0, questionIds: kept, sections: sectionsFor(a0.exam, kept), current: Math.min(a0.current, Math.max(0, kept.length - 1)), status: "submitted", submittedAt: nowIso(), updatedAt: nowIso() };
    patchState((s) => ({ ...s, attempts: { ...s.attempts, [attemptId]: done } }));
    if (attemptId.startsWith(LIST_PREFIX)) clearList(attemptId);
    saveLocalPapers();
    return true;
  }
  const queue = a0.questionIds.filter((qid) => a0.responses[qid]?.answer && !a0.responses[qid]!.checked && registry.getQuestion(qid));
  const total = queue.length;
  let done = 0;
  const setSubmit = (s: SubmitState | null) => {
    if (s) submits.set(attemptId, s);
    else submits.delete(attemptId);
    emit();
  };
  setSubmit({ phase: "running", done, total });
  let needReload = false;
  for (const qid of queue) {
    for (let tries = 0; ; tries++) {
      const a = state.attempts[attemptId]!;
      try {
        const res = await postOne(a, qid);
        if (res === "already") needReload = true;
        else applyResult(a, qid, res);
        break;
      } catch (e) {
        if (isApiError(e) && e.status === 429 && tries < 6) {
          const wait = Math.min(e.retryAfterSec ?? 5, 30);
          setSubmit({ phase: "running", done, total, message: `Slowing down for ${Math.ceil(wait)}s…` });
          await sleep(wait * 1000);
          continue;
        }
        if (isApiError(e) && e.status === 401) {
          setSubmit(null);
          handleError(e, "submit");
          return false;
        }
        if (isApiError(e) && e.code === "VALIDATION_ERROR" && e.status === 400) break; // unsendable answer: skip it
        setSubmit({ phase: "paused", done, total, message: isApiError(e) && e.code === "NETWORK" ? "Connection lost. Your answers are saved on this device." : "The server didn't accept that yet." });
        return false;
      }
    }
    done++;
    setSubmit({ phase: "running", done, total });
  }
  try {
    if (!isClientSession(attemptId)) {
      const finished = await api.completeSession(attemptId);
      const earned = finished.xp_earned;
      if (earned !== undefined) patchState((s) => ({ ...s, sessionXp: { ...s.sessionXp, [attemptId]: earned } }));
      track("session_completed");
    }
  } catch (e) {
    if (!(isApiError(e) && e.code === "INVALID_STATE_TRANSITION")) {
      setSubmit({ phase: "paused", done, total, message: "Couldn't finish the session yet. Retry to complete it." });
      return false;
    }
  }
  if (needReload && !isClientSession(attemptId)) await loadSession(attemptId);
  patchState((s) => {
    const a = s.attempts[attemptId];
    return a ? { ...s, attempts: { ...s.attempts, [attemptId]: { ...a, status: "submitted", submittedAt: nowIso(), updatedAt: nowIso() } } } : s;
  });
  if (userId) deleteDraft(userId, attemptId);
  setSubmit({ phase: "done", done, total });
  refreshDerivedSoon(0);
  return true;
}

export async function discardAttempt(attemptId: string): Promise<void> {
  const a = state.attempts[attemptId];
  if (!a || a.status === "submitted") return;
  if (!isLocal(a)) {
    try {
      await api.abandonSession(attemptId);
    } catch (e) {
      if (!(isApiError(e) && (e.code === "NOT_FOUND" || e.code === "INVALID_STATE_TRANSITION"))) {
        handleError(e, "discard");
        return;
      }
    }
  }
  patchState((s) => {
    const attempts = { ...s.attempts };
    delete attempts[attemptId];
    return { ...s, attempts };
  });
  if (userId) deleteDraft(userId, attemptId);
  saveLocalPapers();
}

/* ------------------------------------------------------------------ lists */

export async function toggleBookmark(qid: string): Promise<void> {
  const had = Boolean(state.bookmarks[qid]);
  const prevMap = state.bookmarks;
  const next = { ...prevMap };
  if (had) delete next[qid];
  else next[qid] = nowIso();
  patchState((s) => ({ ...s, bookmarks: next }));
  try {
    if (had) await api.removeBookmark(qid);
    else await api.addBookmark(qid);
  } catch (e) {
    patchState((s) => ({ ...s, bookmarks: prevMap })); // rollback
    toast(had ? "Couldn't remove the bookmark" : "Couldn't save the bookmark", { icon: "alert", tone: "warn" });
    handleError(e, "bookmark", true);
  }
}

function savePrefs(next: Prefs) {
  prefs = next;
  if (userId) writePrefs(userId, next);
}

export function toggleReview(qid: string) {
  const review = { ...state.review };
  const reviewStubs = { ...prefs.reviewStubs };
  if (review[qid]) {
    delete review[qid];
    delete reviewStubs[qid];
  } else {
    review[qid] = nowIso();
    const q = registry.getQuestion(qid);
    if (q) reviewStubs[qid] = { ...q, blocks: undefined, options: [], assets: [], stem: q.stem.slice(0, 200) };
  }
  savePrefs({ ...prefs, review, reviewStubs });
  patchState((s) => ({ ...s, review }));
}

export function setMistakeCategory(qid: string, category: MistakeCategory | null) {
  const categories = { ...prefs.categories };
  if (category) categories[qid] = category;
  else delete categories[qid];
  savePrefs({ ...prefs, categories });
  patchState((s) => (s.mistakes[qid] ? { ...s, mistakes: { ...s.mistakes, [qid]: { ...s.mistakes[qid]!, category } } } : s));
}

export async function removeMistake(qid: string): Promise<void> {
  const prev = state.mistakes;
  const m = { ...prev };
  delete m[qid];
  patchState((s) => ({ ...s, mistakes: m }));
  try {
    await api.dismissMistake(qid);
  } catch (e) {
    patchState((s) => ({ ...s, mistakes: prev }));
    handleError(e, "mistake", true);
  }
}

/* ------------------------------------------------------------------ account */

export async function updateUser(patch: Partial<DemoUser>): Promise<void> {
  if (!state.user) return;
  const prevUser = state.user;
  patchState((s) => (s.user ? { ...s, user: { ...s.user, ...patch } } : s));
  if (patch.cosmetic !== undefined) savePrefs({ ...prefs, cosmetic: patch.cosmetic });
  const body: PatchMeInput = {};
  if (patch.name !== undefined) body.display_name = patch.name.trim().slice(0, 60) || null;
  if (patch.dailyGoal !== undefined) body.daily_goal_attempts = Math.max(1, Math.min(500, Math.round(patch.dailyGoal)));
  // Choosing a JEE/NEET exam also leaves CUET; choosing CUET ({ cuet: true }) keeps `exam` as the JEE/NEET exam to return to.
  const cuet = patch.cuet ?? (patch.exam !== undefined ? false : Boolean(prevUser.cuet));
  const examNow = patch.exam ?? prevUser.exam;
  const examChanged = patch.exam !== undefined || cuet !== Boolean(prevUser.cuet);
  if (examChanged) {
    patchState((s) => (s.user ? { ...s, user: { ...s.user, cuet } } : s));
    body.target_exam = cuet ? CUET_SLUG : examToApi(examNow);
  }
  if (patch.classLevel !== undefined) body.class_level = patch.classLevel;
  if (patch.leaderboardVisibility !== undefined) body.leaderboard_visibility = patch.leaderboardVisibility;
  if (!Object.keys(body).length) return;
  try {
    await api.patchMe(body);
    if (examChanged) {
      await api.putExamPreferences({ preferences: examPreferences(Boolean(cuet), examNow) });
      if (!cuet) void loadPrivate(examNow);
    }
  } catch (e) {
    patchState((s) => ({ ...s, user: prevUser }));
    toast("Couldn't save that change. Try again.", { icon: "alert", tone: "warn" });
    handleError(e, "profile", true);
  }
}

/** Releases acknowledged in this visit: a failed save must not bring the announcement back until the next one. */
const seenReleases = new Set<string>();

/** Saves on the account that this student has seen a release's "What's new". */
export async function saveNickname(value: string | null): Promise<string | null> {
  try {
    const me = await api.patchMe({ leaderboard_alias: value });
    patchState((s) => (s.user ? { ...s, user: { ...s.user, nickname: me.leaderboard_alias ?? null } } : s));
    return null;
  } catch {
    return "Couldn't save it. Try again.";
  }
}

export async function acknowledgeRelease(id: string): Promise<void> {
  seenReleases.add(id);
  patchState((s) => (s.user ? { ...s, user: { ...s.user, lastSeenRelease: id } } : s));
  for (let tries = 0; tries < 2; tries++) {
    try {
      await api.patchMe({ last_seen_release: id });
      return;
    } catch (e) {
      if (!isApiError(e) || e.code !== "NETWORK") return;
      await sleep(3000);
    }
  }
}

/**
 * The account's exam preferences: the current exam is primary. A CUET student keeps their JEE/NEET exam as a
 * non-primary preference, so switching back restores it.
 */
function examPreferences(cuet: boolean, exam: ExamId) {
  return cuet ? [{ exam: CUET_SLUG, is_primary: true }, { exam: examToApi(exam), is_primary: false }] : [{ exam: examToApi(exam), is_primary: true }];
}

export async function completeOnboarding(patch: Partial<DemoUser>): Promise<void> {
  if (!state.user) return;
  const firstTime = !state.user.onboarded;
  const user = { ...state.user, ...patch };
  // Only what the student chose is saved. "Skip for now" passes no class or goal, so the account keeps its own values
  // instead of the screen's defaults. The exam is always sent: progress and exam preferences are keyed by it.
  const body: PatchMeInput = {
    target_exam: user.cuet ? CUET_SLUG : examToApi(user.exam),
    ...(patch.dailyGoal !== undefined ? { daily_goal_attempts: Math.max(1, Math.min(500, Math.round(patch.dailyGoal))) } : {}),
    ...(patch.classLevel !== undefined ? { class_level: patch.classLevel } : {}),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
    onboarding_completed: true,
    // Accepting the Terms is recorded silently: signing up or in is the acceptance (no age choice).
    consent: { terms_version: TERMS_VERSION },
    // A new student gets onboarding, not a list of what changed before they arrived.
    ...(firstTime && state.user.lastSeenRelease !== undefined ? { last_seen_release: RELEASE.id } : {}),
  };
  try {
    await api.patchMe(body);
    await api.putExamPreferences({ preferences: examPreferences(Boolean(user.cuet), user.exam) });
  } catch (e) {
    handleError(e, "onboarding");
    throw e;
  }
  patchState((s) => ({ ...s, user: { ...user, onboarded: true, ...(body.last_seen_release ? { lastSeenRelease: body.last_seen_release } : {}) } }));
  // Onboarding completes once per account, whether it was made with email or Google: count the new account here, with
  // the prompt that led to it ("direct" when none did).
  if (firstTime) track("signup_completed", { context: signupSource() });
  const channel = firstTime && visitChannel();
  if (channel) track("signup_source", { context: channel });
  void loadPrivate(user.exam);
}

export async function signOut(): Promise<void> {
  const uid = userId;
  await authSignOut();
  if (uid) clearUserDrafts(uid);
  signedOut();
}

/** Mock-mode entry point; API mode signs in through /login/. */
export function demoLogin() {
  /* intentionally a no-op in API mode */
}

export async function reportQuestion(questionId: string, reason: string, text: string): Promise<void> {
  const body = `[REPORT:${reason}] ${text}`.trim().slice(0, 4000);
  await api.postDoubt({ body, question_id: questionId });
}

/* ------------------------------------------------------------------ errors */

let lastToast = 0;
function handleError(e: unknown, what: string, quiet = false) {
  if (!isApiError(e)) return;
  if (e.status === 401) {
    void authSignOut().then(signedOut);
    return;
  }
  const now = Date.now();
  if (quiet || now - lastToast < 1500) return;
  lastToast = now;
  if (e.code === "ACCOUNT_REQUIRED") toast("Create an account to continue", { icon: "info", tone: "warn" });
  else if (e.status === 429) toast(`Too many requests. Try again in ${Math.ceil(e.retryAfterSec ?? 5)}s`, { icon: "clock", tone: "warn" });
  else if (e.code === "NETWORK") toast("You appear to be offline. Your work is saved on this device.", { icon: "alert", tone: "warn" });
  else if (what !== "load") toast("Something went wrong. Please try again.", { icon: "alert", tone: "warn" });
}

/* ---------------------------------------------------------------- selectors */

export function attemptsList(s: DemoState) {
  return Object.values(s.attempts).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export function inProgress(s: DemoState) {
  return attemptsList(s).filter((a) => a.status === "in_progress");
}

export function pickQuestions(): string[] {
  // The server picks questions in API mode; kept for signature compatibility.
  return [];
}

export { dayKey };
