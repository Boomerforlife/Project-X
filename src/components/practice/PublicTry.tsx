"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { AnswerKey } from "@/contracts";
import { Button, ButtonLink, inputClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { recordStandaloneAttempt, useDemo, type AnswerResponseInput } from "@/lib/demo/store";
import { acceptedOptionIds, answerLabel, isCorrect } from "@/lib/practice/check";
import { promo, usePromoBusy, useResultClearOfDock } from "@/lib/promo/client";
import { SigninSlot } from "@/components/promo/SigninPrompt";
import { AnimatedCheck, ParticleBurst } from "./FeedbackMarks";
import { lightHaptic, pickFeedback } from "./feedback";
import "./feedback.css";

/**
 * Try a public question without an account: pick an option (or type a number), check it, see the answer, move on to
 * the next question of the chapter. The answer is already public on this page (collapsed solution), so checking in the
 * browser reveals nothing new and needs no login.
 *
 * While the question is unanswered nothing may interrupt it; once checked (or its solution opened) the page offers the
 * sign-in prompt its place under the result (lib/promo), so it covers nothing.
 */

type OptionView = { id: string; node: ReactNode };

export function PublicTry({
  type,
  options,
  answer,
  nextHref,
  prevHref = null,
  position = null,
  solutionId,
  questionId,
  optionRefs = {},
}: {
  type: "single_correct" | "multiple_correct" | "numerical";
  options: OptionView[];
  /** Null when the page has no answer to check against: the options are then shown read-only. */
  answer: AnswerKey | null;
  nextHref: string | null;
  prevHref?: string | null;
  /** "Question 12 of 340 in Electrostatics": where this question sits in its chapter's list. */
  position?: string | null;
  /** id of the collapsed solution <details>, opened by "See the solution". */
  solutionId: string;
  /** API question id and option label -> option id: lets a signed-in student's answer be recorded (P0.5). */
  questionId?: string;
  optionRefs?: Record<string, string>;
}) {
  const s = useDemo();
  const signedOut = s !== null && !s.user;
  const signedIn = Boolean(s?.user);
  // Signed in: the first check on this page is recorded on the server (progress, streak, mistake notebook). "Try again"
  // is practice on the same page and is not recorded twice.
  const recorded = useRef(false);
  const openedAt = useRef<number | null>(null);
  const [saved, setSaved] = useState<"saving" | "saved" | "failed" | null>(null);
  useEffect(() => {
    openedAt.current = Date.now();
  }, []);
  const [picked, setPicked] = useState<string[]>([]);
  const [value, setValue] = useState("");
  const [result, setResult] = useState<"correct" | "wrong" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [solutionOpened, setSolutionOpened] = useState(false);
  /** "Try again" on the same question is not another question answered. */
  const counted = useRef(false);
  const inputId = useId();

  useEffect(() => {
    const d = document.getElementById(solutionId);
    if (!(d instanceof HTMLDetailsElement)) return;
    const onToggle = () => d.open && setSolutionOpened(true);
    d.addEventListener("toggle", onToggle);
    return () => d.removeEventListener("toggle", onToggle);
  }, [solutionId]);
  const resultRef = useResultClearOfDock<HTMLParagraphElement>(result !== null);
  const endBusy = usePromoBusy(answer !== null && result === null && !solutionOpened);

  /** "Next question": now and then the sign-in window stands in the way first, and takes them on when closed. */
  const onNext = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !nextHref) return;
    if (promo()?.next(nextHref)) e.preventDefault();
  };

  const canCheck = answer !== null && (type === "numerical" ? value.trim() !== "" && Number.isFinite(Number(value)) : picked.length > 0);

  function toggle(id: string) {
    if (result) return;
    setPicked((p) => (type === "multiple_correct" ? (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]) : [id]));
  }

  function response(): AnswerResponseInput | null {
    if (type === "numerical") return { type: "NUMERICAL", value: value.trim() };
    if (type === "single_correct") {
      const id = optionRefs[picked[0] ?? ""];
      return id ? { type: "SINGLE_MCQ", option_id: id } : null;
    }
    return picked.every((p) => optionRefs[p]) ? { type: "MULTI_MCQ", option_ids: picked.map((p) => optionRefs[p]!) } : null;
  }

  function record(r: AnswerResponseInput | null) {
    if (!r || !questionId || recorded.current) return;
    recorded.current = true;
    setSaved("saving");
    const spent = openedAt.current ? (Date.now() - openedAt.current) / 1000 : 0;
    void recordStandaloneAttempt({ questionId, response: r, timeSpentSec: spent }).then((x) => setSaved(x ? "saved" : "failed"));
  }

  function check() {
    if (!answer || !canCheck) return;
    const ok = isCorrect(answer, picked, value);
    setResult(ok ? "correct" : "wrong");
    setMsg(pickFeedback(ok ? "correct" : "wrong"));
    if (ok) lightHaptic();
    // The question is finished: this is the natural break.
    endBusy();
    if (!counted.current) promo()?.answered();
    counted.current = true;
    const r = response();
    if (signedIn) return record(r);
    // Kept for this tab, so signing in from here saves the answer that was just given.
    if (r && questionId) {
      const spent = openedAt.current ? (Date.now() - openedAt.current) / 1000 : 0;
      promo()?.remember({ kind: "answer", questionId, response: r, timeSpentSec: spent });
    }
  }

  function reset() {
    setPicked([]);
    setValue("");
    setResult(null);
    setMsg(null);
  }

  function openSolution() {
    const d = document.getElementById(solutionId);
    if (d instanceof HTMLDetailsElement) {
      d.open = true;
      d.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const correctIds = acceptedOptionIds(answer);

  return (
    <div className="mt-3">
      {options.length > 0 && (
        <fieldset>
          <legend className="sr-only">{type === "multiple_correct" ? "Choose all correct options" : "Choose one option"}</legend>
          <ol className="space-y-3" aria-label="Options">
            {options.map((o) => {
              const on = picked.includes(o.id);
              const isKey = result !== null && correctIds.includes(o.id);
              const wrongPick = result !== null && on && !correctIds.includes(o.id);
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => toggle(o.id)}
                    disabled={answer === null}
                    aria-pressed={on}
                    className={cn(
                      "flex w-full items-start gap-4 rounded-md border px-4 py-3 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.99]",
                      isKey && result === "correct" && "fb-ring",
                      (isKey || wrongPick) && "fb-ease",
                      answer !== null && !result && "hover:border-line-strong hover:bg-surface-2",
                      on && !result ? "border-fg bg-surface-2" : "border-line",
                      isKey && "border-ok bg-ok/5",
                      wrongPick && "border-bad bg-bad/5",
                      answer === null && "cursor-default",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 grid size-7 shrink-0 place-items-center rounded-sm text-sm font-semibold",
                        on && !result ? "bg-fg text-bg" : "bg-surface-3",
                      )}
                    >
                      {o.id}
                    </span>
                    <span className="min-w-0 flex-1 pt-0.5">{o.node}</span>
                    {isKey && <span className="shrink-0 pt-1 text-xs font-semibold text-ok">✓ Answer</span>}
                    {wrongPick && <span className="shrink-0 pt-1 text-xs font-semibold text-bad">✗ Your pick</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </fieldset>
      )}

      {type === "numerical" && answer !== null && (
        <div className="mt-6 max-w-xs">
          <label htmlFor={inputId} className="text-sm font-medium">
            Your answer
          </label>
          <input
            id={inputId}
            inputMode="decimal"
            autoComplete="off"
            value={value}
            disabled={result !== null}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") check();
            }}
            className={inputClass("mt-1.5 tabular-nums")}
            placeholder="Enter a number"
          />
        </div>
      )}

      {answer !== null && (
        // Phones: the answer bar sticks to the bottom (above the tab bar) while the options are on screen, so "Check
        // answer" is never 1,900 px away below tall option images.
        <div className="mt-6 flex flex-wrap items-center gap-3 max-sm:sticky max-sm:bottom-[var(--tabbar-h,0px)] max-sm:z-20 max-sm:-mx-4 max-sm:border-t max-sm:border-line max-sm:bg-bg/95 max-sm:px-4 max-sm:py-3 max-sm:backdrop-blur-md">
          {result === null ? (
            <Button onClick={check} disabled={!canCheck} className="max-sm:flex-1">
              Check answer
            </Button>
          ) : (
            <>
              {nextHref && (
                <ButtonLink href={nextHref} pixel className="max-sm:flex-1" onClick={onNext}>
                  Next question →
                </ButtonLink>
              )}
              <Button variant="secondary" onClick={openSolution}>
                <span className="sm:hidden">Solution</span>
                <span className="hidden sm:inline">See the answer and solution</span>
              </Button>
              <Button variant="ghost" onClick={reset}>
                Try again
              </Button>
            </>
          )}
        </div>
      )}

      <p ref={resultRef} role="status" aria-live="polite" className="mt-4 min-h-6 text-sm">
        {result === "correct" && (
          <span className="inline-flex items-center gap-2 font-semibold text-ok">
            <span className="fb-badge relative inline-grid size-5 place-items-center rounded-full bg-ok text-bg">
              <AnimatedCheck className="size-3" />
              <ParticleBurst />
            </span>
            Correct. {msg ?? "Nice work."}
          </span>
        )}
        {result === "wrong" && (
          <span className="font-semibold text-bad">
            Not quite. The answer is {answerText(answer)}.
            {msg && <span className="ml-1 font-normal text-fg-soft">{msg}</span>}
          </span>
        )}
        {saved === "saved" && <span className="ml-2 text-fg-muted">{result === "wrong" ? "Saved to your progress and your mistakes." : "Saved to your progress."}</span>}
        {saved === "failed" && <span className="ml-2 text-fg-muted">Couldn&rsquo;t save this one to your account.</span>}
      </p>

      {signedOut && (result !== null || solutionOpened) && <SigninSlot />}

      {(prevHref || nextHref || position) && (
        <nav aria-label="Questions in this chapter" className="mt-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line pt-4 text-sm">
          {prevHref ? (
            <ButtonLink href={prevHref} variant="ghost" size="sm" className="max-sm:min-h-11">
              ← Previous
            </ButtonLink>
          ) : (
            <span />
          )}
          {position && <span className="text-xs text-fg-muted max-sm:order-first max-sm:w-full max-sm:text-center">{position}</span>}
          {nextHref ? (
            <ButtonLink href={nextHref} variant="ghost" size="sm" className="max-sm:min-h-11" onClick={onNext}>
              Next →
            </ButtonLink>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}

function answerText(a: AnswerKey | null): string {
  if (!a) return "";
  return answerLabel(a);
}

/** Signed-out visitors go to a public question; signed-in students to the practice launcher. */
export function PracticeLink({
  signedInHref,
  publicHref,
  children,
  ...rest
}: { signedInHref: string; publicHref: string | null; children: ReactNode } & Omit<Parameters<typeof ButtonLink>[0], "href" | "children">) {
  const s = useDemo();
  const signedOut = s !== null && !s.user;
  // No public destination: the link is for signed-in students only (a visitor would just hit the login page).
  if (signedOut && !publicHref) return null;
  const href = signedOut && publicHref ? publicHref : signedInHref;
  return (
    <ButtonLink href={href} {...rest}>
      {children}
    </ButtonLink>
  );
}

