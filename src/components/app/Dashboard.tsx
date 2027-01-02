"use client";

import { AcceleratedPanel } from "@/components/accelerated/AcceleratedPanel";
import { UpdatesCard } from "@/components/updates/UpdatesCard";
import { AdSlot } from "@/components/ads/AdSlot";
import { useEntitlements } from "@/components/ads/AdsProvider";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { DemoBadge } from "@/components/app/ModeBadge";
import { NextActionCard, NotebookSection, PracticeSection, TodayPanel } from "@/components/app/home/HomeSections";
import { useQuickStart } from "@/components/app/home/useQuickStart";
import { useTodaysPlanTask } from "@/components/app/home/useTodaysPlanTask";
import { DashboardSkeleton } from "@/components/ui/Primitives";
import { isAnswered } from "@/lib/demo/scoring";
import { STREAK_MIN_QUESTIONS, recommendation, streaks, today, totals } from "@/lib/demo/progress";
import { attemptsList, inProgress } from "@/lib/demo/store";
import type { Attempt, DemoState, DemoUser } from "@/lib/demo/types";
import { EXAMS } from "@/lib/exams";
import type { AcceleratedHighlights } from "@/lib/accelerated-highlights";
import { chooseNextAction, planTaskLabel } from "@/lib/home/next-action";
import { mistakesDue, openMistakes } from "@/lib/home/mistakes-due";
import { routes } from "@/lib/routes";
import { LevelStrip } from "@/components/xp/LevelPanel";
import { DemoGate } from "./DemoGate";
import { FriendInviteProgress } from "@/components/referrals/HomeReferral";
import { ReferFriendsCard } from "@/components/referrals/ReferFriendsCard";

/**
 * Home (/dashboard/). Where am I, what next, how am I doing. Three parts, and nothing said twice:
 * today (next action, level, goal), Accelerated Learning (one card, which holds the diagnostic and the study
 * plan), then practice beside the notebook. The XP breakdown, goals, achievements, the heatmap and attempt history live
 * on /progress/. A new feature belongs in one of these parts, not in a new section.
 */
export function DashboardPage({ highlights }: { highlights: AcceleratedHighlights }) {
  return <DemoGate fallback={<DashboardSkeleton />}>{(s) => (s.user.cuet ? <ToCuetHome /> : <Home s={s} user={s.user} highlights={highlights} />)}</DemoGate>;
}

/** A CUET UG student's Home is the CUET dashboard (they switch back to JEE/NEET from the exam switcher). */
function ToCuetHome() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard/cuet/");
  }, [router]);
  return <DashboardSkeleton />;
}

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Burning the midnight oil" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function progressOf(a: Attempt) {
  return a.questionIds.filter((q) => (a.mode === "learning" ? a.responses[q]?.checked : isAnswered(a.responses[q]?.answer))).length;
}

function Home({ s, user, highlights }: { s: DemoState; user: DemoUser; highlights: AcceleratedHighlights }) {
  const exam = EXAMS[user.exam];
  const track = exam.track;
  const { starting, start } = useQuickStart(user.exam);
  const st = streaks(s);
  const td = today(s);
  const goal = user.dailyGoal;
  const left = Math.max(0, goal - td.answered);

  // Only this exam's: a JEE student is never sent into an unfinished NEET chapter. It waits until they switch back.
  const resume = inProgress(s).find((a) => a.exam === user.exam) ?? null;
  const serverAnswered = s.server?.chapters.some((c) => c.answered > 0) ?? false;
  const firstRun = totals(s).answered === 0 && attemptsList(s).length === 0 && !serverAnswered;

  // Today's study-plan task loads in the background; Home never waits for it.
  const planTask = useTodaysPlanTask(!firstRun && !resume, user.exam);
  const open = openMistakes(s.mistakes);
  const due = mistakesDue(s.mistakes, new Date());
  const rec = recommendation(s);
  // The mistake notebook is Plus: a Free student is never sent into it as the next step.
  const mistakesLocked = useEntitlements().tier === "FREE";
  const action = chooseNextAction({
    resume: resume ? { id: resume.id, mode: resume.mode, title: resume.title, done: progressOf(resume), total: resume.questionIds.length } : null,
    plan: planTask ? { label: planTaskLabel(planTask) } : null,
    mistakesDue: mistakesLocked ? 0 : due.length,
    weak: rec?.kind === "weak" ? { subject: rec.subject, chapter: rec.chapter, accuracy: rec.accuracy ?? 0, answered: rec.answered } : null,
    firstRun,
  });

  const summary =
    td.answered >= goal
      ? `Today's goal is done. Anything more is a bonus.`
      : st.todayDone
        ? `Your streak is safe for today. ${left} more question${left === 1 ? "" : "s"} to reach your goal.`
        : st.current > 0
          ? STREAK_MIN_QUESTIONS === 1
            ? `Answer a question today to keep your ${st.current}-day streak going.`
            : `${Math.max(0, STREAK_MIN_QUESTIONS - td.answered)} more question${STREAK_MIN_QUESTIONS - td.answered === 1 ? "" : "s"} keeps your ${st.current}-day streak going.`
          : "Ten focused questions is a good way to start the day.";
  const dateLabel = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <UpdatesCard track={track} highlights={highlights} newcomer={firstRun} />

      <section aria-labelledby="today-h" className="relative pb-10 pt-6 sm:pt-14">
        <div aria-hidden className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-80 [mask-image:radial-gradient(ellipse_at_20%_0%,black,transparent_70%)]" />
        <div className="relative grid gap-10 lg:grid-cols-[1.45fr_1fr] lg:gap-6">
          <div className="min-w-0 lg:self-end">
            <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{dateLabel}</span>
              <span aria-hidden className="max-sm:hidden">·</span>
              <span className="inline-flex items-center gap-2">
                Preparing for {exam.name}
                <Link href={routes.account} className="normal-case underline underline-offset-4 hover:text-fg max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1">
                  change
                </Link>
              </span>
              <DemoBadge />
            </p>
            <h1 id="today-h" className="mt-3 text-4xl font-semibold leading-[1.05] max-sm:mt-1 max-sm:text-3xl sm:text-5xl">
              {greeting()}, {user.name}.
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-fg-muted max-sm:mt-1 max-sm:text-base">{summary}</p>

            <NextActionCard action={action} track={track} starting={starting} onStart={start} />
            {!firstRun && <LevelStrip s={s} className="mt-4 max-sm:hidden" />}
          </div>
          <TodayPanel s={s} user={user} />
        </div>
      </section>

      {/* Only for a student who joined with a friend's invite (and only while referrals are on). */}
      <FriendInviteProgress />

      <AcceleratedPanel track={track} highlights={highlights} />

      <div className="grid gap-10 py-12 lg:grid-cols-[1.45fr_1fr] lg:gap-6">
        <PracticeSection s={s} user={user} track={track} />
        <NotebookSection s={s} open={open.length} due={due.length} />
      </div>

      {/* Dismissible, and renders nothing while referrals are off. The invite page stays in the account menu. */}
      {!firstRun && <ReferFriendsCard className="mb-10" />}
      {/* Free tier only, nothing renders for Plus. */}
      {!firstRun && <AdSlot placement="dashboard-bottom" />}
    </div>
  );
}
