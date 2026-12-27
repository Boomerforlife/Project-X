"use client";

/**
 * Diagnostic (free) + study plan (Tabby Plus only). Setup -> whole-syllabus diagnostic (the normal test-mode player, no kitty, no
 * hints) -> report -> 1-week, 2-week or 1-month day-by-day plan. Copy is plain instruction: no readiness %, no rank, no motivational lines.
 */
import { PlusBadge } from "@/components/billing/PlusBadge";
import Link from "next/link";
import { COPY } from "@/lib/copy";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TabbyMascot } from "@/components/mascot/TabbyMascot";
import { DifficultyChip } from "@/components/ui/Badges";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { Card, Eyebrow, PageSkeleton, PixelBar, Segmented } from "@/components/ui/Primitives";
import { toast } from "@/components/ui/Toast";
import { DemoGate } from "@/components/app/DemoGate";
import { DiagnosticProcessing, type ProcessingStatus } from "@/components/app/diagnostic/DiagnosticProcessing";
import { PlusUnlock } from "@/components/app/diagnostic/PlusUnlock";
import { chapterProgress } from "@/lib/plans/chapter-progress";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { catalog } from "@/lib/data/catalog";
import type { DemoState } from "@/lib/demo/types";
import type { ExamId } from "@/contracts";
import { formatNumber, openProblem } from "@/lib/problems";
import {
  availableChapters,
  BAND_COPY,
  createPlan,
  currentDiagnostic,
  DiagnosticMissingError,
  getPlan,
  getReport,
  PlusRequiredError,
  resetDemoPlan,
  startDiagnostic,
  startItem,
  type ChapterView,
  type ItemView,
  type PlanLength,
  type PlanView,
  type ReportView,
  type Setup,
} from "@/lib/plans";
import { DATA_SOURCE } from "@/lib/site";
import { routes } from "@/lib/routes";
import { trackOf } from "@/lib/exams";
import { SUBJECT_STYLE } from "@/lib/subjects";

type S = DemoState & { user: NonNullable<DemoState["user"]> };
type Phase =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "setup" }
  | { kind: "diagnostic"; attemptId: string; done: number; total: number }
  | { kind: "processing"; status: ProcessingStatus; attemptId: string; answered: number; total: number }
  | { kind: "report"; report: ReportView }
  | { kind: "plan"; plan: PlanView; report: ReportView | null };

/** What to show before this load's first result: the processing screen for a just-submitted diagnostic, else a skeleton. */
function pendingPhase(s: S): Phase {
  const diag = currentDiagnostic();
  const a = diag ? s.attempts[diag.attemptId] : undefined;
  if (!diag || a?.status !== "submitted" || reportSeen(diag.attemptId)) return { kind: "loading" };
  return { kind: "processing", status: "working", attemptId: diag.attemptId, answered: a.questionIds.filter((q) => a.responses[q]?.answer).length, total: a.questionIds.length };
}

/** Report fetches while the server may still be finishing a submission (seconds). Then we stop and offer a retry. */
const REPORT_WAITS = [1.5, 3, 5, 8];
const seenKey = (attemptId: string) => `tabby:diag-report-seen:${attemptId}`;
function reportSeen(attemptId: string): boolean {
  try {
    return localStorage.getItem(seenKey(attemptId)) === "1";
  } catch {
    return true; // storage blocked: skip the processing screen rather than show it on every visit
  }
}
function markReportSeen(attemptId: string) {
  try {
    localStorage.setItem(seenKey(attemptId), "1");
  } catch {
    /* storage blocked: nothing to remember */
  }
}

export function StudyPlanPage() {
  return <DemoGate>{(s) => <PlanRoot s={s} />}</DemoGate>;
}

