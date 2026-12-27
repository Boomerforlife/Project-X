"use client";

/**
 * CUET UG timed mock (/cbt/cuet/?mock=<slug>) or past paper (/cbt/cuet/?paper=<slug>, a PYQ_PAPER session), inside the mascot-free, ad-free exam layout (CLAUDE.md §6B/§6C).
 *
 * - Instructions first; the session (and the server clock) starts only when the student presses Start.
 * - The countdown is anchored on the server's `started_at` + `time_limit_sec`, so a reload never resets it.
 * - No answers, solutions or hints during the attempt: nothing is posted until submission.
 * - Answers live in component state and are backed up to localStorage per session (crash/reload recovery only).
 * - Submission posts one attempt per answered question with a `client_attempt_id` fixed in the backup before the
 *   first post, so a retry after a network failure replays instead of double-posting. ALREADY_ATTEMPTED counts as
 *   saved. If some answers fail, they stay queued with a retry; nothing is discarded.
 * - Auto-submits at 0:00. Fullscreen is offered, never required.
 */
import { useRouter, useSearchParams } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CuetMockSummary, CuetTestPattern, PaperSummary, PracticeQuestion, SessionCreated, SessionSummary } from "@projectx/contracts";
import { CUET_ROUTES } from "@/components/cuet/meta";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Dialog } from "@/components/ui/Primitives";
import { CUET_EXAM, cuetMocksForViewer, cuetOverview, startCuetMock } from "@/lib/api/cuet";
import { isApiError } from "@/lib/api/errors";
import { listPapers } from "@/lib/api/public";
import { completeSession, createSession, getSession, submitAttempt } from "@/lib/api/student";
import { cn } from "@/lib/cn";
import { refreshXp } from "@/lib/demo/store";
import {
  PALETTE_LABEL,
  classifySubmitError,
  crossedWarning,
  formatClock,
  formatMarks,
  isAnswered,
  newUuid,
  paletteCounts,
  paletteStatus,
  planSubmission,
  queueSummary,
  remainingMs,
  toggleOption,
  type Draft,
  type MockBackup,
  type PaletteStatus,
  type SubmitQueue,
} from "./logic";
import { clearBackup, createMockRequestId, forgetMockRequest, loadBackup, saveBackup, storedMockRequestId, useBackupHealthy } from "./storage";
import { CuetGate, ErrorPanel, QuietLoading, QuestionView, StatePanel } from "./ui";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function CuetMockEntry() {
  return (
    <CuetGate fallback={<QuietLoading label="Loading your mock test" />}>
      <Loader />
    </CuetGate>
  );
}

function Loader() {
  const sp = useSearchParams();
  if (sp.has("session")) return <SessionLoader />;
  return sp.has("paper") ? <PaperLoader /> : <MockLoader />;
}

type LoaderState =
  | { phase: "loading" }
  | { phase: "instructions"; mock: CuetMockSummary }
  | { phase: "starting"; mock: CuetMockSummary | null }
  | { phase: "error"; error: unknown }
  | { phase: "ready"; data: Awaited<ReturnType<typeof startCuetMock>> };

/** Start or replay (same request id) a mock session; never throws. */
async function openMock(slug: string, requestId: string): Promise<LoaderState> {
  try {
    const data = await startCuetMock(slug, requestId);
    if (data.session.status !== "ACTIVE") {
      // Already submitted (e.g. in another tab): the next start is a new attempt.
      forgetMockRequest(slug);
      clearBackup(data.session.id);
    }
    return { phase: "ready", data };
  } catch (e) {
    if (isApiError(e) && e.code === "IDEMPOTENCY_CONFLICT") forgetMockRequest(slug);
    return { phase: "error", error: e };
  }
}

