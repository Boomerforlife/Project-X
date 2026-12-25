"use client";

import Link from "next/link";
import { PixelBar } from "@/components/ui/Primitives";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { level, xpState } from "@/lib/demo/progress";
import { useDemo } from "@/lib/demo/store";
import { routes } from "@/lib/routes";

/** What a finished session earned, and where that leaves the level. Renders nothing while the amount is unknown. */
export function SessionXp({ xp, className = "mt-4" }: { xp: number | null | undefined; className?: string }) {
  const s = useDemo();
  if (xp == null || !s?.user) return null;
  const lv = level(xpState(s).total);
  return (
    <section aria-label="XP earned" className={className}>
      <div className="surface flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
        <p className="flex items-center gap-2.5">
          <PixelIcon name="star" className="size-5 text-mathematics" />
          <span className="numeral text-2xl">+{xp.toLocaleString("en-IN")} XP</span>
        </p>
        <div className="min-w-48 flex-1">
          <PixelBar value={lv.into / lv.span} segments={24} className="h-2" colorClass="bg-mathematics" label={`Progress to level ${lv.level + 1}`} />
          <p className="mt-1.5 text-sm tabular-nums text-fg-muted">
            Level {lv.level} · {lv.toNext.toLocaleString("en-IN")} XP to level {lv.level + 1}
            {xp === 0 && ". Questions you had answered before earn nothing."}
          </p>
        </div>
        <Link href={routes.leaderboard} className="inline-flex min-h-11 items-center gap-1 text-sm text-fg-muted hover:text-fg">
          Leaderboard <span aria-hidden>→</span>
        </Link>
      </div>
    </section>
  );
}