function PlanRoot({ s }: { s: S }) {
  // Each phase remembers which load it came from. The router can keep this page alive between visits, so a phase from an
  // earlier load would otherwise paint for a frame before the effect below replaces it.
  const [state, setState] = useState<{ key: string; phase: Phase }>({ key: "", phase: { kind: "loading" } });
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  // Whether this opens a just-submitted diagnostic's report for the first time. Decided once per diagnostic state (id and
  // status), not per run: the effect below can run more than once, and the page instance can outlive a visit (the router
  // keeps it alive), so neither a per-run nor a per-mount answer is right.
  const freshRef = useRef<{ key: string; fresh: boolean } | null>(null);
  // Reload only when attempts start or finish, not on every local state tick (each reload is an API call).
  const attempts = Object.values(s.attempts);
  const progressKey = `${s.user.exam}|${attempts.length}|${attempts.filter((a) => a.status === "submitted").length}`;
  const runKey = `${progressKey}|${nonce}`;

  useEffect(() => {
    let live = true;
    const set = (p: Phase) => live && setState({ key: runKey, phase: p });
    const sleep = (sec: number) => new Promise((r) => setTimeout(r, sec * 1000));
    (async (): Promise<Phase | null> => {
      const diag = currentDiagnostic();
      const a = diag ? s.attempts[diag.attemptId] : undefined;
      const answered = a ? a.questionIds.filter((q) => a.responses[q]?.answer).length : 0;
      const total = a?.questionIds.length ?? 0;
      // A diagnostic just submitted on this device whose report hasn't been opened yet: show the processing screen
      // instead of a skeleton while the server builds it. It is a read only; nothing is submitted again from here.
      const freshKey = `${diag?.attemptId ?? ""}|${a?.status ?? ""}`;
      if (freshRef.current?.key !== freshKey) freshRef.current = { key: freshKey, fresh: Boolean(diag && a?.status === "submitted" && !reportSeen(diag.attemptId)) };
      const fresh = freshRef.current.fresh;
      const done = () => {
        markReportSeen(diag!.attemptId);
        freshRef.current = { key: freshKey, fresh: false };
      };
      const processing = (status: ProcessingStatus): Phase => ({ kind: "processing", status, attemptId: diag!.attemptId, answered, total });
      if (fresh) set(processing("working"));

      const plan = await getPlan(s);
      if (plan) {
        if (fresh) done();
        return { kind: "plan", plan, report: await getReport(s).catch(() => null) };
      }
      if (!diag) return { kind: "setup" };

      let report: ReportView | null;
      try {
        report = await getReport(s);
        // Submitted here but not yet complete on the server: it is still saving the last answers. Wait, then ask again.
        for (const wait of a?.status === "submitted" ? REPORT_WAITS : []) {
          if (!report || report.completed || !live) break;
          set(processing("waiting"));
          await sleep(wait);
          report = await getReport(s);
        }
      } catch (e) {
        // The server doesn't know this diagnostic (another account or a reset): start afresh, as before.
        if (isApiError(e) && e.status === 404) return { kind: "setup" };
        // Anything else is worth a retry. Never fall back to setup, which would look like the diagnostic was lost.
        return a?.status === "submitted" ? processing("failed") : { kind: "error", message: "We couldn't load your diagnostic. Your answers are saved." };
      }
      if (!report) return { kind: "setup" };
      if (!report.completed) {
        if (a?.status === "submitted") return processing("failed");
        return { kind: "diagnostic", attemptId: diag.attemptId, done: answered, total };
      }
      if (fresh) {
        set(processing("ready"));
        await sleep(0.7); // let "Report ready" register before the page changes
        if (!live) return null; // superseded by a newer run, which shows this step itself
        done();
      }
      return { kind: "report", report };
    })().then(
      (p) => p && set(p),
      (e) =>
        set({
          kind: "error",
          message: isApiError(e) && e.status === 404 ? "Study plans aren't switched on for this server yet." : "We couldn't load your study plan.",
        }),
    );
    return () => {
      live = false;
    };
    // `s` is read for the latest attempts; `progressKey` decides when that is worth a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressKey, nonce]);

  const startOver = () => {
    resetDemoPlan();
    setState({ key: runKey, phase: { kind: "setup" } });
  };

  const phase: Phase = state.key === runKey ? state.phase : pendingPhase(s);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-3 sm:px-6 sm:pt-10">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: COPY.accelerated, path: routes.accelerated },
          { name: COPY.studyPlan, path: routes.studyPlan },
        ]}
      />
      <div className="mt-4 sm:mt-8" />
      {phase.kind === "loading" && <PageSkeleton />}
      {phase.kind === "error" && (
        <div role="alert" className="mx-auto max-w-md py-16 text-center">
          <TabbyMascot state="disconnected" className="mx-auto h-16 text-fg-subtle" />
          <h1 className="mt-6 text-2xl font-semibold">{phase.message}</h1>
          <p className="mt-2 text-fg-muted">Practice still works as usual.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={reload}>Try again</Button>
            <ButtonLink href="/practice/" variant="secondary">
              Go to practice
            </ButtonLink>
          </div>
        </div>
      )}
      {phase.kind === "setup" && <SetupView s={s} />}
      {phase.kind === "diagnostic" && <InProgress phase={phase} onDiscard={startOver} />}
      {phase.kind === "processing" && <DiagnosticProcessing status={phase.status} answered={phase.answered} total={phase.total} attemptId={phase.attemptId} onRetry={reload} />}
      {phase.kind === "report" && <ReportScreen s={s} report={phase.report} onPlan={reload} onRestart={startOver} />}
      {phase.kind === "plan" && <PlanScreen s={s} plan={phase.plan} report={phase.report} onChanged={reload} onRestart={startOver} />}
    </div>
  );
}

/* ================================================================ setup */

function PlusNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-sm text-fg-muted">
      <PixelIcon name="star" className="mt-0.5 size-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/**
 * What a Plus study plan offers. Every line is true of the product as built: keep it that way when editing.
 * The in-house problem library exists for JEE Main only; a NEET plan is built from official NEET PYQs.
 */
export function planSellingPoints(exam: ExamId): string[] {
  return [
    "Built only from your own results: your diagnostic, then every answer you give after it",
    "1-week, 2-week or 1-month plans that weigh every chapter and start with your weakest",
    exam === "neet"
      ? "Practice from official NEET previous-year questions, with NTA's final answer keys"
      : "Original practice problems made in-house for TabbyPrep and published only here, alongside official JEE Main PYQs",
    "A checkpoint test every week that re-weights the rest of your plan",
  ];
}

function SetupView({ s }: { s: S }) {
  const router = useRouter();
  const exam = s.user.exam;
  const groups = useMemo(() => availableChapters(exam).filter((g) => g.chapters.length > 0), [exam]);
  const [busy, setBusy] = useState(false);

  // One question from every chapter, at the diagnostic's 2.5 minutes a question.
  const chapterCount = groups.reduce((n, g) => n + g.chapters.length, 0);
  const totalMinutes = Math.round((chapterCount * 150) / 60);
  const duration = totalMinutes >= 60 ? `${Math.floor(totalMinutes / 60)} h ${totalMinutes % 60} min` : `${totalMinutes} min`;

  const start = async () => {
    setBusy(true);
    try {
      const setup: Setup = { exam };
      const { attemptId } = await startDiagnostic(setup, s);
      router.push(`/practice/session/?id=${attemptId}`);
    } catch (e) {
      setBusy(false);
      toast(isApiError(e) && e.status === 404 ? "Diagnostics aren't switched on for this server yet." : e instanceof Error ? e.message : "Couldn't start the diagnostic.", { icon: "alert", tone: "warn" });
    }
  };

  return (
    <>
      <Eyebrow className="flex items-center gap-2">
        Study plan <PlusTag />
      </Eyebrow>
      <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">A plan built from your own results</h1>
      <p className="mt-3 max-w-2xl text-lg text-fg-muted">
        Take one timed diagnostic with a question from every chapter, so we see the whole syllabus, not a sample. Your plan is then built from your answers alone:
        weakest chapters first, and it adjusts after every session.
      </p>

      <ol className="mt-8 grid gap-3 sm:grid-cols-3">
        {(
          [
            ["1", "Diagnostic", `One question from every chapter${chapterCount ? ` (${chapterCount} in all)` : ""}, timed, no hints. Free for everyone.`],
            ["2", "Report", "Where you stand in each subject and which chapters need you first."],
            ["3", "Plan", "Pick 1 week, 2 weeks or 1 month. What to do each day, sized to your time."],
          ] as const
        ).map(([n, t, d]) => (
          <li key={n} className="surface-flat p-4">
            <span className="font-pixel text-xs text-fg-muted">STEP {n}</span>
            <p className="mt-1 font-semibold">{t}</p>
            <p className="mt-1 text-sm text-fg-muted">{d}</p>
          </li>
        ))}
      </ol>

      <Card className="mt-8 space-y-7 p-6">
        <div>
          <p className="text-sm font-medium">What it covers</p>
          <p className="mt-1 text-sm text-fg-muted">
            The whole syllabus: one question from each of {chapterCount ? `all ${chapterCount}` : "the"} chapters. You don&rsquo;t pick chapters, so every one of them is
            measured.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {groups.map((g) => (
              <li key={g.subject} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm">
                <span aria-hidden className={cn("size-2", SUBJECT_STYLE[g.subject].bg)} />
                <span className="font-medium">{catalog.subject(g.subject)?.name}</span>
                <span className="tabular-nums text-fg-muted">{g.chapters.length} chapters</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-sm font-medium">Time</p>
          <p className="mt-1 text-sm text-fg-muted">
            About {duration} in all{chapterCount ? ` for ${chapterCount} questions` : ""}. You don&rsquo;t have to do it in one go: the clock only runs while the test is
            open, and your answers are saved, so you can take it over several sittings.
          </p>
        </div>

        <div className="space-y-2">
          <PlusNote>We aim for about 30% Easy, 50% Medium and 20% Hard across the test. If a chapter has no question at the level we need, it gets its nearest one.</PlusNote>
          <PlusNote>The diagnostic and its summary are free. Study plans (1 week, 2 weeks or 1 month) and the full chapter-by-chapter report are part of Tabby Plus.</PlusNote>
        </div>

        <Button size="lg" pixel onClick={start} disabled={busy || chapterCount === 0} className="w-full sm:w-auto">
          <Icon name="play" className="size-4" /> {busy ? "Preparing…" : "Start the diagnostic"}
        </Button>
        {DATA_SOURCE === "api" && (
          <p className="text-sm text-fg-muted">Took a diagnostic on another device or browser? It can&rsquo;t be linked here yet, so take a new one here to build a plan.</p>
        )}
      </Card>
    </>
  );
}

function InProgress({ phase, onDiscard }: { phase: Extract<Phase, { kind: "diagnostic" }>; onDiscard: () => void }) {
  return (
    <>
      <Eyebrow>Study plan</Eyebrow>
      <h1 className="mt-3 text-4xl font-semibold">Your diagnostic is waiting</h1>
      <Card className="mt-8 flex flex-wrap items-center gap-5 p-6">
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {phase.total ? `${phase.done} of ${phase.total} answered` : "In progress"}
          </p>
          <p className="mt-1 text-sm text-fg-muted">Answers are saved as you go. Submit it to see your report.</p>
          {phase.total > 0 && <PixelBar value={phase.done / phase.total} className="mt-3 max-w-sm" label={`${phase.done} of ${phase.total} answered`} />}
        </div>
        <ButtonLink href={`/practice/session/?id=${phase.attemptId}`} size="lg">
          Continue
        </ButtonLink>
      </Card>
      <button type="button" onClick={onDiscard} className="mt-4 text-sm text-fg-muted underline-offset-2 hover:text-fg hover:underline">
        Start a different diagnostic
      </button>
    </>
  );
}

/* ================================================================ report */

function BandChip({ band }: { band: ChapterView["band"] }) {
  const tone = band === "weak" ? "border-bad/50 text-bad" : band === "shaky" ? "border-review/50 text-review" : band === "strong" ? "border-ok/50 text-ok" : "border-line text-fg-muted";
  const glyph = band === "weak" ? "▁" : band === "shaky" ? "▃" : band === "strong" ? "▇" : "·";
  return (
    <span title={BAND_COPY[band].help} className={cn("inline-flex h-6 items-center gap-1.5 rounded-sm border px-2 text-xs font-medium", tone)}>
      <span aria-hidden>{glyph}</span>
      {BAND_COPY[band].label}
    </span>
  );
}

function ChapterLine({ c }: { c: ChapterView }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
      <span aria-hidden className={cn("size-2 shrink-0", SUBJECT_STYLE[c.subject].bg)} />
      <span className="min-w-0 flex-1 font-medium">{c.name}</span>
      {c.slow && <span className="text-xs text-fg-muted">correct but slow</span>}
      <span className="text-sm tabular-nums text-fg-muted">{c.answered ? `${c.correct} of ${c.answered} correct` : "no answer"}</span>
      <BandChip band={c.band} />
    </li>
  );
}

function ReportBody({ report, exam }: { report: ReportView; exam: ExamId }) {
  const mix = report.actualMix;
  return (
    <>
      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {report.subjects.map((x) => (
          <div key={x.subject} className="surface-flat p-4">
            <p className={cn("text-sm font-medium", SUBJECT_STYLE[x.subject].text)}>{x.name}</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
              {x.correct}
              <span className="text-base font-normal text-fg-subtle"> / {x.answered + x.skipped}</span>
            </p>
            <p className="text-sm text-fg-muted">
              correct{x.skipped ? ` · ${x.skipped} left blank` : ""}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-fg-muted">
        This test had {mix.easy} Easy, {mix.medium} Medium and {mix.hard} Hard question{mix.hard === 1 ? "" : "s"}.
        {mix.hard === 0 && " Hard problems are still being added, so their share went to Medium."}
      </p>

      <h2 className="mt-10 text-2xl font-semibold">Focus here first</h2>
      {report.focus.length ? (
        <ul className="surface mt-4 divide-y divide-line overflow-hidden p-0">
          {report.focus.map((c) => (
            <ChapterLine key={`${c.subject}/${c.chapter}`} c={c} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-fg-muted">No chapter stood out as weak. The plan will keep everything warm and push difficulty up.</p>
      )}

      <h2 className="mt-10 flex items-center gap-2 text-2xl font-semibold">
        Every chapter <PlusTag />
      </h2>
      {report.chapters ? (
        <ul className="surface mt-4 divide-y divide-line overflow-hidden p-0">
          {report.chapters.map((c) => (
            <ChapterLine key={`${c.subject}/${c.chapter}`} c={c} />
          ))}
        </ul>
      ) : (
        <PlusUnlock
          title="See every chapter you were tested on"
          body="Your summary and focus chapters are free. Plus opens the full breakdown behind them."
          highlights={[
            "Every chapter marked Needs work, Getting there or Strong",
            "The answers behind each judgement, including correct-but-slow chapters",
            "A 1-week, 2-week or 1-month study plan built from these results",
            ...(exam === "neet" ? [] : ["Every version of each library problem"]),
          ]}
        />
      )}
    </>
  );
}

function PlusTag() {
  return <PlusBadge />;
}

const PLAN_LENGTH_OPTIONS = [
  { id: "7", label: "1 week", note: "The final push: your weakest chapters, with a checkpoint on day 7." },
  { id: "14", label: "2 weeks", note: "Focused revision: weak chapters come back several times, with two checkpoints." },
  { id: "30", label: "1 month", note: "The wider syllabus: room for far more chapters, with a checkpoint every week." },
] as const;

function ReportScreen({ s, report, onPlan, onRestart }: { s: S; report: ReportView; onPlan: () => void; onRestart: () => void }) {
  // Study plans are Tabby Plus only. `report.plus` comes from the server; the API refuses POST /plans without Plus either way.
  const [minutes, setMinutes] = useState<"30" | "60" | "90" | "120">("60");
  const [days, setDays] = useState<"7" | "14" | "30">("14");
  const [busy, setBusy] = useState(false);
  const [needsPlus, setNeedsPlus] = useState(false);
  const [noDiagnostic, setNoDiagnostic] = useState(false);
  const showPaywall = needsPlus || !report.plus;

  const build = async () => {
    setBusy(true);
    try {
      await createPlan({ dailyMinutes: Number(minutes) as 30 | 60 | 90 | 120, days: Number(days) as PlanLength }, s);
      onPlan();
    } catch (e) {
      setBusy(false);
      if (e instanceof PlusRequiredError) setNeedsPlus(true);
      else if (e instanceof DiagnosticMissingError) setNoDiagnostic(true);
      else toast("Couldn't build the plan. Please try again.", { icon: "alert", tone: "warn" });
    }
  };

  return (
    <>
      <Eyebrow>Diagnostic report</Eyebrow>
      <h1 className="mt-3 text-4xl font-semibold">Here&rsquo;s where you stand</h1>
      <p className="mt-3 max-w-2xl text-fg-muted">Based only on this test and your earlier practice. More answers make it sharper; your plan updates as you go.</p>
      <ReportBody report={report} exam={s.user.exam} />

      <section aria-labelledby="build-h" className="mt-12">
        <h2 id="build-h" className="flex items-center gap-2 text-2xl font-semibold">
          Build your study plan <PlusTag />
        </h2>
        {!showPaywall && (
          <p className="mt-2 max-w-2xl text-sm text-fg-muted">
            Built from this diagnostic and everything you answer from here on, weakest chapters first. Choose how long and how much time you have each day.
          </p>
        )}
        {noDiagnostic ? (
          <div role="alert" className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-line-strong p-5">
            <div className="min-w-0 flex-1">
              <p className="font-medium">We can&rsquo;t find your diagnostic on this device</p>
              <p className="text-sm text-fg-muted">It was probably taken on another device or browser. A plan is built from a diagnostic, so take a short new one.</p>
            </div>
            <Button size="sm" onClick={onRestart}>
              Take a new diagnostic
            </Button>
          </div>
        ) : showPaywall ? (
          <PlusUnlock
            title="Your study plan is part of Tabby Plus"
            body={
              s.user.exam === "neet"
                ? "Your results are in. Plus turns them into a day-by-day plan: practice sessions, timed drills and mistakes to redo, adjusted after every session."
                : "Your results are in. Plus turns them into a day-by-day plan: practice sessions, specific problems and mistakes to redo, adjusted after every session."
            }
            highlights={planSellingPoints(s.user.exam)}
          />
        ) : (
          <Card className="mt-4 flex flex-wrap items-end gap-8 p-6">
            <div>
              <p className="text-sm font-medium">Length</p>
              <Segmented className="mt-3" label="Plan length" value={days} onChange={setDays} options={PLAN_LENGTH_OPTIONS.map(({ id, label }) => ({ id, label }))} />
              <p className="mt-2 max-w-xs text-sm text-fg-muted" aria-live="polite">
                {PLAN_LENGTH_OPTIONS.find((o) => o.id === days)?.note}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium">Time each day</p>
              <Segmented
                className="mt-3"
                label="Minutes a day"
                value={minutes}
                onChange={setMinutes}
                options={(["30", "60", "90", "120"] as const).map((m) => ({ id: m, label: `${m} min` }))}
              />
            </div>
            <Button size="lg" pixel onClick={build} disabled={busy}>
              {busy ? "Building…" : "Build my plan"}
            </Button>
          </Card>
        )}
      </section>
      <button type="button" onClick={onRestart} className="mt-6 text-sm text-fg-muted underline-offset-2 hover:text-fg hover:underline">
        Take a new diagnostic instead
      </button>
    </>
  );
}

/* ================================================================ plan */

const KIND_ICON: Record<ItemView["kind"], IconName> = {
  REVIEW_DIAGNOSTIC: "list",
  PRACTICE: "pencil",
  PROBLEMS: "grid",
  MISTAKES: "target",
  TIMED: "clock",
  CHECKPOINT: "flag",
  READ: "book",
};

function itemTitle(it: ItemView): string {
  const ch = it.chapterName ?? "";
  switch (it.kind) {
    case "REVIEW_DIAGNOSTIC":
      return "Go through your diagnostic answers and solutions";
    case "PRACTICE":
      return `Practise ${ch}`;
    case "PROBLEMS":
      return `Solve ${it.problems?.length ?? 0} problems in ${ch}`;
    case "MISTAKES":
      return `Redo your mistakes in ${ch}`;
    case "TIMED":
      return `Timed drill: ${ch}`;
    case "CHECKPOINT":
      return "Checkpoint test";
    case "READ":
      return `Read the ${ch} guide`;
  }
}

function itemDetail(it: ItemView): string {
  switch (it.kind) {
    case "REVIEW_DIAGNOSTIC":
      return "Read the solution for every question you missed or left blank.";
    case "PRACTICE":
      return `${it.size} questions · Learning mode, with solutions after each answer`;
    case "PROBLEMS":
      return "From the problem library";
    case "MISTAKES":
      return `Up to ${it.size} questions you got wrong before`;
    case "TIMED":
      return `${it.size} questions in ${Math.round((it.timeLimitSec ?? 0) / 60)} minutes. You were right here, just slow.`;
    case "CHECKPOINT":
      return `${it.size} mixed questions, timed. The rest of the plan re-weights from your answers.`;
    case "READ":
      return "";
  }
}

function PlanScreen({ s, plan, report, onChanged, onRestart }: { s: S; plan: PlanView; report: ReportView | null; onChanged: () => void; onRestart: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [showReport, setShowReport] = useState(false);
  const all = plan.plan.flatMap((d) => d.items);
  const done = all.filter((i) => i.completedAt).length;
  const today = plan.plan.find((d) => d.index === plan.todayIndex) ?? null;
  const finished = plan.todayIndex >= plan.days;
  const upcoming = plan.plan.filter((d) => d.index > plan.todayIndex);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const UPCOMING_SHOWN = 6;
  const visibleUpcoming = showAllUpcoming ? upcoming : upcoming.slice(0, UPCOMING_SHOWN);
  const past = plan.plan.filter((d) => d.index < plan.todayIndex);

  const start = async (it: ItemView) => {
    if (plan.locked) return; // lapsed Plus: the API refuses plan sessions; each task offers its free alternative instead
    setBusy(it.key);
    try {
      const href = await startItem(plan, it, s);
      if (href) router.push(href);
      else {
        setBusy(null);
        onChanged();
      }
    } catch (e) {
      setBusy(null);
      if (e instanceof PlusRequiredError) router.push(routes.pricing(routes.studyPlan));
      else toast(e instanceof Error ? e.message : "Couldn't start that.", { icon: "alert", tone: "warn" });
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Eyebrow className="flex items-center gap-2">
            Study plan <PlusTag />
          </Eyebrow>
          <h1 className="mt-3 text-4xl font-semibold">{finished ? "Study plan complete" : `Day ${plan.todayIndex + 1} of ${plan.days}`}</h1>
          <p className="mt-2 text-fg-muted">
            {plan.dailyMinutes} minutes a day · started {formatDate(plan.startsOn)}
          </p>
        </div>
        <div className="min-w-56">
          <p className="text-sm text-fg-muted">
            {done} of {all.length} tasks done
          </p>
          <PixelBar value={all.length ? done / all.length : 0} className="mt-2" label={`${done} of ${all.length} tasks done`} />
        </div>
      </div>

      {plan.locked && (
        <div role="note" className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-line-strong p-5">
          <PixelIcon name="lock" className="size-6 text-fg-muted" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Your study plan is paused</p>
            <p className="text-sm text-fg-muted">
              Study plans are part of Tabby Plus. Your plan and its progress are kept exactly as they were and pick up again with Plus. Chapter practice stays free, so each
              task below links to it where it can.
            </p>
          </div>
          <ButtonLink href={routes.pricing(routes.studyPlan)} size="sm">
            Continue with Plus
          </ButtonLink>
        </div>
      )}

      {finished ? (
        <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center">
          <TabbyMascot state="idle" className="h-16 text-fg-subtle" />
          <p className="mt-4 font-medium">You reached the end of this plan</p>
          <p className="mt-1 text-sm text-fg-muted">Take a new diagnostic to see what changed and get the next plan.</p>
          <Button className="mt-5" onClick={onRestart}>
            New diagnostic
          </Button>
        </div>
      ) : (
        today && (
          <section aria-labelledby="today-h" className="mt-10">
            <h2 id="today-h" className="text-2xl font-semibold">
              Today <span className="text-base font-normal text-fg-muted">· {formatDate(today.date)}</span>
            </h2>
            {today.items.length === 0 || today.light ? (
              <p className="mt-3 text-fg-muted">A light day: nothing new is due. Pick anything from the problem library if you have time.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {today.items.map((it) => (
                  <ItemCard key={it.key} it={it} s={s} busy={busy === it.key} onStart={() => start(it)} locked={plan.locked} alt={plan.locked ? freeAlternative(it, plan) : null} prominent />
                ))}
              </ul>
            )}
          </section>
        )
      )}

      <ChapterProgress items={all} />

      {upcoming.length > 0 && (
        <section aria-labelledby="next-h" className="mt-12">
          <h2 id="next-h" className="text-xl font-semibold">
            Coming up
          </h2>
          <p className="mt-1 text-sm text-fg-muted">These adjust to how today goes. Finished days stay as they were.</p>
          <ol className="mt-4 divide-y divide-line rounded-2xl border border-line">
            {visibleUpcoming.map((d) => (
              <li key={d.index} className="grid gap-2 px-4 py-3 sm:grid-cols-[7rem_1fr] sm:px-5">
                <span className="text-sm text-fg-muted">
                  <span className="font-medium text-fg">Day {d.index + 1}</span> · {formatDate(d.date, true)}
                </span>
                {d.light ? (
                  <span className="text-sm text-fg-muted">Light day</span>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {d.items.map((it) => (
                      <li key={it.key} className="inline-flex items-center gap-1.5 rounded-md bg-surface-2 px-2 py-1 text-sm">
                        <Icon name={KIND_ICON[it.kind]} className="size-3.5 text-fg-muted" />
                        {it.subject && <span aria-hidden className={cn("size-1.5", SUBJECT_STYLE[it.subject].bg)} />}
                        <span className="max-w-64 truncate">{shortTitle(it)}</span>
                        <span className="tabular-nums text-fg-subtle">{it.minutes}m</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          {upcoming.length > UPCOMING_SHOWN && (
            <button
              type="button"
              aria-expanded={showAllUpcoming}
              onClick={() => setShowAllUpcoming((x) => !x)}
              className="mt-3 inline-flex min-h-11 items-center text-sm text-fg-muted underline-offset-2 hover:text-fg hover:underline"
            >
              {showAllUpcoming ? "Show the next week only" : `Show all ${upcoming.length} upcoming days`}
            </button>
          )}
        </section>
      )}

      {past.length > 0 && (
        <details className="group mt-10">
          <summary className="cursor-pointer text-sm text-fg-muted hover:text-fg">Earlier days ({past.length})</summary>
          <ol className="mt-3 divide-y divide-line rounded-2xl border border-line">
            {past.map((d) => (
              <li key={d.index} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="w-24 text-fg-muted">Day {d.index + 1}</span>
                <span>
                  {d.items.filter((i) => i.completedAt).length} of {d.items.length} done
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}

      {report && (
        <section className="mt-12">
          <button type="button" aria-expanded={showReport} onClick={() => setShowReport((x) => !x)} className="flex items-center gap-2 text-sm font-medium text-fg-muted hover:text-fg">
            <Icon name="chevronRight" className={cn("size-4 transition-transform motion-reduce:transition-none", showReport && "rotate-90")} /> Diagnostic report
          </button>
          {showReport && <ReportBody report={report} exam={s.user.exam} />}
        </section>
      )}

      <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-line pt-6 text-sm text-fg-muted">
        <span>The plan uses only problems and sessions on Tabby, and it never predicts a rank or score.</span>
        <button type="button" onClick={onRestart} className="underline-offset-2 hover:text-fg hover:underline">
          Start over with a new diagnostic
        </button>
      </div>
    </>
  );
}

/** How far each chapter in this plan has come, from the plan's own tasks. Chapters under way first. */
function ChapterProgress({ items }: { items: ItemView[] }) {
  const [showAll, setShowAll] = useState(false);
  const rows = chapterProgress(items);
  if (rows.length === 0) return null;
  const SHOWN = 6;
  return (
    <section aria-labelledby="chapters-h" className="mt-12">
      <h2 id="chapters-h" className="text-xl font-semibold">
        Chapters in this plan
      </h2>
      <p className="mt-1 text-sm text-fg-muted">
        {rows.filter((r) => r.done === r.total).length} of {rows.length} finished
      </p>
      <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
        {(showAll ? rows : rows.slice(0, SHOWN)).map((r) => (
          <li key={r.key} className="min-w-0">
            <p className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">
                <span aria-hidden className={cn("mr-2 inline-block size-1.5 align-middle", SUBJECT_STYLE[r.subject].bg)} />
                {r.name}
              </span>
              <span className="shrink-0 tabular-nums text-fg-muted">
                {r.done} of {r.total} tasks
              </span>
            </p>
            <PixelBar value={r.done / r.total} className="mt-1.5" label={`${r.name}: ${r.done} of ${r.total} tasks done`} />
          </li>
        ))}
      </ul>
      {rows.length > SHOWN && (
        <button type="button" aria-expanded={showAll} onClick={() => setShowAll((x) => !x)} className="mt-3 inline-flex min-h-11 items-center text-sm text-fg-muted underline-offset-2 hover:text-fg hover:underline">
          {showAll ? "Show fewer" : `Show all ${rows.length} chapters`}
        </button>
      )}
    </section>
  );
}

function shortTitle(it: ItemView) {
  if (it.kind === "CHECKPOINT") return "Checkpoint test";
  if (it.kind === "REVIEW_DIAGNOSTIC") return "Review diagnostic";
  const verb = { PRACTICE: "Practise", PROBLEMS: "Problems", MISTAKES: "Mistakes", TIMED: "Timed", READ: "Read" }[it.kind];
  return `${verb} · ${it.chapterName ?? ""}`;
}

function formatDate(d: string, short = false) {
  return new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", short ? { day: "numeric", month: "short" } : { weekday: "short", day: "numeric", month: "short" });
}

/** What a lapsed-Plus student can still do for a task. Chapter practice, the problem library and their own results are free; the mistake notebook is Plus. */
function freeAlternative(it: ItemView, plan: PlanView): { href: string; label: string } | null {
  const track = trackOf(plan.exam);
  switch (it.kind) {
    case "PRACTICE":
      return it.subject && it.chapter ? { href: routes.chapterPractise(track, it.subject, it.chapter), label: "Practise this chapter" } : null;
    case "TIMED":
      return it.subject && it.chapter ? { href: routes.chapterPractise(track, it.subject, it.chapter, { timed: true }), label: "Timed practice for this chapter" } : null;
    case "PROBLEMS":
      return { href: `${routes.allQuestions}#library`, label: "Open the problem library" };
    case "REVIEW_DIAGNOSTIC":
      return { href: routes.results(plan.diagnosticAttemptId), label: "Review your diagnostic" };
    default:
      return null;
  }
}

function ItemCard({ it, s, busy, onStart, locked, alt = null, prominent }: { it: ItemView; s: S; busy: boolean; onStart: () => void; locked: boolean; alt?: { href: string; label: string } | null; prominent?: boolean }) {
  const router = useRouter();
  const [opening, setOpening] = useState<number | null>(null);
  const status = it.completedAt ? "done" : it.startedAt ? "started" : "todo";
  const openOne = async (n: number) => {
    setOpening(n);
    try {
      const id = await openProblem(n, s.user.exam, s);
      router.push(`/practice/session/?id=${id}`);
    } catch {
      setOpening(null);
      toast("Couldn't open that problem.", { icon: "alert", tone: "warn" });
    }
  };
  return (
    <li className={cn("surface-flat relative overflow-hidden p-4 sm:p-5", status === "done" && "opacity-70")}>
      {it.subject && <span aria-hidden className={cn("absolute inset-y-0 left-0 w-[3px]", SUBJECT_STYLE[it.subject].bg)} />}
      <div className="flex flex-wrap items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2">
          <Icon name={KIND_ICON[it.kind]} className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn("font-medium", prominent && "text-lg")}>{itemTitle(it)}</p>
          <p className="mt-0.5 text-sm text-fg-muted">{itemDetail(it)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {it.difficulty && <DifficultyChip difficulty={it.difficulty} />}
            <span className="text-xs tabular-nums text-fg-muted">about {it.minutes} min</span>
          </div>
        </div>
        {status === "done" ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-ok">
            <PixelIcon name="check" className="size-4" /> Done
          </span>
        ) : locked ? (
          alt ? (
            <ButtonLink href={alt.href} size="sm" variant="secondary">
              {alt.label}
            </ButtonLink>
          ) : (
            <span className="text-sm text-fg-muted">Part of Plus</span>
          )
        ) : it.kind === "PROBLEMS" && status === "started" ? null : (
          <Button size="sm" variant={status === "started" ? "secondary" : "primary"} onClick={onStart} disabled={busy}>
            {busy ? "Opening…" : status === "started" ? "Continue" : "Start"}
          </Button>
        )}
      </div>
      {it.kind === "PROBLEMS" && status !== "todo" && it.problems && (
        <ul className="mt-4 flex flex-wrap gap-2 pl-14">
          {it.problems.map((n) => (
            <li key={n}>
              <Button size="sm" variant="secondary" onClick={() => openOne(n)} disabled={opening !== null}>
                {opening === n ? "Opening…" : formatNumber(n)}
              </Button>
            </li>
          ))}
          <li>
            <Link href="/practice/#library" className="inline-flex h-9 items-center px-2 text-sm text-fg-muted hover:text-fg">
              Open the library
            </Link>
          </li>
        </ul>
      )}
    </li>
  );
}
