"use client";

/**
 * CUET UG results (/results/cuet/?session=<id>), for mocks and learning sessions. Score and counts come from
 * GET /cuet/sessions/{id}/analysis (CUET marking, computed by the server); the question-by-question review from
 * GET /practice/sessions/{id}. No mascot, no ads (src/lib/ads/policy.ts blocks /results/cuet/).
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { CuetSessionAnalysis, SessionDetail } from "@projectx/contracts";
import { CUET_ROUTES } from "@/components/cuet/meta";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Bar, PageSkeleton } from "@/components/ui/Primitives";
import { cuetSessionAnalysis } from "@/lib/api/cuet";
import { getSession } from "@/lib/api/student";
import { SessionXp } from "@/components/xp/SessionXp";
import { cn } from "@/lib/cn";
import { formatDuration, formatMarks, formatPct, formatScore, fromResponse, subjectSegment } from "./logic";
import { forgetMockRequest } from "./storage";
import { CuetGate, ErrorPanel, QuestionView, SolutionView, StatePanel, correctIdsOf, difficultyLabel, originLabel } from "./ui";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function CuetResultsEntry() {
  return (
    <CuetGate fallback={<PageSkeleton />}>
      <ResultsLoader />
    </CuetGate>
  );
}

function ResultsLoader() {
  const id = useSearchParams().get("session") ?? "";
  const valid = UUID.test(id);
  const [state, setState] = useState<{ phase: "loading" } | { phase: "error"; error: unknown } | { phase: "ready"; analysis: CuetSessionAnalysis; detail: SessionDetail }>({
    phase: "loading",
  });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!valid) return;
    let live = true;
    Promise.all([cuetSessionAnalysis(id), getSession(id)])
      .then(([analysis, detail]) => live && setState({ phase: "ready", analysis, detail }))
      .catch((e) => live && setState({ phase: "error", error: e }));
    return () => {
      live = false;
    };
  }, [id, valid, nonce]);

  if (!valid) return <StatePanel title="No result selected" body="Open a result from your CUET UG dashboard." actions={<ButtonLink href={CUET_ROUTES.dashboard}>CUET UG dashboard</ButtonLink>} />;
  if (state.phase === "loading") return <PageSkeleton />;
  if (state.phase === "error") {
    const retry = () => {
      setState({ phase: "loading" });
      setNonce((n) => n + 1);
    };
    return <ErrorPanel error={state.error} what="this result" onRetry={retry} />;
  }
  const { analysis, detail } = state;
  if (analysis.status === "ACTIVE") {
    const href = analysis.mock
      ? CUET_ROUTES.mock(analysis.mock.slug)
      : analysis.paper
        ? CUET_ROUTES.paper(analysis.paper.slug)
        : `${CUET_ROUTES.practice}?session=${analysis.session_id}`;
    return (
      <StatePanel
        title="This session isn't finished yet"
        body="Results appear once you submit. Your answers so far are saved."
        actions={<ButtonLink href={href}>{analysis.mock ? "Return to the mock" : analysis.paper ? "Return to the paper" : "Continue practising"}</ButtonLink>}
      />
    );
  }
  return <ResultsView analysis={analysis} detail={detail} />;
}

type Filter = "all" | "wrong" | "correct" | "unanswered";

function ResultsView({ analysis: a, detail }: { analysis: CuetSessionAnalysis; detail: SessionDetail }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const first = detail.items[0]?.question;
  const marksCorrect = a.mock?.marks_correct ?? (first ? Number(first.marks) : 5);
  const marksWrong = Math.abs(a.mock?.marks_wrong ?? (first ? Number(first.negative_marks) : 1));
  const subjectSeg = a.mock?.subject.segment ?? (first ? subjectSegment(first.subject.slug) : null);
  const subjectName = a.mock?.subject.name ?? first?.subject.name.replace(/^CUET UG\s*/i, "") ?? "CUET UG";
  const title = a.mock?.title ?? a.paper?.title ?? (detail.session.mode === "MISTAKES" ? "Mistake review" : detail.session.mode === "BOOKMARKS" ? "Bookmark review" : `${subjectName} practice`);
  const scorePct = a.max_score > 0 ? Math.max(0, a.score) / a.max_score : 0;

  // Unit segment -> API chapter slug, so a weak unit links straight into practice.
  const unitSlug = useMemo(() => {
    const m = new Map<string, string>();
    for (const it of detail.items) m.set(it.question.chapter.segment, it.question.chapter.slug);
    return m;
  }, [detail.items]);
  const weak = a.by_unit.filter((u) => u.attempted > 0 && u.correct / u.attempted < 0.6).sort((x, y) => x.correct / x.attempted - y.correct / y.attempted);

  // Mocks and past papers can be retried as a new attempt (CLAUDE.md §6C: the earlier result is kept).
  const timed = Boolean(a.mock || a.paper);
  const retry = () => {
    if (a.mock) {
      forgetMockRequest(a.mock.slug);
      router.push(`${CUET_ROUTES.mock(a.mock.slug)}&new=1`);
    } else if (a.paper) {
      router.push(`${CUET_ROUTES.paper(a.paper.slug)}&new=1`);
    }
  };

  const rows = detail.items.map((it, i) => ({ ...it, n: i + 1, status: !it.attempt ? "unanswered" : it.attempt.is_correct ? "correct" : "wrong" }) as const);
  const shown = rows.filter((r) => filter === "all" || r.status === filter);

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <p className="eyebrow">
        <Link href={CUET_ROUTES.dashboard} className="hover:text-fg">
          CUET UG
        </Link>{" "}
        &middot; {a.mock ? "Mock test result" : a.paper ? "Past paper result" : "Practice result"}
      </p>
      <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-fg-muted">
        {new Date(a.started_at).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}
        {a.status === "ABANDONED" ? " · left unfinished" : ""}
      </p>

      {/* Score */}
      <section aria-labelledby="score-h" className="surface mt-8 p-6 sm:p-8">
        <h2 id="score-h" className="sr-only">
          Score
        </h2>
        <div className="flex flex-wrap items-end gap-x-10 gap-y-6">
          <div>
            <p className="text-xs uppercase tracking-wider text-fg-muted">Score</p>
            <p className="mt-1 font-display text-5xl font-semibold tabular-nums">
              {formatScore(a.score)}
              <span className="text-2xl text-fg-muted"> / {formatScore(a.max_score)}</span>
            </p>
          </div>
          <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <Fact label="Correct" value={a.correct} icon="check" tone="text-ok" />
            <Fact label="Wrong" value={a.wrong} icon="x" tone="text-bad" />
            <Fact label="Unanswered" value={a.unanswered} icon="dots" tone="text-fg-muted" />
            <Fact label="Accuracy" value={formatPct(a.accuracy)} />
          </dl>
        </div>
        <Bar value={scorePct} className="mt-6" label={`Score ${Math.round(scorePct * 100)} percent of maximum`} />
        <p className="mt-4 text-sm text-fg-muted">
          CUET UG marking: {formatMarks(marksCorrect)} for each correct answer, {formatMarks(-marksWrong)} for each wrong one, 0 for unanswered.
          {a.time_spent_ms > 0 ? ` Time on answered questions: ${formatDuration(a.time_spent_ms)}.` : ""}
        </p>
        {a.wrong > 0 && (
          <p className="mt-2 text-sm text-fg-muted">
            The {a.wrong} question{a.wrong === 1 ? " you got" : "s you got"} wrong {a.wrong === 1 ? "is" : "are"} in your CUET mistakes. Practise them again from the Review section of your dashboard.
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          {timed && <Button onClick={retry}>Retry as a new attempt</Button>}
          <ButtonLink href={subjectSeg ? `${CUET_ROUTES.dashboard}?subject=${encodeURIComponent(subjectSeg)}` : CUET_ROUTES.dashboard} variant={timed ? "secondary" : "primary"}>
            CUET UG dashboard
          </ButtonLink>
        </div>
        {timed && <p className="mt-3 text-xs text-fg-muted">A retry starts a fresh attempt. This result stays in your history.</p>}
      </section>
      <SessionXp xp={detail.xp_earned} />

      {/* Units */}
      {a.by_unit.length > 0 && (
        <section aria-labelledby="units-h" className="mt-10">
          <h2 id="units-h" className="text-xl font-semibold">
            By unit
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[34rem] text-sm">
              <thead className="bg-surface-2 text-left text-xs text-fg-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Unit
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">
                    Attempted
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">
                    Correct
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">
                    Score
                  </th>
                  <th scope="col" className="w-40 px-4 py-2.5 font-medium">
                    Accuracy
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {a.by_unit.map((u) => {
                  const acc = u.attempted ? u.correct / u.attempted : null;
                  return (
                    <tr key={u.segment}>
                      <th scope="row" className="px-4 py-3 text-left font-medium">
                        {u.name}
                      </th>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {u.attempted}/{u.total}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{u.correct}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatScore(u.score)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Bar value={acc ?? 0} className="flex-1" colorClass={acc !== null && acc < 0.6 ? "bg-review" : "bg-fg"} label={`${u.name} accuracy`} />
                          <span className="w-10 text-right tabular-nums text-fg-muted">{formatPct(acc)}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {weak.length > 0 && subjectSeg && (
            <div className="mt-4 rounded-xl border border-line px-4 py-3">
              <p className="text-sm font-medium">Practise your weaker units</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {weak.slice(0, 4).map((u) => {
                  const slug = unitSlug.get(u.segment);
                  return (
                    <li key={u.segment}>
                      <Link
                        href={slug ? `${CUET_ROUTES.practice}?subject=${encodeURIComponent(subjectSeg)}&unit=${encodeURIComponent(slug)}` : `${CUET_ROUTES.dashboard}?subject=${encodeURIComponent(subjectSeg)}`}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-line-strong px-3 text-sm hover:border-fg"
                      >
                        {u.name} <span className="text-fg-muted">({formatPct(u.correct / u.attempted)})</span>
                        <Icon name="arrowRight" className="size-3.5" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Review */}
      <section aria-labelledby="review-h" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="review-h" className="text-xl font-semibold">
            Question review
          </h2>
          <div role="radiogroup" aria-label="Show questions" className="inline-flex max-w-full overflow-x-auto rounded-xl border border-line bg-surface-2 p-1 no-scrollbar">
            {(
              [
                ["all", `All ${rows.length}`],
                ["wrong", `Wrong ${a.wrong}`],
                ["correct", `Correct ${a.correct}`],
                ["unanswered", `Unanswered ${rows.filter((r) => r.status === "unanswered").length}`],
              ] as [Filter, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={filter === id}
                onClick={() => setFilter(id)}
                className={cn("h-9 whitespace-nowrap rounded-[9px] px-3 text-sm font-medium", filter === id ? "bg-surface text-fg ring-1 ring-line-strong" : "text-fg-muted hover:text-fg")}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="mt-6 text-fg-muted">No questions in this view.</p>
        ) : (
          <ol className="mt-6 space-y-3">
            {shown.map((r) => (
              <li key={r.question.id}>
                <details className="group rounded-xl border border-line open:bg-surface">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
                        r.status === "correct" && "bg-ok text-bg",
                        r.status === "wrong" && "bg-bad text-bg",
                        r.status === "unanswered" && "border border-line-strong text-fg-muted",
                      )}
                    >
                      {r.status === "correct" ? <Icon name="check" className="size-3.5" /> : r.status === "wrong" ? <Icon name="x" className="size-3.5" /> : r.n}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">Question {r.n}</span>
                      <span className="ml-2 text-sm text-fg-muted">
                        {r.status === "correct" ? "Correct" : r.status === "wrong" ? "Wrong" : "Unanswered"}
                        {r.attempt ? ` · ${formatMarks(r.attempt.score)}` : " · 0"}
                      </span>
                      <span className="block truncate text-xs text-fg-muted">{r.question.chapter.name}</span>
                    </span>
                    <Icon name="chevronDown" className="size-4 shrink-0 text-fg-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <div className="border-t border-line px-4 py-5 sm:px-6">
                    <p className="mb-4 text-xs text-fg-muted">
                      {[difficultyLabel(r.question.difficulty), originLabel(r.question)].filter(Boolean).join(" · ")}
                    </p>
                    <QuestionView
                      question={r.question}
                      draft={r.attempt ? fromResponse(r.attempt.response) : null}
                      disabled
                      correctIds={r.attempt ? correctIdsOf(r.attempt.correct_answer) : null}
                      correctValue={r.attempt && r.attempt.correct_answer.type === "NUMERICAL" ? r.attempt.correct_answer.display_value : null}
                      numberLabel={`Question ${r.n}`}
                    />
                    {r.attempt ? (
                      <div className="mt-8 border-t border-line pt-6">
                        <SolutionView question={r.question} solution={r.attempt.solution} answer={r.attempt.correct_answer} />
                      </div>
                    ) : (
                      <p className="mt-6 rounded-lg border border-line px-4 py-3 text-sm text-fg-muted">
                        You didn&rsquo;t answer this one, so it scored 0. Practise its unit to see a worked solution.
                      </p>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function Fact({ label, value, icon, tone }: { label: string; value: React.ReactNode; icon?: "check" | "x" | "dots"; tone?: string }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs text-fg-muted">
        {icon && <Icon name={icon} className={cn("size-3.5", tone)} />}
        {label}
      </dt>
      <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
