"use client";

/**
 * Shared pieces of the CUET UG student app: the sign-in gate (no JEE/NEET onboarding), honest state panels (no
 * mascot: these appear in the player, the mock and results), the question renderer and the solution view.
 * The question renderer never decides what may be revealed: callers pass `correctIds` only when the mode allows it.
 */
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { AnswerKeyWithLabels, PracticeQuestion, PublicSolution } from "@projectx/contracts";
import { Blocks } from "@/components/content/Blocks";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { retryLoad, useAuthStatus } from "@/lib/demo/store";
import { errorReason, type Draft } from "./logic";

// --------------------------------------------------------------------------------------------------------------- gate

/**
 * Client-side gate (UX only; the API enforces authorization). Unlike the JEE/NEET DemoGate it requires only a signed-in
 * account, never the JEE/NEET onboarding, so a CUET-only student reaches every CUET page.
 */
export function CuetGate({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const auth = useAuthStatus();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (auth.status === "signedOut") router.replace(`/login/?next=${encodeURIComponent(path + window.location.search)}`);
  }, [auth.status, router, path]);
  if (auth.status === "error") {
    return (
      <StatePanel
        tone="error"
        icon="wifiOff"
        title={auth.message || "We couldn't load your account."}
        body="Nothing was lost. Check your connection and try again."
        actions={<Button onClick={retryLoad}>Try again</Button>}
      />
    );
  }
  if (auth.status !== "ready") return <>{fallback}</>;
  return <>{children}</>;
}

// ------------------------------------------------------------------------------------------------------------ states

export function StatePanel({
  title,
  body,
  actions,
  icon = "info",
  tone = "neutral",
  className,
}: {
  title: string;
  body?: ReactNode;
  actions?: ReactNode;
  icon?: IconName;
  tone?: "neutral" | "error";
  className?: string;
}) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center sm:py-24", className)}>
      <span aria-hidden className={cn("grid size-12 place-items-center rounded-full border", tone === "error" ? "border-bad/50 text-bad" : "border-line-strong text-fg-muted")}>
        <Icon name={icon} className="size-5" />
      </span>
      <h1 className="mt-6 text-2xl font-semibold">{title}</h1>
      {body && <div className="mt-3 text-fg-muted">{body}</div>}
      {actions && <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}

/** Quiet loading line for the mascot-free screens. */
export function QuietLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-[50dvh] flex-col items-center justify-center gap-4 px-4 text-center">
      <span aria-hidden className="loading-line">
        <span />
      </span>
      <p className="text-sm text-fg-muted">{label}</p>
    </div>
  );
}

export type ErrorView = { title: string; body: string; icon: IconName; kind: "auth" | "network" | "plus" | "empty" | "missing" | "other" };

/** Plain-language copy for an API failure. */
export function describeError(e: unknown, what = "this"): ErrorView {
  const reason = errorReason(e);
  if (reason === "NO_QUESTIONS") {
    return { kind: "empty", icon: "book", title: "No questions here yet", body: "Verified practice questions for this selection are still being prepared. Nothing is wrong with your account." };
  }
  if (reason === "PREMIUM_REQUIRED") {
    return { kind: "plus", icon: "zap", title: "Part of Tabby Plus", body: `You need an active Tabby Plus pass to open ${what}.` };
  }
  if (isApiError(e)) {
    if (e.status === 401) return { kind: "auth", icon: "user", title: "Please sign in again", body: "Your session has ended. Sign in and you will come straight back here." };
    if (e.status === 404) return { kind: "missing", icon: "alert", title: "We couldn't find that", body: `The link may be old, or ${what} is no longer available.` };
    if (e.code === "NETWORK" || e.status === 0 || e.status >= 500) {
      return { kind: "network", icon: "wifiOff", title: "We couldn't reach the server", body: "Check your connection and try again. Nothing you have done is lost." };
    }
    if (e.status === 429) return { kind: "network", icon: "clock", title: "Too many requests", body: "Wait a few seconds, then try again." };
  }
  return { kind: "other", icon: "alert", title: "Something went wrong", body: "Please try again. If it keeps happening, let us know from the Contact page." };
}

