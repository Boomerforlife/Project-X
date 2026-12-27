"use client";

import { AdSlot } from "@/components/ads/AdSlot";
import { PremiumUpgradePrompt } from "@/components/billing/PremiumUpgradePrompt";
import { BillingSection } from "@/components/billing/BillingSection";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Kitty } from "@/components/brand/Kitty";
import { Heatmap, TrendBars } from "@/components/charts/Charts";
import { ThemeChooser } from "@/components/theme/Theme";
import { Button, ButtonLink } from "@/components/ui/Button";
import { LevelPanel, XpBreakdown } from "@/components/xp/LevelPanel";
import { VisibilityChoice } from "@/components/xp/VisibilityChoice";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { Bar, Card, Dialog, Eyebrow, PageSkeleton, Segmented } from "@/components/ui/Primitives";
import { DemoBadge } from "@/components/app/ModeBadge";
import { cn } from "@/lib/cn";
import { catalog } from "@/lib/data/catalog";
import { formatDuration, relativeDay } from "@/lib/demo/dates";
import { COSMETICS, STREAK_MIN_QUESTIONS, achievements, chapterStats, challenges, level, streaks, subjectStats, thisWeek, totals, weeklyTrend, xpState } from "@/lib/demo/progress";
import { DATA_SOURCE } from "@/lib/site";
import { availableExams } from "@/lib/session/exams";
import { attemptsList, completeOnboarding, signOut, updateUser } from "@/lib/demo/store";
import { scoreAttempt } from "@/lib/demo/scoring";
import type { Attempt } from "@/lib/demo/types";
import { routes } from "@/lib/routes";
import type { ClassLevel, DemoState } from "@/lib/demo/types";
import { EXAMS, type Track } from "@/lib/exams";
import { SUBJECT_STYLE } from "@/lib/subjects";
import { EmptyState } from "@/components/layout/PageHeader";
import { DemoGate } from "./DemoGate";

type S = DemoState & { user: NonNullable<DemoState["user"]> };

/* ---------------- /progress/ ---------------- */

export function ProgressPage() {
  return (
    <DemoGate>
      {(s) => (
        <Suspense fallback={<PageSkeleton />}>
          <ProgressTabs s={s} />
        </Suspense>
      )}
    </DemoGate>
  );
}

const TABS = ["overview", "tests", "achievements"] as const;
type Tab = (typeof TABS)[number];

function ProgressTabs({ s }: { s: S }) {
  const q = useSearchParams().get("tab");
  const tab: Tab = (TABS as readonly string[]).includes(q ?? "") ? (q as Tab) : "overview";
  return <Progress s={s} tab={tab} />;
}

function TabNav({ tab }: { tab: Tab }) {
  const items: { id: Tab | "leaderboard"; label: string; href: string }[] = [
    { id: "overview", label: "Overview", href: routes.progress },
    { id: "tests", label: "Sessions", href: routes.progressTests },
    { id: "achievements", label: "Achievements", href: `${routes.progress}?tab=achievements` },
    { id: "leaderboard", label: "Leaderboard", href: routes.leaderboard },
  ];
  return (
    <nav aria-label="Progress sections" className="no-scrollbar mt-6 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((x) => (
        <Link
          key={x.id}
          href={x.href}
          aria-current={x.id === tab ? "page" : undefined}
          className={cn("inline-flex min-h-11 shrink-0 items-center border-b-2 px-4 text-sm font-medium transition-colors max-sm:px-3", x.id === tab ? "border-fg text-fg" : "border-transparent text-fg-muted hover:text-fg")}
        >
          {x.label}
        </Link>
      ))}
    </nav>
  );
}