function MockLoader() {
  const sp = useSearchParams();
  const router = useRouter();
  const raw = sp.get("mock") ?? "";
  const slug = SLUG.test(raw) && raw.length <= 120 ? raw : null;
  const fresh = sp.get("new") === "1";
  const [state, setState] = useState<LoaderState>({ phase: "loading" });
  const [nonce, setNonce] = useState(0);

  const startClicked = (s: string, mock: CuetMockSummary) => {
    setState({ phase: "starting", mock });
    void openMock(s, createMockRequestId(s)).then(setState);
  };

  useEffect(() => {
    if (!slug) return;
    if (fresh) {
      // "Retry as a new attempt": drop the old request id, then load the instructions for a brand-new session.
      forgetMockRequest(slug);
      router.replace(CUET_ROUTES.mock(slug), { scroll: false });
      return;
    }
    let live = true;
    const stored = storedMockRequestId(slug);
    if (stored) {
      void openMock(slug, stored).then((st) => live && setState(st));
      return () => {
        live = false;
      };
    }
    (async () => {
      try {
        const list = await cuetMocksForViewer();
        if (!live) return;
        const mock = list.find((m) => m.slug === slug);
        if (!mock) setState({ phase: "error", error: { status: 404, code: "NOT_FOUND" } });
        else setState({ phase: "instructions", mock });
      } catch (e) {
        if (live) setState({ phase: "error", error: e });
      }
    })();
    return () => {
      live = false;
    };
  }, [slug, fresh, router, nonce]);

  if (!slug) {
    return <StatePanel title="Choose a mock test" body="Open a mock from your CUET UG dashboard." actions={<ButtonLink href={CUET_ROUTES.dashboard}>CUET UG dashboard</ButtonLink>} />;
  }
  if (state.phase === "loading" || state.phase === "starting") return <QuietLoading label={state.phase === "starting" ? "Opening your mock test" : "Loading the instructions"} />;
  if (state.phase === "error") {
    const e = state.error as { status?: number; code?: string };
    if (e && e.status === 404 && !isApiError(state.error)) {
      return (
        <StatePanel
          title="Mock test not found"
          body="This mock is not published, or the link is old. Published mocks for your subjects are listed on your dashboard."
          actions={<ButtonLink href={CUET_ROUTES.dashboard}>CUET UG dashboard</ButtonLink>}
        />
      );
    }
    return (
      <ErrorPanel
        error={state.error}
        what="this mock test"
        onRetry={() => {
          setState({ phase: "loading" });
          setNonce((n) => n + 1);
        }}
        extra={
          <ButtonLink href={CUET_ROUTES.dashboard} variant="secondary">
            CUET UG dashboard
          </ButtonLink>
        }
      />
    );
  }
  if (state.phase === "instructions") {
    return <Instructions mock={state.mock} onStart={() => startClicked(slug, state.mock)} />;
  }
  const { data } = state;
  if (data.session.status !== "ACTIVE") {
    return (
      <StatePanel
        icon="check"
        title="You have already submitted this attempt"
        body="Your answers were saved. See your result, or take the mock again as a new attempt (your earlier score is kept)."
        actions={
          <>
            <ButtonLink href={CUET_ROUTES.results(data.session.id)}>See results</ButtonLink>
            <ButtonLink href={`${CUET_ROUTES.mock(slug)}&new=1`} variant="secondary">
              Start a new attempt
            </ButtonLink>
          </>
        }
      />
    );
  }
  if (data.questions.length === 0) {
    return <StatePanel title="This mock has no questions yet" body="Nothing was recorded. Try another mock from your dashboard." actions={<ButtonLink href={CUET_ROUTES.dashboard}>CUET UG dashboard</ButtonLink>} />;
  }
  return <Exam key={data.session.id} data={data} slug={slug} test={{ title: data.mock.title, subject: data.mock.subject.name, durationMin: data.mock.duration_min, noun: "mock" }} />;
}

// ------------------------------------------------------------------------------------------------------- instructions

