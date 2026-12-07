"use client";

/**
 * CUET UG study plan (/plan/?exam=cuet): diagnostic -> report -> 1-week, 2-week or 1-month plan, like JEE and NEET, scoped
 * to the subjects the student takes. Diagnostic and summary are free; plans and the full unit-by-unit report are Tabby
 * Plus (the API enforces both). Copy is plain instruction: no readiness %, rank or predicted score.
 *
 * Subjects can be planned once their questions are sorted by unit and carry a difficulty (`plan_units` > 0); the rest are
 * shown as not plannable yet rather than hidden, so a student sees why their subject is missing.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CuetOverview, DiagnosticReport, PlanItem, StudyPlan } from "@projectx/contracts";
import { PlusUnlock } from "@/components/app/diagnostic/PlusUnlock";
import { readCombo } from "@/components/cuet/combo";
import { CUET_NAME, CUET_ROUTES } from "@/components/cuet/meta";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Card, Eyebrow, PageSkeleton, Segmented } from "@/components/ui/Primitives";
import { toast } from "@/components/ui/Toast";
import { cuetDashboard, cuetOverview } from "@/lib/api/cuet";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { BAND_COPY, PlusRequiredError } from "@/lib/plans";
import {
  createCuetPlan,
  cuetDiagnosticReport,
  cuetSessionHref,
  currentCuetPlan,
  forgetCuetDiagnostic,
  lastCuetDiagnostic,
  startCuetDiagnostic,
  startCuetItem,
} from "@/lib/plans/cuet";
import { CuetGate, ErrorPanel } from "./ui";

/** Seconds per diagnostic question (PLAN_CONFIG.diagnosticSecPerQuestion on the server). */
const SEC_PER_Q = 150;
const SEG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

type Phase =
  | { kind: "loading" }
  | { kind: "error"; error: unknown }
  | { kind: "setup" }
  | { kind: "diagnostic"; sessionId: string }
  | { kind: "report"; report: DiagnosticReport }
  | { kind: "plan"; plan: StudyPlan; report: DiagnosticReport | null };

export function CuetStudyPlan() {
  return (
    <CuetGate fallback={<PageSkeleton />}>
      <Root />
    </CuetGate>
  );
}

function Root() {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [overview, setOverview] = useState<CuetOverview | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    (async (): Promise<Phase> => {
      const [ov, dash, plan] = await Promise.all([
        cuetOverview().then((r) => r.data),
        cuetDashboard().catch(() => null),
        currentCuetPlan().catch((e) => {
          // A lapsed or free account still gets its read-only plan from the API; only a hard failure lands here.
          if (e instanceof PlusRequiredError) return null;
          throw e;
        }),
      ]);
      if (!live) return { kind: "loading" };
      setOverview(ov);
      setSaved(dash?.selected.map((s) => s.segment) ?? []);
      const last = lastCuetDiagnostic();
      if (plan) return { kind: "plan", plan, report: await cuetDiagnosticReport(plan.diagnostic_session_id).catch(() => null) };
      if (!last) return { kind: "setup" };
      try {
        const report = await cuetDiagnosticReport(last);
        return report.completed ? { kind: "report", report } : { kind: "diagnostic", sessionId: last };
      } catch (e) {
        if (isApiError(e) && e.status === 404) {
          forgetCuetDiagnostic();
          return { kind: "setup" };
        }
        throw e;
      }
    })().then(
      (p) => live && setPhase(p),
      (e) => live && setPhase({ kind: "error", error: e }),
    );
    return () => {
      live = false;
    };
  }, [nonce]);

  const startOver = () => {
    forgetCuetDiagnostic();
    setPhase({ kind: "setup" });
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      {phase.kind === "loading" && <PageSkeleton />}
      {phase.kind === "error" && <ErrorPanel error={phase.error} what={`your ${CUET_NAME} study plan`} onRetry={reload} />}
      {phase.kind === "setup" && overview && <Setup overview={overview} saved={saved} />}
      {phase.kind === "diagnostic" && <InProgress sessionId={phase.sessionId} onDiscard={startOver} />}
      {phase.kind === "report" && <ReportScreen report={phase.report} onPlan={reload} onRestart={startOver} />}
      {phase.kind === "plan" && <PlanScreen plan={phase.plan} report={phase.report} onRestart={startOver} />}
    </div>
  );
}