export function ErrorPanel({ error, what, onRetry, extra }: { error: unknown; what?: string; onRetry?: () => void; extra?: ReactNode }) {
  const v = describeError(error, what);
  const path = usePathname();
  return (
    <StatePanel
      tone={v.kind === "empty" || v.kind === "plus" ? "neutral" : "error"}
      icon={v.icon}
      title={v.title}
      body={v.body}
      actions={
        <>
          {v.kind === "auth" && <ButtonLink href={`/login/?next=${encodeURIComponent(path)}`}>Sign in</ButtonLink>}
          {v.kind === "plus" && (
            <ButtonLink href={`/pricing/?next=${encodeURIComponent(path)}`} variant="plus">
              See Tabby Plus
            </ButtonLink>
          )}
          {onRetry && (v.kind === "network" || v.kind === "other") && <Button onClick={onRetry}>Try again</Button>}
          {extra}
        </>
      }
    />
  );
}

// ---------------------------------------------------------------------------------------------------------- question

/** Correct option labels ("B", "A, C") for an answer key, falling back to the question's option labels. */
export function correctLabelText(q: Pick<PracticeQuestion, "options">, key: AnswerKeyWithLabels): string {
  if (key.type === "NUMERICAL") return key.display_value;
  if (key.correct_labels?.length) return key.correct_labels.join(", ");
  return q.options
    .filter((o) => key.correct_option_ids.includes(o.id))
    .map((o) => o.label)
    .join(", ");
}

export function correctIdsOf(key: AnswerKeyWithLabels): string[] {
  return key.type === "NUMERICAL" ? [] : key.correct_option_ids;
}

/** Honest source line. AI-generated questions are always labelled as such (contract: CuetQuestionImportItem.origin). */
export function originLabel(q: Pick<PracticeQuestion, "attribution">): string {
  const a = q.attribution;
  if (a.origin === "PYQ") return a.year ? `Previous-year question, ${a.year}` : "Previous-year question";
  if (a.origin === "AI_GENERATED") return "AI-generated practice question";
  return "Tabby Prep practice question";
}

const DIFF: Record<string, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };
export const difficultyLabel = (d: string | null | undefined) => (d ? (DIFF[d] ?? d) : null);