function Instructions({ mock, onStart }: { mock: CuetMockSummary; onStart: () => void }) {
  const [agreed, setAgreed] = useState(false);
  if (mock.locked) {
    return (
      <StatePanel
        icon="zap"
        title="This mock is part of Tabby Plus"
        body={`${mock.title} needs an active Tabby Plus pass. Free mocks, if any, are on your dashboard.`}
        actions={
          <>
            <ButtonLink href={`/pricing/?next=${encodeURIComponent(CUET_ROUTES.mock(mock.slug))}`} variant="plus">
              See Tabby Plus
            </ButtonLink>
            <ButtonLink href={CUET_ROUTES.dashboard} variant="secondary">
              CUET UG dashboard
            </ButtonLink>
          </>
        }
      />
    );
  }
  return (
    <main id="main" className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
      <p className="eyebrow">CUET UG mock test &middot; {mock.subject.name}</p>
      <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{mock.title}</h1>
      {mock.description && <p className="mt-3 text-fg-muted">{mock.description}</p>}

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
        {[
          ["Questions", String(mock.question_count)],
          ["Duration", `${mock.duration_min} min`],
          ["Marking", `${formatMarks(mock.marks_correct)} / ${formatMarks(-Math.abs(mock.marks_wrong))}`],
          ["Maximum", String(mock.max_score)],
        ].map(([k, v]) => (
          <div key={k} className="bg-surface px-4 py-3">
            <dt className="text-xs text-fg-muted">{k}</dt>
            <dd className="mt-1 font-display text-lg font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="ins-h" className="mt-8">
        <h2 id="ins-h" className="text-lg font-semibold">
          Instructions
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-fg-soft">
          {mock.instructions.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
          <li>
            Each correct answer gets {formatMarks(mock.marks_correct)}, each wrong answer {formatMarks(-Math.abs(mock.marks_wrong))}, and an unanswered
            question 0.
          </li>
          <li>The timer starts when you press Start and keeps running if you close or reload the page. At 0:00 your answers are submitted automatically.</li>
          <li>Answers, solutions and hints are shown only after you submit.</li>
        </ol>
      </section>

      <label className="mt-8 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line px-4 py-3">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4 accent-[var(--fg)]" />
        <span>I have read the instructions.</span>
      </label>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" onClick={onStart} disabled={!agreed}>
          Start the mock
        </Button>
        <ButtonLink href={CUET_ROUTES.dashboard} size="lg" variant="secondary">
          Not now
        </ButtonLink>
      </div>
    </main>
  );
}

// -------------------------------------------------------------------------------------------------------- past papers

/** Local storage key of a past-paper attempt (request id and answer backup), apart from mock slugs. */
const paperKey = (slug: string) => `paper:${slug}`;
const subjectName = (p: PaperSummary) => p.sections[0]?.subject.name.replace(/^CUET UG\s*/i, "") ?? "CUET UG";

type PaperInfo = { paper: PaperSummary; pattern: CuetTestPattern | null };
type PaperState =
  | { phase: "loading" }
  | { phase: "instructions"; info: PaperInfo }
  | { phase: "starting" }
  | { phase: "error"; error: unknown }
  | { phase: "ready"; data: SessionCreated; info: PaperInfo };

/** Start or replay (same request id) a full-paper session, timed at the paper's duration; never throws. */
async function openPaper(info: PaperInfo, requestId: string): Promise<PaperState> {
  const key = paperKey(info.paper.slug);
  try {
    const data = await createSession({
      client_request_id: requestId,
      mode: "PYQ_PAPER",
      exam: CUET_EXAM,
      paper: info.paper.slug,
      ui_mode: "test",
      time_limit_sec: info.paper.duration_min * 60,
    });
    if (data.session.status !== "ACTIVE") {
      forgetMockRequest(key);
      clearBackup(data.session.id);
    }
    return { phase: "ready", data, info };
  } catch (e) {
    if (isApiError(e) && e.code === "IDEMPOTENCY_CONFLICT") forgetMockRequest(key);
    return { phase: "error", error: e };
  }
}

function PaperLoader() {
  const sp = useSearchParams();
  const router = useRouter();
  const raw = sp.get("paper") ?? "";
  const slug = SLUG.test(raw) && raw.length <= 120 ? raw : null;
  const fresh = sp.get("new") === "1";
  const [state, setState] = useState<PaperState>({ phase: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!slug) return;
    if (fresh) {
      // "Retry as a new attempt": drop the old request id, then show the instructions for a brand-new session.
      forgetMockRequest(paperKey(slug));
      router.replace(CUET_ROUTES.paper(slug), { scroll: false });
      return;
    }
    let live = true;
    (async () => {
      try {
        const [papers, overview] = await Promise.all([listPapers(CUET_EXAM), cuetOverview()]);
        if (!live) return;
        const paper = papers.data.find((p) => p.slug === slug);
        if (!paper) return setState({ phase: "error", error: { status: 404, code: "NOT_FOUND" } });
        const info = { paper, pattern: overview.data.pattern };
        const stored = storedMockRequestId(paperKey(slug));
        if (stored) {
          const st = await openPaper(info, stored);
          if (live) setState(st);
        } else setState({ phase: "instructions", info });
      } catch (e) {
        if (live) setState({ phase: "error", error: e });
      }
    })();
    return () => {
      live = false;
    };
  }, [slug, fresh, router, nonce]);

  const back = (
    <ButtonLink href={CUET_ROUTES.pastPapers} variant="secondary">
      CUET UG past papers
    </ButtonLink>
  );
  if (!slug) return <StatePanel title="Choose a past paper" body="Open a paper from the CUET UG past papers page." actions={back} />;
  if (state.phase === "loading" || state.phase === "starting") return <QuietLoading label={state.phase === "starting" ? "Opening the paper" : "Loading the instructions"} />;
  if (state.phase === "error") {
    const e = state.error as { status?: number; code?: string };
    if (e && e.status === 404 && !isApiError(state.error)) {
      return <StatePanel title="Past paper not found" body="This paper is not published, or the link is old. Published papers are listed on the past papers page." actions={back} />;
    }
    return (
      <ErrorPanel
        error={state.error}
        what="this paper"
        onRetry={() => {
          setState({ phase: "loading" });
          setNonce((n) => n + 1);
        }}
        extra={back}
      />
    );
  }
  if (state.phase === "instructions") {
    const info = state.info;
    return (
      <PaperInstructions
        info={info}
        onStart={() => {
          setState({ phase: "starting" });
          void openPaper(info, createMockRequestId(paperKey(info.paper.slug))).then(setState);
        }}
      />
    );
  }
  const { data, info } = state;
  if (data.session.status !== "ACTIVE") {
    return (
      <StatePanel
        icon="check"
        title="You have already submitted this attempt"
        body="Your answers were saved. See your result, or take the paper again as a new attempt (your earlier score is kept)."
        actions={
          <>
            <ButtonLink href={CUET_ROUTES.results(data.session.id)}>See results</ButtonLink>
            <ButtonLink href={`${CUET_ROUTES.paper(info.paper.slug)}&new=1`} variant="secondary">
              Start a new attempt
            </ButtonLink>
          </>
        }
      />
    );
  }
  if (data.questions.length === 0) return <StatePanel title="This paper has no questions yet" body="Nothing was recorded. Try another paper." actions={back} />;
  return (
    <Exam
      key={data.session.id}
      data={data}
      slug={paperKey(info.paper.slug)}
      test={{ title: info.paper.title, subject: subjectName(info.paper), durationMin: info.paper.duration_min, noun: "paper" }}
    />
  );
}

function PaperInstructions({ info, onStart }: { info: PaperInfo; onStart: () => void }) {
  const [agreed, setAgreed] = useState(false);
  const { paper: p, pattern } = info;
  return (
    <main id="main" className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
      <p className="eyebrow">CUET UG past paper &middot; {subjectName(p)}</p>
      <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{p.title}</h1>

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
        {[
          ["Questions", String(p.question_count)],
          ["Duration", `${p.duration_min} min`],
          ...(pattern
            ? [
                ["Marking", `${formatMarks(pattern.marks_correct)} / ${formatMarks(-Math.abs(pattern.marks_wrong))}`],
                ["Maximum", String(p.question_count * pattern.marks_correct)],
              ]
            : []),
        ].map(([k, v]) => (
          <div key={k} className="bg-surface px-4 py-3">
            <dt className="text-xs text-fg-muted">{k}</dt>
            <dd className="mt-1 font-display text-lg font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="pins-h" className="mt-8">
        <h2 id="pins-h" className="text-lg font-semibold">
          Instructions
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-fg-soft">
          <li>Each question is shown as NTA printed it. Choose option (1), (2), (3) or (4).</li>
          <li>Answers are scored against NTA&rsquo;s official final answer key. Questions NTA dropped are left out, so a paper can have fewer questions than NTA set.</li>
          {pattern && (
            <li>
              Each correct answer gets {formatMarks(pattern.marks_correct)}, each wrong answer {formatMarks(-Math.abs(pattern.marks_wrong))}, and an unanswered question 0.
            </li>
          )}
          <li>The timer starts when you press Start and keeps running if you close or reload the page. At 0:00 your answers are submitted automatically.</li>
          <li>Answers are shown only after you submit.</li>
        </ol>
      </section>

      <label className="mt-8 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line px-4 py-3">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4 accent-[var(--fg)]" />
        <span>I have read the instructions.</span>
      </label>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" onClick={onStart} disabled={!agreed}>
          Start the paper
        </Button>
        <ButtonLink href={CUET_ROUTES.pastPapers} size="lg" variant="secondary">
          Not now
        </ButtonLink>
      </div>
    </main>
  );
}

// ------------------------------------------------------------------------------------------------- a session by id

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * An existing timed CUET session opened by id (?session=<uuid>): a study-plan diagnostic, checkpoint or timed drill. The
 * API created it (timer, questions); this only resumes it in the exam shell. `from=plan` sends the student back to the
 * plan after submitting instead of to the result page.
 */
function SessionLoader() {
  const sp = useSearchParams();
  const raw = sp.get("session") ?? "";
  const id = UUID.test(raw) ? raw : null;
  const fromPlan = sp.get("from") === "plan";
  const [state, setState] = useState<{ phase: "loading" } | { phase: "error"; error: unknown } | { phase: "ready"; data: Awaited<ReturnType<typeof getSession>> }>({ phase: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!id) return;
    let live = true;
    getSession(id).then(
      (data) => live && setState({ phase: "ready", data }),
      (error) => live && setState({ phase: "error", error }),
    );
    return () => {
      live = false;
    };
  }, [id, nonce]);

  const back = fromPlan ? (
    <ButtonLink href="/plan/?exam=cuet" variant="secondary">
      Back to your study plan
    </ButtonLink>
  ) : (
    <ButtonLink href={CUET_ROUTES.dashboard} variant="secondary">
      CUET UG dashboard
    </ButtonLink>
  );
  if (!id) return <StatePanel title="Test not found" body="This link is incomplete. Open the test again from your study plan." actions={back} />;
  if (state.phase === "loading") return <QuietLoading label="Opening your test" />;
  if (state.phase === "error") return <ErrorPanel error={state.error} what="this test" onRetry={() => setNonce((n) => n + 1)} extra={back} />;
  const { session, items } = state.data;
  if (session.status !== "ACTIVE") {
    return (
      <StatePanel
        icon="check"
        title="You have already submitted this test"
        body="Your answers were saved."
        actions={
          <>
            {fromPlan ? <ButtonLink href="/plan/?exam=cuet">Back to your study plan</ButtonLink> : null}
            <ButtonLink href={CUET_ROUTES.results(session.id)} variant={fromPlan ? "secondary" : "primary"}>
              See results
            </ButtonLink>
          </>
        }
      />
    );
  }
  if (items.length === 0) return <StatePanel title="This test has no questions" body="Nothing was recorded." actions={back} />;
  const limit = session.time_limit_sec ?? items.length * 150;
  return (
    <Exam
      key={session.id}
      data={{ session, questions: items.map((i) => i.question) }}
      slug={`session:${session.id}`}
      test={{ title: session.mode === "MIXED" ? "Study plan test" : "Timed drill", subject: fromPlan ? "Study plan" : "Practice", durationMin: Math.ceil(limit / 60), noun: "test", done: fromPlan ? "/plan/?exam=cuet" : undefined }}
    />
  );
}


// --------------------------------------------------------------------------------------------------------------- exam

type Phase = "exam" | "submitting" | "partial";

/** What the exam header shows; `slug` is the local storage key (a mock slug, or "paper:<slug>"). */
type ExamInfo = { title: string; subject: string; durationMin: number; noun: "mock" | "paper" | "test"; done?: string };

function Exam({ data, slug, test }: { data: { session: SessionSummary; questions: PracticeQuestion[] }; slug: string; test: ExamInfo }) {
  const router = useRouter();
  const { session, questions } = data;
  const sessionId = session.id;
  const limitSec = session.time_limit_sec ?? test.durationMin * 60;
  const restored = useMemo(() => loadBackup(sessionId), [sessionId]);

  const [answers, setAnswers] = useState<Record<string, Draft>>(() => restored?.answers ?? {});
  const [marked, setMarked] = useState<Set<string>>(() => new Set(restored?.marked ?? []));
  const [current, setCurrent] = useState(() => Math.min(restored?.current ?? 0, questions.length - 1));
  // The question on screen counts as visited; go() adds the others.
  const [visited, setVisited] = useState<Set<string>>(() => new Set([...(restored?.visited ?? []), questions[Math.min(restored?.current ?? 0, questions.length - 1)]!.id]));
  const [queue, setQueue] = useState<SubmitQueue | null>(() => restored?.queue ?? null);
  const [phase, setPhase] = useState<Phase>(() => (restored?.queue ? "partial" : "exam"));
  const [finishError, setFinishError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const backupOk = useBackupHealthy();
  const [alertMsg, setAlertMsg] = useState("");
  const [politeMsg, setPoliteMsg] = useState("");
  const [warning, setWarning] = useState<string | null>(null);
  const prevRemaining = useRef<number | null>(null);
  const timeSpent = useRef<Record<string, number>>({});
  const queueRef = useRef<SubmitQueue | null>(queue);
  const running = useRef(false);
  /** Set once the server confirmed the submission and the backup was cleared: never write it back. */
  const finished = useRef(false);

  const remaining = remainingMs(session.started_at, limitSec, now);
  const q = questions[current]!;

  // Backup on every change (and synchronously when the submission queue changes; see setQueueBoth).
  const snapshot = useCallback(
    (over: Partial<MockBackup> = {}): MockBackup => ({
      v: 1,
      sessionId,
      slug,
      answers,
      marked: [...marked],
      visited: [...visited],
      current,
      queue: queueRef.current,
      savedAt: Date.now(),
      ...over,
    }),
    [sessionId, slug, answers, marked, visited, current],
  );
  useEffect(() => {
    if (!finished.current) saveBackup(snapshot());
  }, [snapshot, queue]);

  // Clock: the display is recomputed from the server anchor every second (no drift); time per question only while visible.
  const currentId = q.id;
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
      if (document.visibilityState === "visible") timeSpent.current[currentId] = (timeSpent.current[currentId] ?? 0) + 1000;
    }, 1000);
    return () => window.clearInterval(id);
  }, [currentId]);

  // Leaving mid-exam: the browser's own "leave site?" prompt. Answers are backed up regardless.
  useEffect(() => {
    const onBefore = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, []);

  const setQueueBoth = useCallback(
    (qq: SubmitQueue | null) => {
      queueRef.current = qq;
      setQueue(qq);
      if (!finished.current) saveBackup(snapshot({ queue: qq }));
    },
    [snapshot],
  );

  const finishSession = useCallback(async () => {
    try {
      await completeSession(sessionId);
    } catch (e) {
      // Already completed counts as done; anything else: keep everything and offer a retry.
      if (!(isApiError(e) && e.code === "INVALID_STATE_TRANSITION")) {
        setFinishError(true);
        setPhase("partial");
        return;
      }
    }
    finished.current = true;
    void refreshXp();
    forgetMockRequest(slug);
    clearBackup(sessionId);
    router.replace(test.done ?? CUET_ROUTES.results(sessionId));
  }, [sessionId, slug, router, test.done]);

  /** Post every pending answer (a small pool), then complete the session. Safe to call again after a failure. */
  const runSubmission = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setConfirmOpen(false);
    setPaletteOpen(false);
    setFinishError(false);
    setPhase("submitting");
    let qq = planSubmission(questions, answers, queueRef.current, newUuid);
    setQueueBoth(qq); // ids are in the backup before the first request leaves
    let closed = false;
    const pending = Object.values(qq).filter((i) => i.status === "pending");
    let cursor = 0;
    const worker = async () => {
      while (cursor < pending.length && !closed) {
        const it = pending[cursor++]!;
        try {
          await submitAttempt({
            client_attempt_id: it.clientAttemptId,
            question_id: it.questionId,
            session_id: sessionId,
            response: it.response,
            ...(timeSpent.current[it.questionId] ? { time_spent_ms: Math.min(10_800_000, Math.round(timeSpent.current[it.questionId]!)) } : {}),
          });
          qq = { ...qq, [it.questionId]: { ...it, status: "done" } };
        } catch (e) {
          const outcome = classifySubmitError(isApiError(e) ? e : null);
          if (outcome === "done") qq = { ...qq, [it.questionId]: { ...it, status: "done" } };
          else if (outcome === "rejected") qq = { ...qq, [it.questionId]: { ...it, status: "rejected", message: isApiError(e) ? e.message : "Refused" } };
          else if (outcome === "closed") closed = true;
          // "retry": stays pending
        }
        setQueueBoth(qq);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    running.current = false;
    const sum = queueSummary(qq);
    if (closed) {
      // The session was already submitted elsewhere: the server's copy is final.
      finished.current = true;
      forgetMockRequest(slug);
      clearBackup(sessionId);
      router.replace(test.done ?? CUET_ROUTES.results(sessionId));
      return;
    }
    if (sum.pending > 0 || sum.rejected > 0) {
      setPhase("partial");
      setAlertMsg(sum.pending > 0 ? `${sum.pending} answers are not saved yet. They are kept on this device. Try again.` : "Some answers were refused by the server.");
      return;
    }
    await finishSession();
  }, [questions, answers, sessionId, slug, router, setQueueBoth, finishSession, test.done]);

  // Timer warnings and auto-submit.
  useEffect(() => {
    const t = crossedWarning(prevRemaining.current, remaining);
    prevRemaining.current = remaining;
    if (t) {
      const msg = t >= 600_000 ? "10 minutes left." : "1 minute left. Your answers will be submitted automatically at 0:00.";
      setAlertMsg(msg);
      setWarning(msg);
    }
    if (remaining <= 0 && phase === "exam" && !running.current) {
      setAlertMsg("Time is up. Submitting your answers.");
      void runSubmission();
    }
  }, [remaining, phase, runSubmission]);

  // Back online during a partial submission: try again once by itself.
  useEffect(() => {
    if (phase !== "partial") return;
    const onOnline = () => void runSubmission();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [phase, runSubmission]);

  const statusOf = (qid: string): PaletteStatus => paletteStatus({ visited: visited.has(qid), answered: isAnswered(answers[qid]), marked: marked.has(qid) });
  const statuses = questions.map((x) => statusOf(x.id));
  const counts = paletteCounts(statuses);
  const answeredTotal = counts.answered + counts["answered-marked"];

  const go = (i: number) => {
    if (i >= 0 && i < questions.length) {
      setCurrent(i);
      const id = questions[i]!.id;
      setVisited((v) => (v.has(id) ? v : new Set(v).add(id)));
    }
    setPaletteOpen(false);
  };
  const setAnswer = useCallback(
    (d: Draft | null) =>
      setAnswers((cur) => {
        const n = { ...cur };
        if (d) n[currentId] = d;
        else delete n[currentId];
        return n;
      }),
    [currentId],
  );
  const saveNext = () => {
    if (isAnswered(answers[q.id])) setPoliteMsg(`Answer for question ${current + 1} saved.`);
    if (current < questions.length - 1) go(current + 1);
  };
  const markNext = () => {
    setMarked((m) => {
      const n = new Set(m);
      if (n.has(q.id)) n.delete(q.id);
      else n.add(q.id);
      return n;
    });
    setPoliteMsg(marked.has(q.id) ? `Question ${current + 1} unmarked.` : `Question ${current + 1} marked for review.`);
    if (!marked.has(q.id) && current < questions.length - 1) go(current + 1);
  };
  const clear = () => {
    setAnswer(null);
    setPoliteMsg(`Response for question ${current + 1} cleared.`);
  };

  // Fullscreen is optional: offered where the browser supports it, hidden after a refusal.
  const fsSupported = useSyncExternalStore(
    () => () => {},
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );
  const [fsRefused, setFsRefused] = useState(false);
  const fsAvailable = fsSupported && !fsRefused;
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFsRefused(true);
      setPoliteMsg("Full screen isn't available here. You can continue normally.");
    }
  };

  const live = (
    <>
      <p role="alert" className="sr-only">
        {alertMsg}
      </p>
      <p aria-live="polite" className="sr-only">
        {politeMsg}
      </p>
    </>
  );

  // ---- submission screens
  if (phase !== "exam") {
    const sum = queue ? queueSummary(queue) : { total: 0, done: 0, pending: 0, rejected: 0 };
    const numberOf = (qid: string) => questions.findIndex((x) => x.id === qid) + 1;
    const pendingNums = queue ? Object.values(queue).filter((i) => i.status === "pending").map((i) => numberOf(i.questionId)).sort((a, b) => a - b) : [];
    const rejectedNums = queue ? Object.values(queue).filter((i) => i.status === "rejected").map((i) => numberOf(i.questionId)).sort((a, b) => a - b) : [];
    return (
      <main id="main" className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-12">
        {live}
        <p className="eyebrow">{test.title}</p>
        {phase === "submitting" ? (
          <>
            <h1 className="mt-3 text-2xl font-semibold">Submitting your answers&hellip;</h1>
            <p className="mt-2 text-fg-muted" aria-live="polite">
              Saved {sum.done} of {sum.total}. Please keep this page open.
            </p>
            <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuemin={0} aria-valuemax={sum.total} aria-valuenow={sum.done} aria-label="Answers saved">
              <div className="h-full bg-fg transition-[width] duration-300" style={{ width: `${sum.total ? (sum.done / sum.total) * 100 : 100}%` }} />
            </div>
          </>
        ) : (
          <>
            <h1 className="mt-3 text-2xl font-semibold">{sum.pending > 0 || finishError ? "Not everything is saved yet" : "Almost done"}</h1>
            <p className="mt-2 text-fg-muted">
              Saved {sum.done} of {sum.total} answer{sum.total === 1 ? "" : "s"}. Your answers are kept on this device until the server confirms them; nothing has been discarded.
            </p>
            {pendingNums.length > 0 && (
              <p className="mt-4 rounded-xl border border-review/50 bg-review/[0.06] px-4 py-3 text-sm">
                <span className="font-medium">Waiting to save:</span> question{pendingNums.length === 1 ? "" : "s"} {pendingNums.join(", ")}.
              </p>
            )}
            {rejectedNums.length > 0 && (
              <p className="mt-4 rounded-xl border border-bad/50 bg-bad/[0.06] px-4 py-3 text-sm">
                The server could not accept the answer{rejectedNums.length === 1 ? "" : "s"} to question{rejectedNums.length === 1 ? "" : "s"} {rejectedNums.join(", ")} (the question may have been withdrawn). They will show as unanswered.
              </p>
            )}
            {finishError && (
              <p role="alert" className="mt-4 text-sm text-bad">
                Your answers are saved, but we couldn&rsquo;t close the test. Try again.
              </p>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              {sum.pending > 0 || finishError ? (
                <Button size="lg" onClick={() => void (sum.pending > 0 ? runSubmission() : finishSession())}>
                  <Icon name="rotate" className="size-4" />
                  Try again
                </Button>
              ) : (
                <Button size="lg" onClick={() => void finishSession()}>
                  Finish and see results
                </Button>
              )}
            </div>
            {!backupOk && <p className="mt-4 text-sm text-review">This browser isn&rsquo;t letting us keep a backup. Keep this tab open until your answers are saved.</p>}
          </>
        )}
      </main>
    );
  }

  // ---- exam
  const low = remaining <= 60_000;
  const palette = (
    <div>
      <ul className="grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-5" aria-label="Question palette">
        {questions.map((x, i) => (
          <li key={x.id}>
            <PaletteButton n={i + 1} status={statuses[i]!} current={i === current} onClick={() => go(i)} />
          </li>
        ))}
      </ul>
      <dl className="mt-5 space-y-2 text-xs">
        {(["answered", "not-answered", "not-visited", "marked", "answered-marked"] as PaletteStatus[]).map((s) => (
          <div key={s} className="flex items-center gap-2.5">
            <dt>
              <PaletteSwatch status={s} />
            </dt>
            <dd className="flex-1 text-fg-soft">{PALETTE_LABEL[s]}</dd>
            <dd className="tabular-nums text-fg-muted">{counts[s]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      {live}
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{test.title}</p>
            <p className="truncate text-xs text-fg-muted">CUET UG &middot; {test.subject}</p>
          </div>
          <div
            role="timer"
            aria-label={`Time left ${formatClock(remaining)}`}
            className={cn("rounded-md border px-3 py-1.5 font-mono text-lg font-semibold tabular-nums", low ? "border-bad text-bad" : "border-line-strong")}
          >
            <span className="sr-only">Time left </span>
            {formatClock(remaining)}
          </div>
          {fsAvailable && (
            <button type="button" onClick={() => void toggleFullscreen()} className="hidden size-11 place-items-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg sm:grid" aria-label="Toggle full screen" title="Full screen">
              <Icon name="fullscreen" className="size-4" />
            </button>
          )}
          <Button size="sm" onClick={() => setConfirmOpen(true)}>
            Submit
          </Button>
        </div>
        {warning && (
          <div className="border-t border-review/40 bg-review/[0.08] px-4 py-2 text-center text-sm">
            <Icon name="clock" className="mr-1.5 inline size-4 align-[-3px] text-review" />
            {warning}
            <button type="button" onClick={() => setWarning(null)} className="ml-3 underline underline-offset-4">
              Dismiss
            </button>
          </div>
        )}
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-4 pb-40 pt-6 sm:px-6 lg:grid-cols-[1fr_300px] lg:pb-10">
        <main id="main" className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <h1 className="text-base font-semibold">
              Question {current + 1} <span className="font-normal text-fg-muted">of {questions.length}</span>
            </h1>
            <p className="text-xs text-fg-muted">
              <span className="tabular-nums">{formatMarks(q.marks)}</span> correct &middot; <span className="tabular-nums">{formatMarks(-Math.abs(Number(q.negative_marks)))}</span> wrong
            </p>
            <button type="button" onClick={() => setPaletteOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line px-3 text-sm lg:hidden">
              <Icon name="grid" className="size-4" />
              Questions <span className="tabular-nums text-fg-muted">{answeredTotal}/{questions.length}</span>
            </button>
          </div>
          {marked.has(q.id) && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-review">
              <Icon name="flag" className="size-3.5" /> Marked for review
            </p>
          )}
          <div className="mt-5">
            <ExamQuestion question={q} draft={answers[q.id]} onChange={setAnswer} n={current + 1} />
          </div>

          {/* Actions: sticky on phones and tablets */}
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:static lg:mt-10 lg:border-0 lg:bg-transparent lg:pb-0">
            <div className="mx-auto grid max-w-6xl grid-cols-2 gap-2 px-4 py-3 sm:flex sm:flex-wrap sm:px-6 lg:px-0">
              <Button variant="secondary" onClick={markNext} aria-pressed={marked.has(q.id)} className={cn(marked.has(q.id) && "border-review text-review")}>
                <Icon name="flag" className="size-4" />
                {marked.has(q.id) ? (
                  "Unmark"
                ) : (
                  <>
                    <span className="max-sm:sr-only">Mark for review & next</span>
                    <span aria-hidden className="sm:hidden">
                      Mark & next
                    </span>
                  </>
                )}
              </Button>
              <Button variant="secondary" onClick={clear} disabled={!answers[q.id]}>
                <Icon name="eraser" className="size-4" />
                <span>
                  Clear<span className="max-sm:sr-only"> response</span>
                </span>
              </Button>
              <div className="hidden flex-1 sm:block" />
              <Button variant="secondary" onClick={() => go(current - 1)} disabled={current === 0}>
                <Icon name="chevronLeft" className="size-4" />
                Previous
              </Button>
              <Button onClick={saveNext}>
                {current < questions.length - 1 ? "Save & next" : "Save"}
                <Icon name="chevronRight" className="size-4" />
              </Button>
            </div>
          </div>
        </main>

        <aside aria-label="Question palette and status" className="hidden lg:block">
          <div className="sticky top-20 rounded-xl border border-line bg-surface p-4">
            <h2 className="mb-3 text-sm font-semibold">Questions</h2>
            {palette}
          </div>
        </aside>
      </div>

      <Dialog open={paletteOpen} onClose={() => setPaletteOpen(false)} title="Questions">
        {palette}
      </Dialog>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} title={`Submit the ${test.noun}?`}>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line text-sm">
          {[
            ["Answered", answeredTotal],
            ["Not answered", questions.length - answeredTotal],
            ["Marked for review", counts.marked + counts["answered-marked"]],
            ["Not visited", counts["not-visited"]],
          ].map(([k, v]) => (
            <div key={k} className="bg-surface px-4 py-3">
              <dt className="text-xs text-fg-muted">{k}</dt>
              <dd className="mt-1 font-display text-xl font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-fg-soft">
          After you submit you can&rsquo;t change any answer. Answers marked for review are submitted as they are.
          Time left: <span className="font-mono tabular-nums">{formatClock(remaining)}</span>.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
            Back to the test
          </Button>
          <Button onClick={() => void runSubmission()}>Submit now</Button>
        </div>
      </Dialog>
    </div>
  );
}

/** Memoised: the clock re-renders the exam every second, and KaTeX should not re-run with it. */
const ExamQuestion = memo(function ExamQuestion({ question, draft, onChange, n }: { question: PracticeQuestion; draft: Draft | undefined; onChange: (d: Draft | null) => void; n: number }) {
  return (
    <QuestionView
      question={question}
      draft={draft}
      size="exam"
      numberLabel={`Question ${n}`}
      onToggle={(id) => onChange(toggleOption(question, draft, id))}
      onValue={(v) => onChange(v ? { value: v } : null)}
    />
  );
});

// ------------------------------------------------------------------------------------------------------------ palette

/** Shape and a glyph carry the status, colour only reinforces it (CLAUDE.md §16). */
function shapeClass(s: PaletteStatus) {
  switch (s) {
    case "not-visited":
      return "rounded-md border border-line bg-surface-2 text-fg-muted";
    case "not-answered":
      return "rounded-md border-2 border-bad/80 text-fg";
    case "answered":
      return "rounded-md border border-ok bg-ok text-bg";
    case "marked":
      return "rounded-full border-2 border-review text-fg";
    case "answered-marked":
      return "rounded-full border border-review bg-review text-bg";
  }
}

function Glyph({ s }: { s: PaletteStatus }) {
  if (s === "answered" || s === "answered-marked")
    return (
      <span aria-hidden className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full border border-bg bg-fg text-bg">
        <Icon name="check" className="size-2.5" />
      </span>
    );
  if (s === "marked")
    return (
      <span aria-hidden className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full border border-bg bg-review text-bg">
        <Icon name="flag" className="size-2.5" />
      </span>
    );
  if (s === "not-answered") return <span aria-hidden className="absolute bottom-1 left-1/2 h-0.5 w-3 -translate-x-1/2 rounded bg-bad/80" />;
  return null;
}

function PaletteButton({ n, status, current, onClick }: { n: number; status: PaletteStatus; current: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={current ? "step" : undefined}
      aria-label={`Question ${n}: ${PALETTE_LABEL[status]}${current ? " (current)" : ""}`}
      className={cn("relative grid h-11 w-full place-items-center text-sm font-semibold tabular-nums", shapeClass(status), current && "outline outline-2 outline-offset-2 outline-fg")}
    >
      {n}
      <Glyph s={status} />
    </button>
  );
}

function PaletteSwatch({ status }: { status: PaletteStatus }) {
  return (
    <span aria-hidden className={cn("relative grid size-7 place-items-center text-[0.65rem] font-semibold", shapeClass(status))}>
      <Glyph s={status} />
    </span>
  );
}
