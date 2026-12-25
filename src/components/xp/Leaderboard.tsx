"use client";

import { useEffect, useState } from "react";
import { LEADERBOARD_MAX_PAGE, LEADERBOARD_PAGE_SIZE, type Leaderboard, type LeaderboardPeriod, type LeaderboardRow } from "@projectx/contracts";
import { DemoGate } from "@/components/app/DemoGate";
import { DemoBadge } from "@/components/app/ModeBadge";
import { TabbyMascot } from "@/components/mascot/TabbyMascot";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { Card, Eyebrow, PageSkeleton, Segmented, Skeleton } from "@/components/ui/Primitives";
import * as api from "@/lib/api/student";
import { cn } from "@/lib/cn";
import { demoLeaderboard } from "@/lib/demo/leaderboard";
import type { DemoState } from "@/lib/demo/types";
import { EXAMS } from "@/lib/exams";
import { routes } from "@/lib/routes";
import { DATA_SOURCE } from "@/lib/site";
import { HowXpWorks, LevelMark, LevelPanel } from "./LevelPanel";
import { VisibilityChoice } from "./VisibilityChoice";

type S = DemoState & { user: NonNullable<DemoState["user"]> };
const API = DATA_SOURCE === "api";
const n = (x: number) => x.toLocaleString("en-IN");

export function LeaderboardPage() {
  return <DemoGate fallback={<PageSkeleton />}>{(s) => <Board s={s} />}</DemoGate>;
}

/** "Resets in 3 days": the week runs Monday to Sunday in India, whatever this device's clock zone is. */
function resetsIn(weekStart: string, now = new Date()): string {
  const hours = (new Date(`${weekStart}T00:00:00+05:30`).getTime() + 7 * 86_400_000 - now.getTime()) / 3_600_000;
  if (hours <= 1) return "Resets within the hour";
  if (hours < 24) return `Resets in ${Math.ceil(hours)} hours`;
  const days = Math.ceil(hours / 24);
  return `Resets in ${days} days`;
}

function Board({ s }: { s: S }) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("week");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const key = `${period}:${page}:${reload}`;
  const [remote, setRemote] = useState<{ key: string; data: Leaderboard | null }>({ key: "", data: null });
  useEffect(() => {
    if (!API) return;
    let live = true;
    api.leaderboard(period, page).then(
      (data) => live && setRemote({ key, data }),
      () => live && setRemote({ key, data: null }),
    );
    return () => {
      live = false;
    };
  }, [period, page, key]);

  const loading = API && remote.key !== key;
  // While the next page loads, the current one stays (dimmed) instead of collapsing the layout. A different period
  // starts from the skeleton: last week's numbers under "All time" would be wrong.
  const board = API ? remote.data : demoLeaderboard(s, period, page);
  const shown = board && board.period === period ? board : null;
  const failed = !loading && !shown;
  const home = s.user.cuet ? "/cuet/" : routes.practice(EXAMS[s.user.exam].track);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <Eyebrow className="flex items-center gap-2">
        Practice XP <DemoBadge />
      </Eyebrow>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold sm:text-4xl">Leaderboard</h1>
          <p className="mt-2 text-fg-muted">Ranked by the practice you put in, across every exam on Tabby. It is not a mark, a percentile or an exam rank.</p>
        </div>
        <Segmented
          label="Period"
          value={period}
          onChange={(p) => {
            setPeriod(p);
            setPage(1);
          }}
          options={[
            { id: "week", label: "This week" },
            { id: "all", label: "All time" },
          ]}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-label={period === "week" ? "This week's ranking" : "All-time ranking"} aria-busy={loading} className="min-w-0">
          {shown && <YourPosition b={shown} practise={home} />}
          <div className={cn("mt-4 transition-opacity", loading && shown && "opacity-50")}>
            {failed ? (
              <Card className="flex flex-col items-center p-10 text-center">
                <p className="font-medium">The leaderboard couldn&rsquo;t load</p>
                <p className="mt-1 text-sm text-fg-muted">Your XP is safe. Check your connection and try again.</p>
                <Button variant="secondary" className="mt-5" onClick={() => setReload((x) => x + 1)}>
                  Try again
                </Button>
              </Card>
            ) : !shown ? (
              <BoardSkeleton />
            ) : shown.rows.length === 0 ? (
              <Card className="flex flex-col items-center p-10 text-center">
                <TabbyMascot state="curious" className="h-14 text-fg-subtle" />
                <p className="mt-5 font-medium">{period === "week" ? "Nobody has earned XP this week yet" : "Nobody is on the board yet"}</p>
                <p className="mt-1 text-sm text-fg-muted">Ten questions is enough to be first.</p>
                <ButtonLink href={home} pixel className="mt-5">
                  Practise
                </ButtonLink>
              </Card>
            ) : (
              <>
                {page === 1 && shown.rows.length >= 3 && <Podium rows={shown.rows.slice(0, 3)} />}
                <Rows rows={page === 1 && shown.rows.length >= 3 ? shown.rows.slice(3) : shown.rows} />
                <Pager b={shown} busy={loading} onPage={setPage} />
              </>
            )}
          </div>
        </section>

        <aside className="space-y-4" aria-label="About the leaderboard">
          {s.user.leaderboardVisibility !== undefined && (
            <Card className="p-5">
              <VisibilityChoice user={s.user} onSaved={() => setReload((x) => x + 1)} />
            </Card>
          )}
          <Card className="p-5">
            <HowXpWorks />
          </Card>
        </aside>
      </div>

      <LevelPanel s={s} className="mt-6" />
    </div>
  );
}