/* ================================================================ setup */

function Setup({ overview, saved }: { overview: CuetOverview; saved: string[] }) {
  const router = useRouter();
  const sp = useSearchParams();
  const max = Math.min(overview.pattern?.max_subjects ?? 5, 6);
  const plannable = overview.subjects.filter((s) => s.plan_units > 0);
  const can = useMemo(() => new Set(plannable.map((s) => s.segment)), [plannable]);
  // Preselect: the link's subjects, else the account's selection, else this browser's combination (only plannable ones).
  const initial = useMemo(() => {
    const fromUrl = (sp.get("subjects") ?? "").split(",").filter((x) => SEG.test(x));
    const pick = fromUrl.length ? fromUrl : saved.length ? saved : readCombo();
    return pick.filter((x) => can.has(x)).slice(0, max);
  }, [sp, saved, can, max]);
  const [chosen, setChosen] = useState<string[]>(initial);
  const [busy, setBusy] = useState(false);
  const notYet = [...new Set([...saved, ...readCombo()])].filter((x) => !can.has(x)).map((x) => overview.subjects.find((s) => s.segment === x)?.name ?? x);

  const units = plannable.filter((s) => chosen.includes(s.segment)).reduce((n, s) => n + s.plan_units, 0);
  const minutes = Math.round((units * SEC_PER_Q) / 60);
  const full = chosen.length >= max;
  const toggle = (seg: string) => setChosen((c) => (c.includes(seg) ? c.filter((x) => x !== seg) : full ? c : [...c, seg]));

  const start = async () => {
    setBusy(true);
    try {
      const r = await startCuetDiagnostic(chosen);
      router.push(cuetSessionHref(r.sessionId, true));
    } catch (e) {
      setBusy(false);
      toast(isApiError(e) ? e.message || "Couldn't start the diagnostic." : "Couldn't start the diagnostic. Check your connection.", { icon: "alert", tone: "warn" });
    }
  };

  return (
    <>
      <Eyebrow>{CUET_NAME} study plan</Eyebrow>
      <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">A plan for your CUET subjects</h1>
      <p className="mt-3 max-w-2xl text-lg text-fg-muted">
        Take one timed diagnostic with a question from every unit of the subjects you are taking. Your plan is then built from your answers alone: weakest units
        first, every unit covered, and it adjusts after every session.
      </p>

      <Card className="mt-8 space-y-6 p-6">
        <fieldset>
          <legend className="text-sm font-medium">Your subjects</legend>
          <p className="mt-1 text-sm text-fg-muted">
            Up to {max}. Subjects can be planned once their questions are sorted by unit; {plannable.length} of {overview.subjects.length} can be today.
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {plannable.map((s) => {
              const on = chosen.includes(s.segment);
              return (
                <li key={s.segment}>
                  <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm", on ? "border-fg bg-surface-2" : "border-line", !on && full && "opacity-60")}>
                    <input type="checkbox" className="size-4 accent-[var(--fg)]" checked={on} disabled={!on && full} onChange={() => toggle(s.segment)} />
                    <span className="min-w-0 flex-1">{s.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-fg-muted">{s.plan_units} units</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {notYet.length > 0 && (
            <p className="mt-3 text-sm text-fg-muted">
              Not plannable yet: {notYet.join(", ")}. You can still practise {notYet.length === 1 ? "it" : "them"} from the{" "}
              <Link href={CUET_ROUTES.dashboard} className="underline underline-offset-2">
                CUET dashboard
              </Link>
              .
            </p>
          )}
        </fieldset>

        <div>
          <p className="text-sm font-medium">Time</p>
          <p className="mt-1 text-sm text-fg-muted">
            {units > 0
              ? `${units} questions, about ${minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`}. It runs in the CUET exam screen: the timer keeps running once you start, so take it in one sitting.`
              : "Tick at least one subject."}
          </p>
        </div>

        <p className="flex items-start gap-2 text-sm text-fg-muted">
          <Icon name="info" className="mt-0.5 size-4 shrink-0" />
          The diagnostic and its summary are free. Study plans (1 week, 2 weeks or 1 month) and the full unit-by-unit report are part of Tabby Plus.
        </p>

        <Button size="lg" pixel onClick={() => void start()} disabled={busy || chosen.length === 0} className="w-full sm:w-auto">
          <Icon name="play" className="size-4" /> {busy ? "Preparing…" : "Start the diagnostic"}
        </Button>
      </Card>
    </>
  );
}

function InProgress({ sessionId, onDiscard }: { sessionId: string; onDiscard: () => void }) {
  return (
    <>
      <Eyebrow>{CUET_NAME} study plan</Eyebrow>
      <h1 className="mt-3 text-4xl font-semibold">Your diagnostic is waiting</h1>
      <Card className="mt-8 flex flex-wrap items-center gap-5 p-6">
        <p className="min-w-0 flex-1 text-fg-muted">Your answers are saved as you go. Submit the diagnostic to see your report.</p>
        <ButtonLink href={cuetSessionHref(sessionId, true)} size="lg">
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

type Unit = DiagnosticReport["focus"][number];

function BandChip({ band }: { band: Unit["band"] }) {
  const tone = band === "weak" ? "border-bad/50 text-bad" : band === "shaky" ? "border-review/50 text-review" : band === "strong" ? "border-ok/50 text-ok" : "border-line text-fg-muted";
  return (
    <span title={BAND_COPY[band].help} className={cn("inline-flex h-6 items-center rounded-sm border px-2 text-xs font-medium", tone)}>
      {BAND_COPY[band].label}
    </span>
  );
}

function UnitLine({ u }: { u: Unit }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{u.chapter.name}</span>
        <span className="block text-xs text-fg-muted">{u.subject.name.replace(/^CUET UG\s*/i, "")}</span>
      </span>
      {u.slow && <span className="text-xs text-fg-muted">correct but slow</span>}
      <span className="text-sm tabular-nums text-fg-muted">{u.answered ? `${u.correct} of ${u.answered} correct` : "no answer"}</span>
      <BandChip band={u.band} />
    </li>
  );
}

function ReportBody({ report }: { report: DiagnosticReport }) {
  return (
    <>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {report.subjects.map((x) => (
          <li key={x.subject.slug} className="surface-flat p-4">
            <p className="text-sm font-medium">{x.subject.name.replace(/^CUET UG\s*/i, "")}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {x.correct}
              <span className="text-base font-normal text-fg-muted"> / {x.answered + x.skipped} correct</span>
            </p>
            {x.skipped > 0 && <p className="text-xs text-fg-muted">{x.skipped} left blank</p>}
          </li>
        ))}
      </ul>
      {report.focus.length > 0 && (
        <section aria-labelledby="focus-h" className="mt-8">
          <h2 id="focus-h" className="text-lg font-semibold">
            Start with these units
          </h2>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
            {report.focus.map((u) => (
              <UnitLine key={u.chapter.slug} u={u} />
            ))}
          </ul>
        </section>
      )}
      {report.chapters && report.chapters.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-medium">Every unit ({report.chapters.length})</summary>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
            {report.chapters.map((u) => (
              <UnitLine key={u.chapter.slug} u={u} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

const DAYS: { id: "7" | "14" | "30"; label: string }[] = [
  { id: "7", label: "1 week" },
  { id: "14", label: "2 weeks" },
  { id: "30", label: "1 month" },
];
const MINUTES: { id: "30" | "60" | "90" | "120"; label: string }[] = [
  { id: "30", label: "30 min" },
  { id: "60", label: "1 hour" },
  { id: "90", label: "1.5 hours" },
  { id: "120", label: "2 hours" },
];

function ReportScreen({ report, onPlan, onRestart }: { report: DiagnosticReport; onPlan: () => void; onRestart: () => void }) {
  const [days, setDays] = useState<"7" | "14" | "30">("14");
  const [minutes, setMinutes] = useState<"30" | "60" | "90" | "120">("60");
  const [busy, setBusy] = useState(false);
  const [needPlus, setNeedPlus] = useState(!report.plus);

  const make = async () => {
    setBusy(true);
    try {
      await createCuetPlan(report.session_id, Number(days) as 7 | 14 | 30, Number(minutes) as 30 | 60 | 90 | 120);
      onPlan();
    } catch (e) {
      setBusy(false);
      if (e instanceof PlusRequiredError) setNeedPlus(true);
      else toast(isApiError(e) ? e.message || "Couldn't build the plan." : "Couldn't build the plan. Check your connection.", { icon: "alert", tone: "warn" });
    }
  };

  return (
    <>
      <Eyebrow>{CUET_NAME} diagnostic report</Eyebrow>
      <h1 className="mt-3 text-4xl font-semibold">Where you stand</h1>
      <ReportBody report={report} />
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href={CUET_ROUTES.results(report.session_id)} variant="secondary">
          See every answer and solution
        </ButtonLink>
      </div>

      {needPlus ? (
        <PlusUnlock
          title="Turn this into a day-by-day plan"
          body="Tabby Plus builds a 1-week, 2-week or 1-month plan from this diagnostic, weakest units first, and shows every unit's result."
          highlights={[
            "Built only from your own results: this diagnostic, then every answer you give after it",
            "Every unit of your subjects covered, weakest first",
            `Practice from official ${CUET_NAME} previous-year questions, with NTA's final answer keys`,
            "A checkpoint test every week that re-weights the rest of your plan",
          ]}
          next="/plan/?exam=cuet"
        />
      ) : (
        <Card className="mt-8 space-y-5 p-6">
          <h2 className="text-lg font-semibold">Build your plan</h2>
          <div className="flex flex-wrap gap-6">
            <div>
              <p className="mb-2 text-sm text-fg-muted">How long</p>
              <Segmented label="Plan length" value={days} onChange={setDays} options={DAYS} />
            </div>
            <div>
              <p className="mb-2 text-sm text-fg-muted">Time a day</p>
              <Segmented label="Time a day" value={minutes} onChange={setMinutes} options={MINUTES} />
            </div>
          </div>
          <Button size="lg" pixel onClick={() => void make()} disabled={busy}>
            {busy ? "Building…" : "Build my plan"}
          </Button>
        </Card>
      )}
      <button type="button" onClick={onRestart} className="mt-6 text-sm text-fg-muted underline-offset-2 hover:text-fg hover:underline">
        Take a new diagnostic
      </button>
    </>
  );
}

