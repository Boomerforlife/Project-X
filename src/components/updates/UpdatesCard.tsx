"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { IconButton } from "@/components/ui/Button";
import type { AcceleratedHighlights } from "@/lib/accelerated-highlights";
import { cn } from "@/lib/cn";
import type { Track } from "@/lib/exams";
import { dismiss, isDismissed } from "@/lib/promo/dismissal";
import { homeUpdates, updatesKey, type HomeUpdate } from "@/lib/updates/home-updates";
import { PixelFire } from "./PixelFire";

/**
 * What is new, at the top of Home: one card a student, closed for good (in this browser) with its cross. Plus members get
 * it on fire; everyone else gets a quiet one. The items are in src/lib/updates/home-updates.ts.
 */
export function UpdatesCard({ track, highlights }: { track: Track; highlights: AcceleratedHighlights }) {
  const { tier } = useEntitlements();
  // Keyed by tier, so buying Plus while Home is open brings the Plus card.
  return tier ? <Card key={tier} tier={tier} items={homeUpdates(tier, track, highlights)} /> : null;
}

function Card({ tier, items }: { tier: "FREE" | "PLUS"; items: HomeUpdate[] }) {
  const [closed, setClosed] = useState(() => isDismissed(updatesKey(tier)));
  // The plan loads after Home has painted: the card opens into its space instead of pushing the page down in one jump.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(t);
  }, []);
  if (closed) return null;
  const close = () => {
    dismiss(updatesKey(tier));
    setOpen(false);
    setTimeout(() => setClosed(true), 320);
  };
  const plus = tier === "PLUS";
  return (
    <div inert={!open} className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
      <div className="min-h-0 overflow-hidden">
        <section aria-labelledby="updates-h" className={cn("relative mt-4 overflow-hidden rounded-2xl border sm:mt-6", plus ? "fire-card" : "border-line bg-surface")}>
          {plus && <PixelFire className="pointer-events-none absolute inset-x-0 bottom-0 w-full" />}
          <IconButton icon="x" label="Close updates" onClick={close} className="absolute right-2 top-2 z-10" />
          <div className={cn("relative p-5 sm:px-6", plus && "pb-24 sm:pb-24")}>
            <h2 id="updates-h" className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 pr-10 font-game font-normal leading-none tracking-normal", plus ? "text-4xl sm:text-5xl" : "text-3xl")}>
              {plus ? "Just landed" : "What’s new"} {plus && <PlusBadge />}
            </h2>
            <ul className={cn("mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2", items.length > 3 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
              {items.map((x) => (
                <li key={x.title} className={cn("border-l-4 border-tone pl-3.5", `tone-${x.tone}`)}>
                  <Link href={x.href} className="group block">
                    <span className="font-medium underline-offset-4 group-hover:underline">{x.title}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-fg-soft">{x.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {!plus && (
              <p className="mt-4 text-sm text-fg-muted">The mistake notebook is now part of Tabby Plus. Your wrong answers are still saved, and bookmarks and the review list stay free.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