function Progress({ s, tab }: { s: S; tab: Tab }) {
  const track = EXAMS[s.user.exam].track;
  const t = totals(s);
  const st = streaks(s);
  const w = thisWeek(s);
  const ach = achievements(s);
  const ch = challenges(s);
  const subjects = subjectStats(s);
  const empty = t.answered === 0 && xpState(s).total === 0 && subjects.every((x) => x.answered === 0);
  const weakest = chapterStats(s)
    // A chapter that is going well is not one to revisit.
    .filter((c) => c.answered >= 2 && c.correct / c.answered < 0.8)
    .sort((a, b) => a.correct / a.answered - b.correct / b.answered)
    .slice(0, 5);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <Eyebrow className="flex items-center gap-2">
        {EXAMS[s.user.exam].name} <DemoBadge />
      </Eyebrow>
      <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Progress</h1>
      <p className="mt-2 max-w-2xl text-fg-muted">Effort and accuracy over time. These numbers describe your practice — they are not a prediction of your exam rank.</p>

      <TabNav tab={tab} />

      {tab === "tests" && <SessionsTab s={s} />}
      {tab === "achievements" && <AchievementsTab s={s} ach={ach} ch={ch} />}
      {tab === "overview" && empty && (
        <div className="mt-8">
          <EmptyState
            title="Your progress starts with one session"
            body="Answer a few questions and this page fills in: your level, accuracy by subject, activity and the chapters to revisit."
            kitty={<Kitty pose="sit" className="h-24 w-auto text-fg" />}
          >
            <ButtonLink href={routes.practice(track)} pixel>
              Choose a chapter
            </ButtonLink>
          </EmptyState>
        </div>
      )}
      {tab === "overview" && !empty && (
        <>
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-[1.3fr_1fr]">
        <LevelPanel s={s} />
        <Card className="p-6">
          <h2 className="font-medium">Practice so far</h2>
          <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-6">
            {[
              ["Current streak", `${st.current} ${st.current === 1 ? "day" : "days"}`],
              ["Longest streak", `${st.longest} ${st.longest === 1 ? "day" : "days"}`],
              ["Questions this week", w.answered.toLocaleString("en-IN")],
              ["Time this week", formatDuration(w.seconds)],
              ["Last four months", `${t.answered.toLocaleString("en-IN")} questions`],
              ["Accuracy", t.accuracy === null ? "—" : `${Math.round(t.accuracy * 100)}%`],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-fg-muted">{k}</dt>
                <dd className="mt-1 font-display text-xl font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-xs text-fg-muted">{STREAK_MIN_QUESTIONS === 1 ? "A streak day needs at least one answered question." : `A streak day needs at least ${STREAK_MIN_QUESTIONS} answered questions.`}</p>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-6">
          <h2 className="font-medium">Activity</h2>
          <div className="mt-4">
            <Heatmap activity={s.activity} goal={s.user.dailyGoal} weeks={26} />
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="font-medium">Weekly accuracy</h2>
          <TrendBars data={weeklyTrend(s, 10)} className="mt-3" />
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-medium">By subject</h2>
          <ul className="mt-5 space-y-5">
            {subjects.map((x) => {
              const name = catalog.subject(x.subject)!.name;
              return (
                <li key={x.subject}>
                  <Link href={routes.subject(track, x.subject)} className="-m-2 block rounded-lg p-2 transition-colors hover:bg-surface-2">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className={cn("font-medium", SUBJECT_STYLE[x.subject].text)}>{name}</span>
                      <span className="tabular-nums text-fg-muted">{x.accuracy === null ? "Not practised yet" : `${Math.round(x.accuracy * 100)}% · ${x.answered} question${x.answered === 1 ? "" : "s"}`}</span>
                    </div>
                    {x.accuracy !== null && <Bar value={x.accuracy} className="mt-2" colorClass={SUBJECT_STYLE[x.subject].bg} label={`${name} accuracy`} />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card className="p-6">
          <h2 className="font-medium">Chapters to revisit</h2>
          {weakest.length === 0 ? (
            <p className="mt-4 text-sm text-fg-muted">Nothing stands out. Chapters where you get fewer than 8 in 10 right show up here.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {weakest.map((c) => (
                <li key={`${c.subject}/${c.chapter}`}>
                  <Link href={routes.chapterPractise(track, c.subject, c.chapter)} className="flex min-h-11 items-center justify-between gap-4 py-2.5 text-sm hover:text-fg">
                    <span>
                      <span className={cn("mr-2", SUBJECT_STYLE[c.subject].text)} aria-hidden>
                        {SUBJECT_STYLE[c.subject].glyph}
                      </span>
                      {catalog.chapter(c.subject, c.chapter)?.name ?? c.chapter}
                    </span>
                    <span className="flex items-center gap-2 tabular-nums text-fg-muted">
                      {c.correct}/{c.answered} correct <Icon name="chevronRight" className="size-3.5 text-fg-subtle" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <XpBreakdown s={s} className="mt-4" />
      <div className="mt-4 empty:hidden">
        <PremiumUpgradePrompt context="progress" />
      </div>
        </>
      )}
      <AdSlot placement="notebook-bottom" />
    </div>
  );
}

function Wardrobe({ s }: { s: S }) {
  const lv = level(xpState(s).total).level;
  return (
    <section aria-labelledby="wr-h" className="mt-12">
      <h2 id="wr-h" className="text-xl font-semibold">
        Kitty wardrobe
      </h2>
      <p className="mt-1 text-sm text-fg-muted">Cosmetic only. Unlocks as you level up.</p>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <li>
          <WardrobeItem label="Nothing" sub="Classic" active={s.user.cosmetic === null} onClick={() => updateUser({ cosmetic: null })}>
            <Kitty className="h-16 w-auto text-fg" />
          </WardrobeItem>
        </li>
        {COSMETICS.map((c) => {
          const unlocked = lv >= c.level;
          return (
            <li key={c.id}>
              <WardrobeItem label={c.name} sub={unlocked ? "Unlocked" : `Level ${c.level}`} active={s.user.cosmetic === c.id} disabled={!unlocked} onClick={() => updateUser({ cosmetic: c.id })}>
                <Kitty cosmetic={c.id} className={cn("h-16 w-auto", unlocked ? "text-fg" : "text-fg-subtle opacity-40")} />
              </WardrobeItem>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function WardrobeItem({ label, sub, active, disabled, onClick, children }: { label: string; sub: string; active: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn("flex w-full flex-col items-center rounded-xl border p-4 transition-colors disabled:cursor-not-allowed", active ? "border-fg bg-surface-2" : "border-line bg-surface hover:border-line-strong")}
    >
      {children}
      <span className="mt-3 text-sm font-medium">{label}</span>
      <span className="flex items-center gap-1 text-xs text-fg-muted">
        {disabled && <PixelIcon name="lock" className="size-3" />}
        {sub}
      </span>
    </button>
  );
}

/* ---------------- /account/ ---------------- */

export function AccountPage() {
  return <DemoGate>{(s) => <Account s={s} />}</DemoGate>;
}

function Account({ s }: { s: S }) {
  const router = useRouter();
  const [name, setName] = useState(s.user.name);
  const [reset, setReset] = useState(false);
  const u = s.user;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Eyebrow className="flex items-center gap-2">
        Account <DemoBadge />
      </Eyebrow>
      <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Profile & settings</h1>

      <div className="mt-8 space-y-4">
        <Card className="p-6">
          <h2 className="font-medium">Profile</h2>
          <form
            className="mt-4 flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void updateUser({ name: name.trim() || u.name });
            }}
          >
            <label className="flex-1 text-sm">
              <span className="text-fg-muted">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} className="mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-bg px-3 outline-none focus:border-fg" />
            </label>
            <Button type="submit" variant="secondary" disabled={name.trim() === u.name}>
              Save
            </Button>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="font-medium">Target exam</h2>
          <p className="mt-1 text-sm text-fg-muted">Changes your dashboard, practice and papers. Your history is kept.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {availableExams().map((e) => (
              <button
                key={e.id}
                type="button"
                aria-pressed={u.exam === e.id}
                onClick={() => void updateUser({ exam: e.id })}
                className={cn("rounded-lg border p-3 text-left transition-colors", u.exam === e.id ? "border-fg bg-surface-2" : "border-line hover:border-line-strong")}
              >
                <span className="block font-medium">{e.name}</span>
                <span className="block text-xs text-fg-muted">{e.subjects.map((x) => catalog.subject(x)!.name).join(", ")}</span>
              </button>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-8">
            <div>
              <p className="text-sm text-fg-muted">Class</p>
              <Segmented
                className="mt-2"
                label="Class"
                value={u.classLevel}
                onChange={(v: ClassLevel) => void updateUser({ classLevel: v })}
                options={[
                  { id: "11", label: "Class 11" },
                  { id: "12", label: "Class 12" },
                  { id: "dropper", label: "Repeater" },
                ]}
              />
            </div>
            <div>
              <p className="text-sm text-fg-muted">Daily goal (questions)</p>
              <Segmented
                className="mt-2"
                label="Daily goal"
                value={String(u.dailyGoal)}
                onChange={(v) => void updateUser({ dailyGoal: Number(v) })}
                options={["10", "20", "35", "50"].map((n) => ({ id: n, label: n }))}
              />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-medium">Appearance</h2>
          <p className="mt-1 text-sm text-fg-muted">Dark is the default. Your choice is remembered on this device.</p>
          <div className="mt-4">
            <ThemeChooser />
          </div>
        </Card>

        {u.leaderboardVisibility !== undefined && (
          <Card className="p-6">
            <VisibilityChoice user={u} />
            <Link href={routes.leaderboard} className="mt-2 inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-fg">
              Open the leaderboard
            </Link>
          </Card>
        )}

        {DATA_SOURCE === "api" ? (
          <Card className="p-6">
            <h2 className="font-medium">Session</h2>
            <p className="mt-1 text-sm text-fg-muted">Your practice and progress are saved to your account. Review list and mistake tags are kept on this device for now.</p>
            <div className="mt-4">
              <Button
                variant="ghost"
                onClick={() => {
                  signOut();
                  router.push("/");
                }}
              >
                <Icon name="logout" className="size-4" /> Sign out
              </Button>
            </div>
          </Card>
        ) : (
        <Card className="p-6">
          <h2 className="font-medium">Demo data</h2>
          <p className="mt-1 text-sm text-fg-muted">Everything in this demo is stored only in this browser. Reset to start the sample history again, or sign out to clear it.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setReset(true)}>
              <Icon name="rotate" className="size-4" /> Reset sample history
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                signOut();
                router.push("/");
              }}
            >
              <Icon name="logout" className="size-4" /> Sign out & clear
            </Button>
          </div>
        </Card>
        )}
        <BillingSection />
      </div>

      <Dialog open={reset} onClose={() => setReset(false)} title="Reset sample history?">
        <p className="text-sm text-fg-soft">This replaces your attempts, notebook and activity with a fresh two-month sample for {EXAMS[u.exam].name}.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setReset(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              void completeOnboarding({ exam: u.exam, classLevel: u.classLevel, dailyGoal: u.dailyGoal, name: u.name });
              setReset(false);
              router.push("/dashboard/");
            }}
          >
            Reset
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

/* ---------------- Achievements tab ---------------- */

function AchievementsTab({ s, ach, ch }: { s: S; ach: ReturnType<typeof achievements>; ch: ReturnType<typeof challenges> }) {
  const track = EXAMS[s.user.exam].track;
  const where: Record<string, string> = { volume: routes.practice(track), paper: routes.pyq(track), mistakes: routes.mistakes };
  return (
    <>
      <section aria-labelledby="ch-h" className="mt-12">
        <h2 id="ch-h" className="text-xl font-semibold">
          This week&rsquo;s goals
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ch.map((c) => {
            const done = c.have >= c.need;
            return (
              <li key={c.id}>
                <Card className={cn("h-full p-5", done && "border-ok/40")}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium leading-snug">{c.name}</p>
                    {done && <PixelIcon name="check" className="size-4 shrink-0 text-ok" />}
                  </div>
                  <Bar value={c.have / c.need} className="mt-4" colorClass={done ? "bg-ok" : "bg-fg"} label={c.name} />
                  <p className="mt-2 flex items-center justify-between text-xs tabular-nums text-fg-muted">
                    <span>
                      {Math.min(c.have, c.need)} / {c.need}
                    </span>
                    {!done && where[c.id] && (
                      <Link href={where[c.id]!} className="inline-flex min-h-11 items-center text-fg-soft underline underline-offset-4 hover:text-fg">
                        Go
                      </Link>
                    )}
                  </p>
                </Card>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="ach-h" className="mt-12">
        <div className="flex items-baseline justify-between">
          <h2 id="ach-h" className="text-xl font-semibold">
            Achievements
          </h2>
          <p className="text-sm tabular-nums text-fg-muted">
            {ach.filter((a) => a.done).length} of {ach.length}
          </p>
        </div>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {ach.map((a) => (
            <li key={a.id}>
              <Card className={cn("flex h-full flex-col items-center p-5 text-center", !a.done && "bg-transparent")}>
                <span className={cn("pixel-corners grid size-14 place-items-center", a.done ? "bg-surface-2 text-mathematics" : "bg-surface-2 text-fg-subtle")}>
                  <PixelIcon name={a.done ? a.icon : "lock"} className="size-7" />
                </span>
                <p className={cn("mt-3 font-medium", !a.done && "text-fg-muted")}>{a.name}</p>
                <p className="mt-1 text-xs text-fg-muted">{a.desc}</p>
                {!a.done && (
                  <p className="mt-auto pt-3 text-xs tabular-nums text-fg-subtle">
                    {a.progress[0]} / {a.progress[1]}
                  </p>
                )}
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <Wardrobe s={s} />
    </>
  );
}

/* ---------------- Sessions tab ---------------- */

const SESSION_FILTERS = [
  { id: "all", label: "All" },
  { id: "timed", label: "Papers and timed tests" },
  { id: "learning", label: "Learning" },
] as const;
type SessionFilter = (typeof SESSION_FILTERS)[number]["id"];

function SessionsTab({ s }: { s: S }) {
  const track = EXAMS[s.user.exam].track;
  const [filter, setFilter] = useState<SessionFilter>("all");
  const all = attemptsList(s);
  const timed = (a: Attempt) => a.kind === "paper" || a.mode === "test" || a.mode === "cbt";
  const rows = filter === "all" ? all : all.filter((a) => timed(a) === (filter === "timed"));
  return (
    <section aria-labelledby="tests-h" className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="tests-h" className="text-xl font-semibold">
          Recent sessions
        </h2>
        {all.length > 0 && <Segmented label="Show" value={filter} onChange={setFilter} options={[...SESSION_FILTERS]} />}
      </div>
      {rows.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center">
          <Kitty pose="sleep" className="h-16 w-auto text-fg-subtle" />
          <p className="mt-4 font-medium">{filter === "learning" ? "No learning sessions yet" : filter === "timed" ? "No papers or timed tests yet" : "No sessions yet"}</p>
          <p className="mt-1 text-sm text-fg-muted">{filter === "timed" ? "Attempt a previous-year paper and it will be listed here, with your score." : "Practise a chapter and it will be listed here."}</p>
          <ButtonLink href={filter === "timed" ? routes.pyq(track) : routes.practice(track)} variant="secondary" className="mt-5">
            {filter === "timed" ? "Browse PYQs" : "Choose a chapter"}
          </ButtonLink>
        </div>
      ) : (
        <ul className="surface mt-5 divide-y divide-line">
          {rows.map((a) => (
            <TestRow key={a.id} a={a} track={track} />
          ))}
        </ul>
      )}
    </section>
  );
}

function TestRow({ a, track }: { a: Attempt; track: Track }) {
  const submitted = a.status === "submitted";
  const r = submitted ? scoreAttempt(a) : null;
  const when = submitted && a.submittedAt ? a.submittedAt : a.updatedAt;
  const kind = a.mode === "cbt" ? "CBT" : a.mode === "test" ? "Timed test" : "Untimed";
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:px-6">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 text-fg-muted">
        <Icon name={a.mode === "cbt" ? "monitor" : "clock"} className="size-4" />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate font-medium">{a.title}</p>
        <p className="text-sm text-fg-muted">
          {a.kind === "paper" ? `Paper · ${kind}` : kind} · {submitted ? "Submitted" : "In progress"} · {relativeDay(when)}
        </p>
      </div>
      {r && (
        <p className="text-right">
          <span className="numeral block text-lg">
            {r.score}
            <span className="text-fg-subtle">/{r.max}</span>
          </span>
          <span className="block text-sm tabular-nums text-fg-muted">{r.accuracy === null ? "—" : `${Math.round(r.accuracy * 100)}% accurate`}</span>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3">
        {submitted ? (
          <Link href={routes.results(a.id)} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-fg">
            Results
          </Link>
        ) : (
          <Link href={a.mode === "cbt" ? routes.cbt(a.id) : routes.session(a.id)} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-fg">
            Resume
          </Link>
        )}
        {a.kind === "paper" && a.paperId && (
          <Link href={routes.pyqPaperFromSlug(track, a.paperId)} className="inline-flex min-h-11 items-center text-sm text-fg-muted underline underline-offset-4 hover:text-fg">
            Paper page
          </Link>
        )}
      </div>
    </li>
  );
}