/* ================================================================ plan */

function itemTitle(it: PlanItem): string {
  const u = it.chapter?.name ?? "";
  switch (it.kind) {
    case "REVIEW_DIAGNOSTIC":
      return "Go through your diagnostic answers and solutions";
    case "PRACTICE":
      return `Practise ${u}`;
    case "PROBLEMS":
      return `Problems in ${u}`;
    case "MISTAKES":
      return `Redo your mistakes in ${u}`;
    case "TIMED":
      return `Timed drill: ${u}`;
    case "CHECKPOINT":
      return "Checkpoint test";
    case "READ":
      return `Read up on ${u}`;
  }
}

function itemDetail(it: PlanItem): string {
  const subject = it.subject ? `${it.subject.name.replace(/^CUET UG\s*/i, "")} · ` : "";
  switch (it.kind) {
    case "REVIEW_DIAGNOSTIC":
      return "Read the solution for every question you missed or left blank.";
    case "PRACTICE":
      return `${subject}${it.size} questions, with the answer after each one`;
    case "MISTAKES":
      return `${subject}up to ${it.size} questions you got wrong before`;
    case "TIMED":
      return `${subject}${it.size} questions in ${Math.round((it.time_limit_sec ?? 0) / 60)} minutes. You were right here, just slow.`;
    case "CHECKPOINT":
      return `${it.size} mixed questions, timed. The rest of the plan re-weights from your answers.`;
    default:
      return subject.replace(/ · $/, "");
  }
}

