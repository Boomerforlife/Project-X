"use client";

import Link from "next/link";
import { XP_RULES } from "@projectx/contracts";
import { Kitty } from "@/components/brand/Kitty";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { Card, PixelBar } from "@/components/ui/Primitives";
import { cn } from "@/lib/cn";
import { level, nextUnlock, xpState } from "@/lib/demo/progress";
import type { DemoState } from "@/lib/demo/types";
import { routes } from "@/lib/routes";
import { XP_LABEL, XP_LIMITS, XP_WAYS } from "@/lib/xp";

const n = (x: number) => x.toLocaleString("en-IN");

/** The level mark: header, menus and leaderboard rows. */
export function LevelMark({ level: lv, className }: { level: number; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 font-pixel text-[0.6rem] tabular-nums text-mathematics", className)}>
      <span className="sr-only">Level {lv}</span>
      <span aria-hidden>LV {lv}</span>
    </span>
  );
}

/** Level, what is left to the next one, and today's and this week's XP. */
export function LevelPanel({ s, className }: { s: DemoState; className?: string }) {
  const xp = xpState(s);
  const lv = level(xp.total);
  const next = nextUnlock(lv.level);
  return (
    <Card className={cn("flex flex-col gap-6 p-6 sm:flex-row sm:items-center", className)}>
      <Kitty pose="sit" cosmetic={s.user?.cosmetic ?? null} className="h-28 w-auto shrink-0 self-center text-fg max-sm:hidden" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="font-display text-4xl font-semibold tabular-nums">Level {lv.level}</h2>
          <span className="pixel-corners bg-surface-2 px-2 py-1 font-pixel text-[0.6rem] uppercase tracking-widest text-mathematics">{lv.tier}</span>
        </div>
        <PixelBar value={lv.into / lv.span} segments={24} className="mt-4" colorClass="bg-mathematics" label={`Progress to level ${lv.level + 1}`} />
        <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm tabular-nums text-fg-muted">
          <span>
            <span className="font-medium text-fg">{n(lv.toNext)} XP</span> to level {lv.level + 1}
          </span>
          <span>{n(xp.total)} XP in total</span>
        </p>
        {next && (
          <p className="mt-3 flex items-center gap-2 text-sm text-fg-muted">
            <PixelIcon name="lock" className="size-3.5 text-fg-subtle" /> {next.name} at level {next.level}
          </p>
        )}
        <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-sm">
          <div>
            <dt className="text-xs text-fg-muted">Today</dt>
            <dd className="numeral mt-1 text-lg">{n(xp.today)} XP</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">This week</dt>
            <dd className="numeral mt-1 text-lg">{n(xp.week)} XP</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Practice-day bonus</dt>
            <dd className="numeral mt-1 text-lg">{xp.goalDay.earned ? "Earned" : `${xp.goalDay.answers}/${xp.goalDay.needed}`}</dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}

/** Where this student's XP came from, and how more is earned. */
export function XpBreakdown({ s, className }: { s: DemoState; className?: string }) {
  const { breakdown, total } = xpState(s);
  return (
    <Card className={cn("grid gap-8 p-6 md:grid-cols-2", className)}>
      <div>
        <h2 className="font-medium">Where your XP came from</h2>
        {breakdown.length === 0 ? (
          <p className="mt-4 text-sm text-fg-muted">Nothing yet. Answer your first question to start earning.</p>
        ) : (
          <ul className="mt-4 space-y-3 text-sm">
            {breakdown.map((b) => (
              <li key={b.kind}>
                <p className="flex items-baseline justify-between gap-3">
                  <span>
                    {XP_LABEL[b.kind]}
                    {b.kind !== "OPENING" && <span className="text-fg-muted"> × {n(b.count)}</span>}
                  </span>
                  <span className="tabular-nums text-fg-muted">{n(b.xp)} XP</span>
                </p>
                <span aria-hidden className="mt-1.5 block h-1 bg-surface-3">
                  <span className="block h-full bg-mathematics" style={{ width: `${total ? Math.max(1, (b.xp / total) * 100) : 0}%` }} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <HowXpWorks />
    </Card>
  );
}

export function HowXpWorks({ className }: { className?: string }) {
  return (
    <div className={className}>
      <h2 className="font-medium">How to earn XP</h2>
      <ul className="mt-4 space-y-2.5 text-sm">
        {XP_WAYS.map((w) => (
          <li key={w.what} className="grid grid-cols-[2.75rem_1fr] gap-2">
            <span className="font-pixel text-xs leading-5 tabular-nums text-mathematics">+{w.xp}</span>
            <span className="text-fg-soft">{w.what}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-fg-muted">{XP_LIMITS}</p>
    </div>
  );
}

/** Home's one-line level strip. */
export function LevelStrip({ s, className }: { s: DemoState; className?: string }) {
  const xp = xpState(s);
  const lv = level(xp.total);
  const left = xp.goalDay.needed - xp.goalDay.answers;
  return (
    <section aria-label="Level and XP" className={cn("surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-5", className)}>
      <div className="flex shrink-0 items-center gap-3">
        <span className="pixel-corners grid size-12 place-items-center bg-mathematics font-pixel text-sm tabular-nums text-bg" aria-hidden>
          {lv.level}
        </span>
        <div>
          <p className="font-semibold">Level {lv.level}</p>
          <p className="text-sm text-fg-muted">{lv.tier}</p>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <PixelBar value={lv.into / lv.span} segments={24} colorClass="bg-mathematics" label={`Progress to level ${lv.level + 1}`} />
        <p className="mt-2 text-sm tabular-nums text-fg-muted">
          <span className="text-fg">{n(lv.toNext)} XP</span> to level {lv.level + 1}
          {" · "}
          {xp.goalDay.earned ? `${n(xp.today)} XP earned today` : `${left} more ${left === 1 ? "answer" : "answers"} for today's +${XP_RULES.goalDay} bonus`}
        </p>
      </div>
      <Link href={routes.leaderboard} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-medium hover:underline">
        <Icon name="trophy" className="size-4 text-mathematics" /> {n(xp.week)} XP this week <span aria-hidden>→</span>
      </Link>
    </section>
  );
}
