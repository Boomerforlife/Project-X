"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Reassurance } from "@/components/ui/Reassurance";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";

/**
 * Shown while a just-submitted diagnostic's report is fetched. The server builds the report inside that one request and
 * reports no progress, so nothing here is a percentage: the stages are only the states we actually know.
 *   1. Answers received: true by the time this renders (the attempt is submitted on this device).
 *   2. Building your report: the report request is in flight (or we are waiting for the server to finish saving).
 *   3. Report ready: the response arrived. The page moves on by itself.
 * The rotating line under stage 2 describes what that one step does; it never ticks anything off.
 */
export type ProcessingStatus = "working" | "waiting" | "ready" | "failed";

const WORK = [
  "Scoring every answer by subject",
  "Comparing chapters, Easy to Hard",
  "Weighing accuracy and time on each chapter",
  "Finding the chapters to focus on first",
];

export function DiagnosticProcessing({ status, answered, total, attemptId, onRetry }: { status: ProcessingStatus; answered: number; total: number; attemptId: string; onRetry: () => void }) {
  const [line, setLine] = useState(0);
  const active = status === "working" || status === "waiting";
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setLine((n) => (n + 1) % WORK.length), 2200);
    return () => clearInterval(t);
  }, [active]);

  const stages: { title: string; detail: string; state: "done" | "active" | "todo" | "failed" }[] = [
    { title: "Answers received", detail: total ? `${answered} of ${total} questions answered, all saved` : "All saved", state: "done" },
    {
      title: "Building your report",
      detail: status === "waiting" ? "Waiting for the server to finish saving your submission" : status === "failed" ? "This didn’t finish. Your answers are safe." : WORK[line]!,
      state: status === "ready" ? "done" : status === "failed" ? "failed" : "active",
    },
    { title: "Report ready", detail: status === "ready" ? "Opening it now" : "Chapter by chapter, with your study plan next", state: status === "ready" ? "done" : "todo" },
  ];

  return (
    <div className="mx-auto max-w-xl py-10 sm:py-16">
      <p className="eyebrow">Diagnostic</p>
      <h1 className="mt-3 text-balance text-3xl font-semibold sm:text-4xl">{status === "failed" ? "We couldn’t build your report yet" : status === "ready" ? "Your report is ready" : "Building your report"}</h1>
      <p className="mt-3 text-fg-muted">
        {status === "failed"
          ? "Your submitted answers are kept on our side. Try again in a moment; nothing needs to be re-taken."
          : "This usually takes a few seconds. You can keep this tab open or come back to Study plan later."}
      </p>

      <div className="surface edge-sheen mt-8 p-5 sm:p-6" role="status" aria-live="polite">
        <ol className="space-y-5">
          {stages.map((st) => (
            <li key={st.title} className={cn("grid grid-cols-[1.75rem_1fr] gap-3", st.state === "todo" && "opacity-55")}>
              <StageMark state={st.state} />
              <div className="min-w-0">
                <p className="font-medium">{st.title}</p>
                <p key={st.state === "active" ? line : st.state} className={cn("mt-0.5 text-sm text-fg-muted", st.state === "active" && "rise")}>
                  {st.detail}
                </p>
                {st.state === "active" && (
                  <div className="loading-line mt-3" aria-hidden>
                    <span />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
        <span className="sr-only">{status === "ready" ? "Report ready." : status === "failed" ? "The report could not be built." : "Building your report."}</span>
      </div>

      {active && <Reassurance pool="diagnostic" className="mt-4 text-center" />}

      {status === "failed" && (
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={onRetry}>
            <Icon name="rotate" className="size-4" /> Try again
          </Button>
          <Link href={routes.results(attemptId)} className="inline-flex h-10 items-center px-2 text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline">
            See your answers and score
          </Link>
        </div>
      )}
    </div>
  );
}

function StageMark({ state }: { state: "done" | "active" | "todo" | "failed" }) {
  if (state === "done")
    return (
      <span className="pop mt-0.5 grid size-6 place-items-center rounded-full bg-ok/15 text-ok">
        <Icon name="check" className="size-3.5" />
      </span>
    );
  if (state === "failed")
    return (
      <span className="mt-0.5 grid size-6 place-items-center rounded-full bg-review/15 text-review">
        <Icon name="alert" className="size-3.5" />
      </span>
    );
  if (state === "active")
    return (
      <span className="step-pulse mt-0.5 grid size-6 place-items-center rounded-full border border-fg text-fg">
        <span className="size-1.5 rounded-full bg-fg" />
      </span>
    );
  return <span className="mt-0.5 grid size-6 place-items-center rounded-full border border-line-strong" />;
}