const startable = (it: PlanItem) => it.kind !== "PROBLEMS" && it.kind !== "READ";

function PlanScreen({ plan, report, onRestart }: { plan: StudyPlan; report: DiagnosticReport | null; onRestart: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const today = plan.plan_days.find((d) => d.index === plan.today_index) ?? null;
  const later = plan.plan_days.filter((d) => d.index > plan.today_index);
  const finished = plan.today_index >= plan.days;

  const open = async (it: PlanItem) => {
    setBusy(it.key);
    try {
      const href = await startCuetItem(plan, it);
      if (href) router.push(href);
      else setBusy(null);
    } catch (e) {
      setBusy(null);
      toast(e instanceof PlusRequiredError ? "Plans are part of Tabby Plus." : isApiError(e) ? e.message || "Couldn't start this." : "Couldn't start this. Check your connection.", {
        icon: "alert",
        tone: "warn",
      });
    }
  };

  return (
    <>
      <Eyebrow>{CUET_NAME} study plan</Eyebrow>
      <h1 className="mt-3 text-4xl font-semibold">{finished ? "Your plan is finished" : `Day ${plan.today_index + 1} of ${plan.days}`}</h1>
      <p className="mt-2 text-fg-muted">
        {plan.daily_minutes} minutes a day · started {plan.starts_on}
      </p>
      {plan.locked && (
        <p role="status" className="mt-4 rounded-lg border border-line bg-surface-2 px-4 py-3 text-sm">
          Your Tabby Plus has ended, so this plan is read-only. Nothing was deleted.{" "}
          <Link href="/pricing/?next=%2Fplan%2F%3Fexam%3Dcuet" className="underline underline-offset-2">
            Renew Plus
          </Link>{" "}
          to carry on.
        </p>
      )}

      {today && (
        <section aria-labelledby="today-h" className="mt-8">
          <h2 id="today-h" className="text-lg font-semibold">
            Today{today.light ? " (a lighter day)" : ""}
          </h2>
          <ul className="mt-3 space-y-3">
            {today.items.map((it) => (
              <li key={it.key} className="surface-flat flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className={cn("font-medium", it.completed_at && "text-fg-muted line-through")}>{itemTitle(it)}</p>
                  <p className="mt-0.5 text-sm text-fg-muted">
                    {itemDetail(it)} · about {it.minutes} min
                  </p>
                </div>
                {it.completed_at ? (
                  <span className="inline-flex items-center gap-1 text-sm text-ok">
                    <Icon name="check" className="size-4" /> Done
                  </span>
                ) : (
                  startable(it) && (
                    <Button onClick={() => void open(it)} disabled={plan.locked || busy !== null}>
                      {busy === it.key ? "Opening…" : it.started_at ? "Continue" : "Start"}
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {later.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-medium">The rest of your plan ({later.length} days)</summary>
          <ol className="mt-3 space-y-4">
            {later.map((d) => (
              <li key={d.index}>
                <p className="text-sm font-medium">
                  Day {d.index + 1} · {d.date}
                  {d.light ? " · lighter day" : ""}
                </p>
                <ul className="mt-1 list-disc pl-5 text-sm text-fg-muted">
                  {d.items.map((it) => (
                    <li key={it.key}>{itemTitle(it)}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-fg-subtle">Later days re-plan from your answers, so they can change.</p>
        </details>
      )}

      {report && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-medium">Your diagnostic report</summary>
          <ReportBody report={report} />
        </details>
      )}

      <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <Link href={CUET_ROUTES.dashboard} className="text-fg-muted underline-offset-2 hover:text-fg hover:underline">
          {CUET_NAME} dashboard
        </Link>
        <button type="button" onClick={onRestart} className="text-fg-muted underline-offset-2 hover:text-fg hover:underline">
          Take a new diagnostic and re-plan
        </button>
      </div>
    </>
  );
}
