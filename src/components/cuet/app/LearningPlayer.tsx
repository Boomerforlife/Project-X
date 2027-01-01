"use client";

/**
 * CUET UG Learning-mode player (/practice/session/cuet/). One question at a time; each answer is posted on Submit and
 * the server returns the grade, the correct answer and the worked solution (CLAUDE.md §6A). Mascot-free.
 *
 * Starting: ?session=<id> resumes; otherwise ?subject=&unit=&topic=&difficulty= (or ?review=mistakes|bookmarks) starts
 * a session with a client_request_id kept in sessionStorage per parameter set, so a reload before the URL switches to
 * ?session= replays the same session instead of creating another. Selected-but-unsubmitted answers are kept in memory
 * and sessionStorage; a failed submit keeps the selection and offers a retry.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AttemptResult, PracticeQuestion, SessionDetail } from "@projectx/contracts";
import { CUET_ROUTES } from "@/components/cuet/meta";
import { Button, ButtonLink, IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Dialog, Kbd } from "@/components/ui/Primitives";
import { toast } from "@/components/ui/Toast";
import { startCuetPractice, startCuetReview } from "@/lib/api/cuet";
import { ApiError, isApiError } from "@/lib/api/errors";
import { addBookmark, completeSession, getSession, listBookmarks, removeBookmark, submitAttempt } from "@/lib/api/student";
import { cn } from "@/lib/cn";
import { usePromoBusy, useResultClearOfDock, useStudySession } from "@/lib/promo/client";
import { applyXp, refreshXp } from "@/lib/demo/store";
import {
  formatMarks,
  formatScore,
  fromResponse,
  isAnswered,
  isTypingElement,
  newUuid,
  optionIndexForKey,
  practiceKey,
  readPracticeParams,
  toggleOption,
  toResponse,
  type Draft,
} from "./logic";
import { clearDrafts, forgetPracticeRequest, loadDrafts, practiceRequestId, saveDrafts } from "./storage";
import { CuetGate, ErrorPanel, MarkingLine, QuietLoading, QuestionView, SolutionView, StatePanel, correctIdsOf, difficultyLabel, originLabel } from "./ui";

type Item = { question: PracticeQuestion; attempt: AttemptResult | null };
type Loaded = { session: SessionDetail["session"]; items: Item[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PATH = CUET_ROUTES.practice;

export function CuetPracticeEntry() {
  return (
    <CuetGate fallback={<QuietLoading label="Loading your practice session" />}>
      <Loader />
    </CuetGate>
  );
}

function Loader() {
  const sp = useSearchParams();
  const router = useRouter();
  const sessionParam = sp.get("session");
  const params = useMemo(() => readPracticeParams((k) => sp.get(k)), [sp]);
  const [state, setState] = useState<{ phase: "loading" } | { phase: "error"; error: unknown } | { phase: "ready"; data: Loaded }>({ phase: "loading" });
  const loadedId = useRef<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    // The URL switching to ?session=<id> after a start must not reload what is already on screen.
    if (sessionParam && sessionParam === loadedId.current) return;
    let live = true;
    (async () => {
      setState({ phase: "loading" });
      try {
        if (sessionParam) {
          if (!UUID.test(sessionParam)) throw new ApiError(404, "NOT_FOUND", "Session not found");
          const d = await getSession(sessionParam);
          if (!live) return;
          loadedId.current = d.session.id;
          setState({ phase: "ready", data: { session: d.session, items: d.items } });
          return;
        }
        if (!params.review && !params.subject) {
          setState({ phase: "error", error: null });
          return;
        }
        const key = practiceKey(params);
        const rid = practiceRequestId(key);
        const created = params.review
          ? await startCuetReview(params.review, rid)
          : await startCuetPractice({ clientRequestId: rid, subject: params.subject!, unitSlug: params.unit, topicSlug: params.topic, difficulty: params.difficulty });
        if (!live) return;
        loadedId.current = created.session.id;
        setState({
          phase: "ready",
          data: { session: { ...created.session, completed_at: null }, items: created.questions.map((q) => ({ question: q, attempt: null })) },
        });
        router.replace(`${PATH}?session=${created.session.id}`, { scroll: false });
        // The session now lives in the URL: the same link should start a fresh session next time.
        forgetPracticeRequest(key);
      } catch (e) {
        if (live) setState({ phase: "error", error: e });
      }
    })();
    return () => {
      live = false;
    };
  }, [sessionParam, params, router, nonce]);

  if (state.phase === "loading") return <QuietLoading label="Getting your questions ready" />;
  if (state.phase === "error") {
    if (state.error === null) {
      return (
        <StatePanel
          title="Choose what to practise"
          body="Pick a subject and unit on your CUET UG dashboard to start a session."
          actions={<ButtonLink href={CUET_ROUTES.dashboard}>Go to CUET UG dashboard</ButtonLink>}
        />
      );
    }
    const emptyReview =
      params.review && isApiError(state.error) && state.error.status === 422
        ? params.review === "MISTAKES"
          ? "No CUET mistakes to review yet. Questions you answer incorrectly will collect here."
          : "No CUET bookmarks yet. Bookmark questions while you practise to come back to them."
        : null;
    if (emptyReview) {
      return <StatePanel title="Nothing to review" body={emptyReview} actions={<ButtonLink href={CUET_ROUTES.dashboard}>Back to CUET UG dashboard</ButtonLink>} />;
    }
    return (
      <ErrorPanel
        error={state.error}
        what="this practice session"
        onRetry={() => setNonce((n) => n + 1)}
        extra={
          <ButtonLink href={CUET_ROUTES.dashboard} variant="secondary">
            CUET UG dashboard
          </ButtonLink>
        }
      />
    );
  }

  const { session, items } = state.data;
  if (items.length && items[0]!.question.exam.slug !== "cuet-ug") {
    return <StatePanel title="This is not a CUET UG session" body="Open it from your JEE/NEET practice instead." actions={<ButtonLink href="/practice/">Go to Practice</ButtonLink>} />;
  }
  if (session.ui_mode === "test") {
    return (
      <StatePanel
        title="This is a timed mock"
        body="Mock tests open in the exam screen, where answers stay hidden until you submit."
        actions={<ButtonLink href={session.status === "ACTIVE" ? CUET_ROUTES.dashboard : CUET_ROUTES.results(session.id)}>{session.status === "ACTIVE" ? "CUET UG dashboard" : "See results"}</ButtonLink>}
      />
    );
  }
  if (session.status !== "ACTIVE") {
    return (
      <StatePanel
        icon="check"
        title="This session is finished"
        body="Your answers are saved. See how it went, or start another session from your dashboard."
        actions={
          <>
            <ButtonLink href={CUET_ROUTES.results(session.id)}>See results</ButtonLink>
            <ButtonLink href={CUET_ROUTES.dashboard} variant="secondary">
              CUET UG dashboard
            </ButtonLink>
          </>
        }
      />
    );
  }
  return <Player key={session.id} initial={state.data} />;
}

// -------------------------------------------------------------------------------------------------------------- player

function Player({ initial }: { initial: Loaded }) {
  const router = useRouter();
  const sessionId = initial.session.id;
  const [items, setItems] = useState<Item[]>(initial.items);
  const [index, setIndex] = useState(() => {
    const first = initial.items.findIndex((i) => !i.attempt);
    return first === -1 ? 0 : first;
  });
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => {
    const saved = loadDrafts(sessionId);
    for (const it of initial.items) if (it.attempt) delete saved[it.question.id];
    return saved;
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, unknown>>({});
  const [progress, setProgress] = useState({ score: Number(initial.session.score), attempted: initial.session.attempted_count, correct: initial.session.correct_count });
  const [bookmarks, setBookmarks] = useState<Set<string> | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<unknown>(null);
  const [announce, setAnnounce] = useState("");
  const pendingIds = useRef<Record<string, { id: string; rk: string }>>({});
  const shownAt = useRef<Record<string, number>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);

  const item = items[index]!;
  const q = item.question;
  const draft = drafts[q.id];
  const result = item.attempt;
  const total = items.length;
  const answeredCount = items.filter((i) => i.attempt).length;

  useEffect(() => saveDrafts(sessionId, drafts), [sessionId, drafts]);
  // This player is Learn mode only (CUET mocks run in /cbt/cuet/).
  useStudySession(true);
  usePromoBusy(!result);
  const resultRef = useResultClearOfDock<HTMLDivElement>(Boolean(result));

  // Time on question: from when it was first shown until Submit.
  useEffect(() => {
    if (!shownAt.current[q.id]) shownAt.current[q.id] = Date.now();
  }, [q.id]);

  // Bookmarks (a few pages; best effort: the toggle still works if this fails).
  useEffect(() => {
    let live = true;
    (async () => {
      const set = new Set<string>();
      let cursor: string | undefined;
      try {
        for (let i = 0; i < 5; i++) {
          const r = await listBookmarks({ limit: 100, cursor });
          r.data.forEach((b) => set.add(b.question.id));
          if (!r.nextCursor) break;
          cursor = r.nextCursor;
        }
      } catch {
        /* unknown state: show as not bookmarked */
      }
      if (live) setBookmarks(set);
    })();
    return () => {
      live = false;
    };
  }, []);

  const go = useCallback(
    (i: number) => {
      if (i < 0 || i >= total) return;
      setIndex(i);
      requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    },
    [total],
  );

  const setDraft = (qid: string, d: Draft | null) =>
    setDrafts((cur) => {
      const next = { ...cur };
      if (d) next[qid] = d;
      else delete next[qid];
      return next;
    });

  const applyResult = useCallback((r: AttemptResult) => {
    setItems((cur) => cur.map((it) => (it.question.id === r.question_id ? { ...it, attempt: r } : it)));
    if (r.session) setProgress({ score: Number(r.session.score), attempted: r.session.attempted_count, correct: r.session.correct_count });
    setDrafts((cur) => {
      const next = { ...cur };
      delete next[r.question_id];
      return next;
    });
  }, []);

  const submit = useCallback(async () => {
    if (result || busy) return;
    const response = toResponse(q, draft);
    if (!response) return;
    const rk = JSON.stringify(response);
    let pend = pendingIds.current[q.id];
    // Same answer as a failed try: reuse its id so a request that did reach the server is replayed, not doubled.
    if (!pend || pend.rk !== rk) pend = pendingIds.current[q.id] = { id: newUuid(), rk };
    setBusy(q.id);
    setErrors((cur) => {
      const nx = { ...cur };
      delete nx[q.id];
      return nx;
    });
    const elapsed = Math.min(10_800_000, Math.max(0, Date.now() - (shownAt.current[q.id] ?? Date.now())));
    try {
      const r = await submitAttempt({ client_attempt_id: pend.id, question_id: q.id, session_id: sessionId, response, time_spent_ms: elapsed });
      delete pendingIds.current[q.id];
      applyResult(r);
      applyXp(r.xp);
      setAnnounce(`Answer submitted. ${r.is_correct ? "Correct" : "Incorrect"}, ${formatMarks(r.score)} marks. The solution is below.`);
    } catch (e) {
      if (isApiError(e) && (e.code === "ALREADY_ATTEMPTED" || e.code === "IDEMPOTENCY_CONFLICT")) {
        // The server already holds an answer for this question (e.g. from another tab): show that one.
        try {
          const d = await getSession(sessionId);
          const saved = d.items.find((i) => i.question.id === q.id)?.attempt;
          if (saved) {
            delete pendingIds.current[q.id];
            applyResult(saved);
            setProgress({ score: Number(d.session.score), attempted: d.session.attempted_count, correct: d.session.correct_count });
            setAnnounce("This question was already answered. Showing your saved answer.");
            toast("Already answered: showing your saved answer", { icon: "info" });
            return;
          }
        } catch {
          /* fall through to the error */
        }
      }
      setErrors((cur) => ({ ...cur, [q.id]: e }));
      setAnnounce("Your answer was not submitted. Your selection is kept; try again.");
    } finally {
      setBusy(null);
    }
  }, [result, busy, q, draft, sessionId, applyResult]);

  const next = useCallback(() => {
    if (index < total - 1) go(index + 1);
    else setFinishOpen(true);
  }, [index, total, go]);

  const toggleBm = async () => {
    if (!bookmarks) return;
    const on = bookmarks.has(q.id);
    const flip = (v: boolean) =>
      setBookmarks((cur) => {
        const s = new Set(cur ?? []);
        if (v) s.add(q.id);
        else s.delete(q.id);
        return s;
      });
    flip(!on);
    try {
      if (on) await removeBookmark(q.id);
      else await addBookmark(q.id);
      toast(on ? "Bookmark removed" : "Bookmarked", { icon: "bookmark", tone: "good" });
    } catch {
      flip(on);
      toast("Couldn't update the bookmark. Try again.", { icon: "alert", tone: "warn" });
    }
  };

  const finish = async () => {
    setFinishing(true);
    setFinishError(null);
    try {
      await completeSession(sessionId);
      void refreshXp();
      clearDrafts(sessionId);
      router.push(CUET_ROUTES.results(sessionId));
    } catch (e) {
      setFinishError(e);
      setFinishing(false);
    }
  };

  // Keyboard shortcuts (never inside inputs, never with a dialog open).
  const keyState = useRef({ q, result, busy, submit, next, go, index, draft });
  keyState.current = { q, result, busy, submit, next, go, index, draft };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (isTypingElement(t) || document.querySelector("dialog[open]")) return;
      const s = keyState.current;
      if (e.key === "?") {
        e.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (e.key === "Enter") {
        // Let ordinary buttons and links handle Enter themselves; answer options hand it to Submit/Next.
        const onControl = t?.closest("button, a, summary");
        if (onControl && !onControl.hasAttribute("aria-keyshortcuts")) return;
        e.preventDefault();
        if (s.result) s.next();
        else if (isAnswered(s.draft)) void s.submit();
        return;
      }
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "n") return void s.go(s.index + 1);
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "p") return void s.go(s.index - 1);
      const oi = optionIndexForKey(e.key);
      if (oi !== null && !s.result && !s.busy && s.q.question_type !== "NUMERICAL") {
        const opt = s.q.options[oi];
        if (!opt) return;
        e.preventDefault();
        setDrafts((cur) => {
          const d = toggleOption(s.q, cur[s.q.id], opt.id);
          const nx = { ...cur };
          if (d) nx[s.q.id] = d;
          else delete nx[s.q.id];
          return nx;
        });
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const subjectName = q.subject.name.replace(/^CUET UG\s*/i, "");
  const scopeTitle =
    initial.session.mode === "MISTAKES" ? "Mistake review" : initial.session.mode === "BOOKMARKS" ? "Bookmark review" : initial.session.mode === "SUBJECT" ? subjectName : q.chapter.name;
  const err = errors[q.id];
  const unanswered = total - answeredCount;

  return (
    <div className="min-h-dvh bg-bg">
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      {/* Top bar: where am I, score, tools, finish. */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:px-6">
          <Link href={CUET_ROUTES.dashboard} className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm text-fg-muted hover:text-fg" aria-label="Leave session (your answers are saved) and go to the CUET UG dashboard">
            <Icon name="arrowLeft" className="size-4" />
            <span className="hidden sm:inline">CUET UG</span>
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{scopeTitle}</p>
            <p className="truncate text-xs text-fg-muted">
              Learning mode <span aria-hidden>·</span> {answeredCount} of {total} answered
            </p>
          </div>
          <p className="hidden text-right text-sm tabular-nums sm:block" aria-label={`Score ${formatScore(progress.score)}`}>
            <span className="text-xs text-fg-muted">Score </span>
            <span className="font-semibold">{formatScore(progress.score)}</span>
          </p>
          <IconButton icon="keyboard" label="Keyboard shortcuts" onClick={() => setHelpOpen(true)} className="max-sm:hidden" />
          <IconButton
            icon="bookmark"
            label={bookmarks?.has(q.id) ? "Remove bookmark" : "Bookmark this question"}
            aria-pressed={Boolean(bookmarks?.has(q.id))}
            disabled={!bookmarks}
            onClick={toggleBm}
            iconClassName={cn(bookmarks?.has(q.id) && "fill-current text-fg")}
          />
          <Button size="sm" variant="secondary" onClick={() => setFinishOpen(true)}>
            Finish
          </Button>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-3xl px-4 pb-36 pt-6 sm:px-6 sm:pb-16">
        {/* Question navigation */}
        <nav aria-label="Questions" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2 no-scrollbar">
          {items.map((it, i) => {
            const a = it.attempt;
            const cur = i === index;
            const status = a ? (a.is_correct ? "correct" : "incorrect") : drafts[it.question.id] ? "selected, not submitted" : "not answered";
            return (
              <button
                key={it.question.id}
                type="button"
                onClick={() => go(i)}
                aria-current={cur ? "step" : undefined}
                aria-label={`Question ${i + 1}, ${status}`}
                className={cn(
                  "relative grid size-11 shrink-0 place-items-center rounded-md border text-sm font-medium tabular-nums transition-colors sm:size-10",
                  cur ? "border-fg" : "border-line hover:border-line-strong",
                  a?.is_correct && "bg-ok/10 text-ok",
                  a && !a.is_correct && "bg-bad/10 text-bad",
                )}
              >
                {a ? <Icon name={a.is_correct ? "check" : "x"} className="size-4" /> : i + 1}
                {!a && drafts[it.question.id] && <span aria-hidden className="absolute right-1 top-1 size-1.5 rounded-full bg-fg" />}
              </button>
            );
          })}
        </nav>

        <article aria-labelledby="q-h" className="mt-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
            <h1 id="q-h" ref={headingRef} tabIndex={-1} className="text-sm font-semibold text-fg outline-none">
              Question {index + 1} of {total}
            </h1>
            <span>{q.chapter.name}</span>
            {difficultyLabel(q.difficulty) && <span>{difficultyLabel(q.difficulty)}</span>}
            <span>{originLabel(q)}</span>
          </div>
          <MarkingLine marks={q.marks} negative={q.negative_marks} className="mt-1" />

          <div className="mt-6">
            <QuestionView
              question={q}
              draft={result ? fromResponse(result.response) : draft}
              disabled={Boolean(result) || busy === q.id}
              onToggle={(id) => setDraft(q.id, toggleOption(q, draft, id))}
              onValue={(v) => setDraft(q.id, v ? { value: v } : null)}
              correctIds={result ? correctIdsOf(result.correct_answer) : null}
              correctValue={result && result.correct_answer.type === "NUMERICAL" ? result.correct_answer.display_value : null}
              numberLabel={`Question ${index + 1}`}
            />
          </div>

          {err != null && !result && (
            <div role="alert" className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-bad/50 bg-bad/[0.06] px-4 py-3 text-sm">
              <Icon name="wifiOff" className="size-4 shrink-0 text-bad" />
              <p className="min-w-0 flex-1">
                Your answer wasn&rsquo;t submitted{isApiError(err) && err.code === "NETWORK" ? " (no connection)" : ""}. Your selection is kept.
              </p>
              <Button size="sm" onClick={() => void submit()}>
                Try again
              </Button>
            </div>
          )}

          {result && (
            <section aria-label="Result" className="mt-8 space-y-6">
              <div ref={resultRef} className={cn("flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3", result.is_correct ? "border-ok/50 bg-ok/[0.06]" : "border-bad/50 bg-bad/[0.06]")}>
                <span className={cn("grid size-8 place-items-center rounded-full text-bg", result.is_correct ? "bg-ok" : "bg-bad")} aria-hidden>
                  <Icon name={result.is_correct ? "check" : "x"} className="size-4" />
                </span>
                <p className="flex-1 font-semibold">{result.is_correct ? "Correct" : "Incorrect"}</p>
                {result.xp && result.xp.earned > 0 && <p className="font-pixel text-sm tabular-nums text-mathematics">+{result.xp.earned} XP</p>}
                <p className="font-display text-lg font-semibold tabular-nums">{formatMarks(result.score)}</p>
              </div>
              {!result.is_correct && <p className="text-sm text-fg-muted">Saved to your CUET mistakes, so you can practise it again from the dashboard.</p>}
              <SolutionView question={q} solution={result.solution} answer={result.correct_answer} />
            </section>
          )}
        </article>
      </main>

      {/* Actions: a sticky bar on phones, inline on larger screens. */}
      <div data-action-bar="phone" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:pb-0 sm:backdrop-blur-none">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3 sm:px-6 sm:pb-16">
          <Button variant="secondary" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous question">
            <Icon name="chevronLeft" className="size-4" />
            <span className="max-sm:sr-only">Previous</span>
          </Button>
          <div className="flex-1" />
          {result ? (
            <Button onClick={next}>
              {index < total - 1 ? "Next question" : "Finish session"}
              <Icon name="arrowRight" className="size-4" />
            </Button>
          ) : (
            <>
              {index < total - 1 && (
                <Button variant="ghost" onClick={() => go(index + 1)}>
                  Skip
                </Button>
              )}
              <Button onClick={() => void submit()} disabled={!isAnswered(draft) || busy === q.id}>
                {busy === q.id ? "Submitting…" : "Submit answer"}
              </Button>
            </>
          )}
        </div>
      </div>

      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} title="Keyboard shortcuts">
        <ul className="space-y-2.5 text-sm">
          <li className="flex justify-between gap-4">
            <span>Choose an option</span>
            <span className="flex gap-1">
              <Kbd>1</Kbd>–<Kbd>4</Kbd> or <Kbd>A</Kbd>–<Kbd>D</Kbd>
            </span>
          </li>
          <li className="flex justify-between gap-4">
            <span>Submit, then next question</span>
            <Kbd>Enter</Kbd>
          </li>
          <li className="flex justify-between gap-4">
            <span>Next / previous question</span>
            <span className="flex gap-1">
              <Kbd>N</Kbd> <Kbd>P</Kbd> or <Kbd>→</Kbd> <Kbd>←</Kbd>
            </span>
          </li>
          <li className="flex justify-between gap-4">
            <span>Show this list</span>
            <Kbd>?</Kbd>
          </li>
        </ul>
        <p className="mt-4 text-xs text-fg-muted">Shortcuts never fire while you are typing in a field.</p>
      </Dialog>

      <Dialog open={finishOpen} onClose={() => !finishing && setFinishOpen(false)} title="Finish this session?">
        <p className="text-fg-soft">
          You have answered {answeredCount} of {total} question{total === 1 ? "" : "s"}.
          {unanswered > 0 ? ` The other ${unanswered} will count as unanswered (0 marks).` : ""}
        </p>
        {Object.keys(drafts).length > 0 && (
          <p className="mt-2 text-sm text-review">
            {Object.keys(drafts).length} selected answer{Object.keys(drafts).length === 1 ? " has" : "s have"} not been submitted yet and will not count.
          </p>
        )}
        {finishError != null && (
          <p role="alert" className="mt-3 text-sm text-bad">
            We couldn&rsquo;t finish the session. Your answers are saved; try again.
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => setFinishOpen(false)} disabled={finishing}>
            Keep practising
          </Button>
          <Button onClick={() => void finish()} disabled={finishing}>
            {finishing ? "Finishing…" : "Finish and see results"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
