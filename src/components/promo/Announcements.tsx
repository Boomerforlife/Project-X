"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ButtonLink, IconButton } from "@/components/ui/Button";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { listPapers } from "@/lib/api/public";
import { dismiss, isDismissed } from "@/lib/promo/dismissal";
import { routes } from "@/lib/routes";

/** One key per announcement, so a later one can appear without bringing these back. */
const FREE_KEY = "tabby.announce.predicted-free.dismissedAt";
const PLUS_KEY = "tabby.announce.accelerated-plus.dismissedAt";

/**
 * Home: the two December 2026 announcements, for JEE Main students. Each closes for good in this browser. They appear only
 * once the papers are really published, and while either is open the invite card (`fallback`) waits, so Home never stacks
 * more than one row of cards.
 */
export function Announcements({ enabled, fallback }: { enabled: boolean; fallback: ReactNode }) {
  const [freeHref, setFreeHref] = useState<string | null>(null);
  const [plus, setPlus] = useState(false);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const showFree = enabled && !isDismissed(FREE_KEY);
    const showPlus = enabled && !isDismissed(PLUS_KEY);
    let live = true;
    void (showFree || showPlus ? listPapers("jee-main", "PREDICTED").then((r) => r.data.filter((p) => p.kind === "PREDICTED")) : Promise.resolve([]))
      .catch(() => [])
      .then((papers) => {
        if (!live) return;
        const free = papers.find((p) => p.access_tier !== "PREMIUM");
        setFreeHref(showFree && free ? routes.predictedPaper(free.slug) : null);
        setPlus(showPlus && papers.length > 0);
        setSettled(true);
      });
    return () => {
      live = false;
    };
  }, [enabled]);
  if (!settled) return null;
  if (!freeHref && !plus) return fallback;
  return (
    <div className="mb-10 grid gap-4 lg:grid-cols-2">
      {freeHref && (
        <section aria-labelledby="ann-free" className="surface-flat relative flex flex-col p-5 pr-14">
          <Close label="Dismiss: free paper" onClick={() => (dismiss(FREE_KEY), setFreeHref(null))} />
          <p className="eyebrow">What&rsquo;s new</p>
          <h2 id="ann-free" className="mt-2 text-lg font-semibold">
            More papers. More practice.
          </h2>
          <p className="mt-1 text-sm text-fg-muted">We&rsquo;ve added another free JEE practice paper. Start practising today.</p>
          <div className="mt-auto pt-4">
            <ButtonLink href={freeHref} variant="secondary" size="sm">
              Open the free paper
            </ButtonLink>
          </div>
        </section>
      )}
      {plus && (
        <section aria-labelledby="ann-plus" className="relative flex flex-col overflow-hidden rounded-xl border border-plus/50 bg-plus/8 p-5 pr-14">
          <span aria-hidden className="dot-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(225deg,black,transparent_60%)]" />
          <PixelIcon name="flame" className="pointer-events-none absolute -bottom-3 right-4 size-20 text-plus/25" />
          <Close label="Dismiss: Plus update" onClick={() => (dismiss(PLUS_KEY), setPlus(false))} />
          <p className="eyebrow relative text-plus">Plus update</p>
          <h2 id="ann-plus" className="relative mt-2 text-lg font-semibold">
            Accelerated Learning is here.
          </h2>
          <p className="relative mt-1 max-w-md text-sm text-fg-soft">
            Predicted papers, expanded question-pattern notebooks and personalised preparation tools. Your next level of preparation starts here.
          </p>
          <div className="relative mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4">
            <ButtonLink href={routes.accelerated} variant="plus" size="sm">
              Take a look
            </ButtonLink>
            <span className="font-pixel text-[10px] uppercase tracking-wider text-plus">Exclusive to Tabby Plus</span>
          </div>
        </section>
      )}
    </div>
  );
}

function Close({ label, onClick }: { label: string; onClick: () => void }) {
  return <IconButton icon="x" label={label} onClick={onClick} className="absolute right-2 top-2 z-10" />;
}
