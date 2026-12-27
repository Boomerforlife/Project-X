"use client";

import Link from "next/link";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { TabbyMascot } from "@/components/mascot/TabbyMascot";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { Bar, Ring } from "@/components/ui/Primitives";
import { cn } from "@/lib/cn";
import { catalog } from "@/lib/data/catalog";
import { dayKey, daysAgo, formatDuration } from "@/lib/demo/dates";
import { STREAK_MIN_QUESTIONS, chapterStats, streaks, subjectStats, today, weeklyTrend } from "@/lib/demo/progress";
import type { DemoState, DemoUser } from "@/lib/demo/types";
import type { Track } from "@/lib/exams";
import type { NextAction } from "@/lib/home/next-action";
import { routes } from "@/lib/routes";
import { SUBJECT_STYLE } from "@/lib/subjects";

/* ───────── 1 · Today ───────── */

/** The goal ring and the last seven days. The streak counts real practice only. */
export function TodayPanel({ s, user }: { s: DemoState; user: DemoUser }) {
  const st = streaks(s);
  const td = today(s);
  const pct = Math.min(1, td.answered / user.dailyGoal);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = daysAgo(6 - i);
    const a = s.activity[dayKey(d)];
    return { label: d.toLocaleDateString("en-IN", { weekday: "narrow" }), n: a?.answered ?? 0, today: i === 6 };
  });
  return (
    <aside aria-label="Today" className="relative self-end pt-16 lg:pt-20">
      {/* The kitty quietly sits on the panel and gives one small hop once today's streak or goal is reached. */}
      <TabbyMascot state={td.answered >= STREAK_MIN_QUESTIONS || pct >= 1 ? "success" : "idle"} cosmetic={user.cosmetic} className="absolute right-8 top-0 h-[4.6rem] w-auto text-fg lg:h-[5.6rem]" />
      <div className="surface relative p-6">
        <div className="flex items-center gap-6">
          <Ring value={pct} size={124} stroke={9} colorVar={pct >= 1 ? "var(--ok)" : "var(--fg)"} label={`${td.answered} of ${user.dailyGoal} questions today`}>
            <div className="text-center">
              <p className="numeral text-3xl">{td.answered}</p>
              <p className="text-xs text-fg-muted">of {user.dailyGoal}</p>
            </div>
          </Ring>
          <div>
            <p className="eyebrow">Daily goal</p>
            <p className="mt-1 text-lg font-semibold">{pct >= 1 ? "Done for today" : `${user.dailyGoal - td.answered} to go`}</p>
            <p className="mt-1 text-sm text-fg-muted">{formatDuration(td.seconds)} studied today</p>
          </div>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <div className="flex items-baseline justify-between">
            <p className="flex items-center gap-2 font-semibold">
              <PixelIcon name="flame" className={cn("size-5", st.current ? "text-review" : "text-fg-subtle")} />
              <span className="numeral text-xl">{st.current}</span> day streak
            </p>
            <p className="text-sm text-fg-muted">Best {st.longest}</p>
          </div>
          <ol className="mt-4 grid grid-cols-7 gap-2" aria-label="Last 7 days">
            {week.map((d, i) => {
              const hit = d.n >= STREAK_MIN_QUESTIONS;
              return (
                <li key={i} className="flex flex-col items-center gap-1.5">
                  <span
                    aria-label={`${d.n} questions${hit ? ", counted" : ""}`}
                    className={cn(
                      "grid aspect-square w-full max-w-9 place-items-center",
                      hit ? "pixel-corners bg-review text-bg" : d.today ? "rounded-md border border-dashed border-line-strong" : "rounded-md bg-surface-3",
                    )}
                  >
                    {hit && <PixelIcon name="check" className="size-3.5" />}
                  </span>
                  <span className={cn("text-xs", d.today ? "font-semibold text-fg" : "text-fg-muted")}>{d.label}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-xs text-fg-muted">{STREAK_MIN_QUESTIONS === 1 ? "A day counts once you answer a question." : `A day counts once you answer ${STREAK_MIN_QUESTIONS} questions.`}</p>
        </div>
      </div>
    </aside>
  );
}

/* ───────── 2 · Next action ───────── */

export function NextActionCard({ action, track, starting, onStart }: { action: NextAction; track: Track; starting: boolean; onStart: () => void }) {
  let icon: React.ReactNode = <Icon name="zap" className="size-5" />;
  let plain = false;
  let kicker = "";
  let title = "";
  let detail = "";
  let cta: React.ReactNode = null;

  switch (action.kind) {
    case "resume": {
      const cbt = action.mode === "cbt";
      plain = true;
      icon = (
        <Ring value={action.total ? action.done / action.total : 0} size={56} stroke={5} label={`${action.done} of ${action.total} done`}>
          <Icon name={cbt ? "monitor" : "play"} className="size-4" />
        </Ring>
      );
      kicker = "Continue where you left off";
      title = action.title;
      detail = `${cbt ? "Exam-style CBT" : action.mode === "test" ? "Timed test" : "Learning mode"} · ${action.done} of ${action.total} done`;
      cta = (
        <ButtonLink size="lg" pixel href={cbt ? routes.cbt(action.id) : routes.session(action.id)} className="flex-1 sm:flex-none">
          Continue <Icon name="arrowRight" className="size-4" />
        </ButtonLink>
      );
      break;
    }
    case "plan":
      icon = <Icon name="target" className="size-5" />;
      kicker = "Today in your study plan";
      title = action.label;
      detail = "Open your plan to start today's task.";
      cta = (
        <ButtonLink size="lg" pixel href={routes.studyPlan} className="flex-1 sm:flex-none">
          Open study plan <Icon name="arrowRight" className="size-4" />
        </ButtonLink>
      );
      break;
    case "mistakes":
      icon = <Icon name="rotate" className="size-5" />;
      kicker = "Due for a retry";
      title = `${action.count} mistake${action.count === 1 ? "" : "s"} to reattempt`;
      detail = "Questions you got wrong a while ago. Getting them right clears them from your notebook.";
      cta = (
        <ButtonLink size="lg" pixel href={routes.mistakes} className="flex-1 sm:flex-none">
          Reattempt <Icon name="arrowRight" className="size-4" />
        </ButtonLink>
      );
      break;
    case "weak": {
      const ch = catalog.chapter(action.subject as Parameters<typeof catalog.chapter>[0], action.chapter)?.name ?? action.chapter;
      const st = SUBJECT_STYLE[action.subject as keyof typeof SUBJECT_STYLE];
      plain = true;
      icon = (
        <span aria-hidden className={cn("grid size-14 place-items-center rounded-lg bg-surface-2 font-display text-xl", st?.text)}>
          {st?.glyph}
        </span>
      );
      kicker = "Your weakest chapter";
      title = ch;
      detail = `${Math.round(action.accuracy * 100)}% on your last ${action.answered} here`;
      cta = (
        <ButtonLink size="lg" pixel href={routes.chapterPractise(track, action.subject, action.chapter)} className="flex-1 sm:flex-none">
          Practise <Icon name="arrowRight" className="size-4" />
        </ButtonLink>
      );
      break;
    }
    case "start":
      kicker = action.firstRun ? "Your first step" : "Quick practice";
      title = action.firstRun ? "Start with 10 questions" : "10 mixed questions";
      detail = "Learning mode · instant feedback · ~15 min";
      cta = (
        <Button size="lg" pixel disabled={starting} onClick={onStart} className="flex-1 sm:flex-none">
          {starting ? "Starting…" : action.firstRun ? "Try 10 questions" : "Start practising"} <Icon name="arrowRight" className="size-4" />
        </Button>
      );
      break;
  }

  return (
    <div className="mt-8 max-sm:mt-5" data-tour="next-action">
      <div className="surface flex flex-wrap items-center gap-4 p-5 sm:flex-nowrap sm:gap-5 sm:p-6">
        <span className={cn("shrink-0", !plain && "grid size-14 place-items-center rounded-full bg-fg text-bg")}>{icon}</span>
        <div className="min-w-0 flex-1 basis-40">
          <p className="text-sm text-fg-muted">{kicker}</p>
          <p className="mt-0.5 truncate text-lg font-semibold">{title}</p>
          <p className="text-sm text-fg-muted">{detail}</p>
        </div>
        <div className="flex gap-2 max-sm:w-full">{cta}</div>
      </div>
    </div>
  );
}

/* ───────── 3 · Practice, beside 4 · Notebook ───────── */

const rowCls = "flex min-h-11 items-center gap-4 p-4 transition-colors hover:bg-surface-2 sm:px-5";
const sideLink = "inline-flex min-h-11 items-center gap-1 text-sm text-fg-muted hover:text-fg";

function Row({ href, lead, title, sub, locked = false }: { locked?: boolean; href: string; lead: React.ReactNode; title: React.ReactNode; sub: React.ReactNode; }) {
  return (
    <li>
      <Link href={href} className={cn(rowCls, locked && "plus-tint")}>
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-2 text-fg-muted">
          {lead}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title}</span>
          <span className="block text-sm text-fg-muted">{sub}</span>
        </span>
        {locked ? <PlusBadge /> : <Icon name="chevronRight" className="size-4 shrink-0 text-fg-subtle" />}
      </Link>
    </li>
  );
}

/** Every way to practise: the student's subjects with their accuracy, full papers, and (JEE) the problem library. */
export function PracticeSection({ s, user, track }: { s: DemoState; user: DemoUser; track: Track }) {
  const stats = subjectStats(s);
  const chapters = chapterStats(s);
  const locked = useEntitlements().tier === "FREE";
  return (
    <section aria-labelledby="practice-h" className="flex min-w-0 flex-col">
      <h2 id="practice-h" className="flex min-h-11 items-center text-2xl font-semibold">
        Practice
      </h2>
      <ul className="surface mt-3 flex flex-1 flex-col divide-y divide-line overflow-hidden *:grid *:flex-1">
        {stats.map((x) => {
          const sub = catalog.subject(x.subject);
          if (!sub) return null;
          const style = SUBJECT_STYLE[x.subject];
          const done = new Set(chapters.filter((c) => c.subject === x.subject && c.answered > 0).map((c) => c.chapter)).size;
          const total = catalog.chapters({ exam: user.exam, subject: x.subject }).length;
          return (
            <li key={x.subject}>
              <Link href={routes.subject(track, x.subject)} className={rowCls}>
                <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-md bg-surface-2 font-display", style.text)}>
                  {style.glyph}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-medium">{sub.name}</span>
                    <span className="text-sm tabular-nums text-fg-muted">
                      {x.accuracy === null ? (
                        total > 0 ? `${total} chapters` : "Not practised yet"
                      ) : (
                        <>
                          <span className="font-medium text-fg">{Math.round(x.accuracy * 100)}%</span> accuracy, {done}
                          {total > 0 ? ` of ${total}` : ""} chapters
                        </>
                      )}
                    </span>
                  </span>
                  {x.accuracy !== null && <Bar value={x.accuracy} className="mt-2" colorClass={style.bg} label={`${sub.name} accuracy`} />}
                </span>
                <Icon name="chevronRight" className="size-4 shrink-0 text-fg-subtle" />
              </Link>
            </li>
          );
        })}
        <Row href={routes.pyq(track)} lead={<Icon name="layers" className="size-4" />} title="Previous year papers" sub="Real papers, timed, on an exam-style screen" />
        {track === "jee" && <Row href={routes.allQuestions} lead={<Icon name="grid" className="size-4" />} title="Problem library" sub="Extra problems by chapter" locked={locked} />}
      </ul>
    </section>
  );
}

/** The three lists, then this week in one line of numbers. */
export function NotebookSection({ s, open, due }: { s: DemoState; open: number; due: number }) {
  // Free students keep the count, but the notebook itself is Plus; /mistakes/ shows what unlocks it.
  const locked = useEntitlements().tier === "FREE";
  const review = Object.keys(s.review).length;
  const bookmarks = Object.keys(s.bookmarks).length;
  const [prev, cur] = weeklyTrend(s, 2);
  const pct = (a: number | null) => (a === null ? "—" : `${Math.round(a * 100)}%`);
  return (
    <section aria-labelledby="nb-h" className="flex min-w-0 flex-col">
      <h2 id="nb-h" className="flex min-h-11 items-center text-2xl font-semibold">
        Notebook
      </h2>
      <ul className="surface mt-3 divide-y divide-line overflow-hidden">
        <Row
          href={routes.mistakes}
          lead={<Icon name="rotate" className="size-4" />}
          title="Mistakes"
          sub={open === 0 ? "Wrong answers collect here" : due > 0 && !locked ? `${open} to fix, ${due} due today` : `${open} to fix`}
          locked={locked}
        />
        <Row href={routes.review} lead={<Icon name="flag" className="size-4" />} title="Review list" sub={review === 0 ? "Questions you mark for later" : `${review} marked for later`} />
        <Row href={routes.bookmarks} lead={<Icon name="bookmark" className="size-4" />} title="Bookmarks" sub={bookmarks === 0 ? "Questions you save" : `${bookmarks} saved`} />
      </ul>
      <div className="surface mt-4 flex flex-1 flex-col justify-center px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-sans text-sm font-medium tracking-normal">This week</h3>
          <Link href={routes.progress} className={sideLink}>
            Full progress <Icon name="arrowRight" className="size-3.5" />
          </Link>
        </div>
        <dl className="mb-2 grid grid-cols-2 gap-4">
          {[
            { label: "answered", value: cur!.answered.toLocaleString("en-IN"), before: prev!.answered ? prev!.answered.toLocaleString("en-IN") : null },
            { label: "accuracy", value: pct(cur!.accuracy), before: prev!.accuracy === null ? null : pct(prev!.accuracy) },
          ].map((x) => (
            <div key={x.label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-fg-muted">
                {x.label}
                {x.before && `, ${x.before} last week`}
              </dt>
              <dd className="numeral text-2xl">{x.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