function YourPosition({ b, practise }: { b: Leaderboard; practise: string }) {
  const { me } = b;
  const when = b.period === "week" ? "this week" : "so far";
  const line =
    me.visibility === "HIDDEN"
      ? "You are hidden, so you have no place on the board. Your XP still counts towards your level."
      : me.rank === null
        ? `No XP ${when}. Answer a new question to get on the board.`
        : me.xp_to_next !== null
          ? `${n(me.xp_to_next)} XP to pass the student above you.`
          : b.total_ranked === 1
            ? "You are the first one here."
            : "You are at the top.";
  return (
    <div className="surface flex flex-wrap items-center gap-x-5 gap-y-3 border-line-strong p-5">
      <p className="numeral min-w-16 text-4xl text-mathematics">
        <span className="sr-only">Your position: </span>
        {me.rank === null ? "–" : `#${n(me.rank)}`}
      </p>
      <div className="min-w-0 flex-1 basis-52">
        <p className="flex flex-wrap items-center gap-x-2 font-medium">
          You <LevelMark level={me.level} />
        </p>
        <p className="mt-0.5 text-sm text-fg-muted">{line}</p>
      </div>
      <div className="text-right max-sm:text-left">
        <p className="numeral text-xl">{n(me.xp)} XP</p>
        <p className="text-xs text-fg-muted">{b.period === "week" ? resetsIn(b.week_start) : "All time"}</p>
      </div>
      {me.rank === null && me.visibility !== "HIDDEN" && (
        <ButtonLink href={practise} pixel size="sm" className="max-sm:h-11 max-sm:w-full">
          Practise
        </ButtonLink>
      )}
    </div>
  );
}

/** First three places. Read 1, 2, 3 in the document; shown 2, 1, 3 from tablet width up. */
function Podium({ rows }: { rows: LeaderboardRow[] }) {
  return (
    <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
      {rows.map((r, i) => (
        <li key={i} className={cn("min-w-0", i === 0 ? "sm:order-2" : i === 1 ? "sm:order-1" : "sm:order-3")}>
          <div
            className={cn(
              "surface relative flex items-center gap-4 overflow-hidden p-4 sm:flex-col sm:gap-2 sm:p-5 sm:text-center",
              i === 0 && "border-mathematics/50 sm:pb-9 sm:pt-7",
              r.is_you && "bg-surface-2",
            )}
          >
            {i === 0 && <span aria-hidden className="dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_50%_0%,black,transparent_70%)]" />}
            <span className={cn("relative grid shrink-0 place-items-center", i === 0 ? "text-mathematics" : "text-fg-muted")}>
              {i === 0 ? <PixelIcon name="crown" className="size-7" /> : <PixelIcon name="star" className="size-6" />}
            </span>
            <div className="relative min-w-0 flex-1 sm:w-full">
              <p className="truncate font-medium">
                <span className="font-pixel text-xs tabular-nums text-fg-muted">#{r.rank}</span> {r.name}
                {r.is_you && <span className="text-fg-muted"> (you)</span>}
              </p>
              <LevelMark level={r.level} className="mt-1" />
            </div>
            <p className="numeral relative text-lg sm:text-xl">{n(r.xp)} XP</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Rows({ rows }: { rows: LeaderboardRow[] }) {
  if (rows.length === 0) return null;
  return (
    <ol className="surface mt-3 divide-y divide-line overflow-hidden">
      {rows.map((r, i) => (
        <li key={i} className={cn("grid min-h-14 grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 sm:px-5", r.is_you && "bg-surface-2 shadow-[inset_3px_0_0_var(--mathematics)]")}>
          <span className="font-pixel text-xs tabular-nums text-fg-muted">
            <span className="sr-only">Rank </span>
            {n(r.rank)}
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-2.5">
            <span className={cn("truncate text-sm", r.is_you && "font-semibold")}>
              {r.name}
              {r.is_you && " (you)"}
            </span>
            <LevelMark level={r.level} />
          </span>
          <span className="text-sm tabular-nums">{n(r.xp)} XP</span>
        </li>
      ))}
    </ol>
  );
}

function Pager({ b, busy, onPage }: { b: Leaderboard; busy: boolean; onPage: (p: number) => void }) {
  const from = (b.page - 1) * LEADERBOARD_PAGE_SIZE + 1;
  const to = from + b.rows.length - 1;
  const capped = b.page === LEADERBOARD_MAX_PAGE && b.total_ranked > to;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm tabular-nums text-fg-muted" aria-live="polite">
        {b.total_ranked === 1 ? "1 student so far" : `${n(from)} to ${n(to)} of ${n(b.total_ranked)} students`}
        {capped && ". The board lists the first 500."}
      </p>
      {(b.page > 1 || b.has_more) && (
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" className="max-sm:h-11" disabled={busy || b.page === 1} onClick={() => onPage(b.page - 1)}>
            Previous
          </Button>
          <Button variant="secondary" size="sm" className="max-sm:h-11" disabled={busy || !b.has_more} onClick={() => onPage(b.page + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div aria-label="Loading the leaderboard" role="status">
      <Skeleton className="h-24" />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 sm:h-36" />
        ))}
      </div>
      <Skeleton className="mt-3 h-80" />
    </div>
  );
}