export function QuestionView({
  question: q,
  draft,
  onToggle,
  onValue,
  disabled = false,
  correctIds = null,
  correctValue = null,
  numberLabel,
  size = "practice",
}: {
  question: PracticeQuestion;
  draft: Draft | null | undefined;
  onToggle?: (optionId: string) => void;
  onValue?: (value: string) => void;
  disabled?: boolean;
  /** Pass only when the mode may reveal the answer. */
  correctIds?: string[] | null;
  correctValue?: string | null;
  numberLabel?: string;
  size?: "practice" | "exam";
}) {
  const chosen = new Set(draft && "optionIds" in draft ? draft.optionIds : []);
  const revealed = correctIds !== null || correctValue !== null;
  const correct = new Set(correctIds ?? []);
  const multi = q.question_type === "MULTI_MCQ";
  return (
    <div>
      <div className={cn("leading-relaxed", size === "exam" ? "text-[1.02rem]" : "text-[1.075rem]")}>
        {numberLabel && <span className="sr-only">{numberLabel}. </span>}
        <Blocks blocks={q.content} fallback="" />
      </div>

      {q.question_type === "NUMERICAL" ? (
        <div className="mt-6">
          <label htmlFor={`num-${q.id}`} className="mb-2 block text-xs text-fg-muted">
            Enter a numerical value
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <input
              id={`num-${q.id}`}
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              disabled={disabled}
              value={draft && "value" in draft ? draft.value : ""}
              onChange={(e) => onValue?.(e.target.value.replace(/[^\d.\-]/g, "").slice(0, 12))}
              placeholder="e.g. 12.5"
              className="h-12 w-48 rounded-lg border border-line-strong bg-surface px-4 font-mono text-lg tabular-nums outline-none transition-colors placeholder:text-fg-subtle focus:border-fg"
            />
            {correctValue !== null && (
              <span className="text-sm">
                Correct answer: <span className="font-mono font-semibold text-ok">{correctValue}</span>
              </span>
            )}
          </div>
        </div>
      ) : (
        <fieldset className="mt-6" disabled={disabled}>
          <legend className="mb-3 text-xs text-fg-muted">{multi ? "Select all correct options" : "Select one option"}</legend>
          <div className="space-y-2.5" role={multi ? "group" : "radiogroup"}>
            {q.options.map((o, i) => {
              const isChosen = chosen.has(o.id);
              const isRight = correct.has(o.id);
              const state = revealed ? (isRight ? "right" : isChosen ? "wrong" : "idle") : isChosen ? "chosen" : "idle";
              return (
                <button
                  key={o.id}
                  type="button"
                  role={multi ? "checkbox" : "radio"}
                  aria-checked={isChosen}
                  aria-keyshortcuts={`${i + 1} ${o.label}`}
                  onClick={() => onToggle?.(o.id)}
                  className={cn(
                    "group flex min-h-11 w-full items-start gap-3.5 rounded-lg border px-4 py-3.5 text-left transition-[border-color,background-color] duration-150",
                    state === "idle" && "border-line hover:border-line-strong hover:bg-surface-2",
                    state === "chosen" && "border-fg bg-surface-2",
                    state === "right" && "border-ok/70 bg-ok/[0.07]",
                    state === "wrong" && "border-bad/70 bg-bad/[0.07]",
                    disabled && state === "idle" && "opacity-75",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-0.5 grid size-7 shrink-0 place-items-center text-sm font-semibold",
                      multi ? "rounded-[5px]" : "rounded-full",
                      state === "idle" && "bg-surface-3 text-fg-soft",
                      state === "chosen" && "bg-fg text-bg",
                      state === "right" && "bg-ok text-bg",
                      state === "wrong" && "bg-bad text-bg",
                    )}
                  >
                    {state === "right" ? <Icon name="check" className="size-4" /> : state === "wrong" ? <Icon name="x" className="size-4" /> : o.label}
                  </span>
                  <span className="min-w-0 flex-1 pt-0.5">
                    <span className="sr-only">Option {o.label}: </span>
                    <Blocks blocks={o.content} fallback="" zoom={false} />
                    {revealed && (isRight || isChosen) && (
                      <span className={cn("mt-1 block text-xs font-medium", isRight ? "text-ok" : "text-bad")}>
                        {isRight && isChosen ? "Your answer · correct" : isRight ? "Correct answer" : "Your answer · incorrect"}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}

/** Final answer first, then the reasoning, clearly separated (CLAUDE.md §7). */
export function SolutionView({ question, solution, answer }: { question: PracticeQuestion; solution: PublicSolution; answer: AnswerKeyWithLabels }) {
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-line bg-surface-2 px-4 py-3">
        <p className="text-xs uppercase tracking-wider text-fg-muted">Correct answer</p>
        <p className="mt-1 font-display text-xl font-semibold">{correctLabelText(question, answer)}</p>
        {solution.provenance === "OFFICIAL" && <p className="mt-1 text-xs text-fg-muted">Official solution</p>}
      </div>
      {solution.summary && <p className="text-fg-soft">{solution.summary}</p>}
      {solution.steps.length > 0 && (
        <section aria-label="Worked solution">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-fg-muted">Worked solution</h3>
          <ol className="mt-3 space-y-4">
            {solution.steps.map((s) => (
              <li key={s.index} className="flex gap-3">
                <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-line-strong text-xs font-semibold tabular-nums text-fg-soft">
                  {s.index}
                </span>
                <div className="min-w-0 flex-1 leading-relaxed">
                  <span className="sr-only">Step {s.index}. </span>
                  {s.title && <p className="font-medium">{s.title}</p>}
                  <Blocks blocks={s.blocks} fallback="" />
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      {solution.common_mistakes.length > 0 && (
        <section aria-label="Common mistakes">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-fg-muted">Common mistakes</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-fg-soft">
            {solution.common_mistakes.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** "+5 correct · −1 wrong · 0 unanswered" from a question's marks. */
export function MarkingLine({ marks, negative, className }: { marks: string | number; negative: string | number; className?: string }) {
  const neg = Math.abs(Number(negative));
  return (
    <p className={cn("text-xs text-fg-muted", className)}>
      Marking: <span className="tabular-nums text-fg-soft">+{Number(marks)}</span> correct <span aria-hidden>·</span>{" "}
      <span className="tabular-nums text-fg-soft">{neg ? `−${neg}` : "0"}</span> wrong <span aria-hidden>·</span> 0 unanswered
    </p>
  );
}
