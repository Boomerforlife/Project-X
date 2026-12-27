"use client";

import { useEffect, useRef, useState } from "react";
import { TabbyMascot } from "@/components/mascot/TabbyMascot";
import type { AcceleratedHighlights } from "@/lib/accelerated-highlights";
import { cn } from "@/lib/cn";

const TYPE_MS = 28;

/**
 * The card's picture: Tabby sitting on a retro game dialogue box, reading it. The box types one real fact (a recurring question
 * type and its count), once, when it scrolls into view. The whole text is laid out from the start, so nothing moves while
 * it types.
 */
export function TabbyDialogue({ highlights: h, className }: { highlights: AcceleratedHighlights; className?: string }) {
  const lines = h.repeated
    ? ["* A familiar question appears!", `* ${h.repeated.title}.`, `* Asked ${h.repeated.count} times since ${h.years[0]}.`]
    : ["* A past paper blocks the way!", "* You have seen its questions before."];
  const total = lines.reduce((n, l) => n + l.length, 0);
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        if (still) return setShown(total);
        const began = performance.now();
        timer = setInterval(() => {
          const n = Math.min(total, Math.floor((performance.now() - began) / TYPE_MS));
          setShown(n);
          if (n === total) clearInterval(timer);
        }, TYPE_MS);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearInterval(timer);
    };
  }, [total]);

  const starts = lines.map((_, i) => lines.slice(0, i).reduce((n, l) => n + l.length, 0));
  return (
    <div ref={box} className={cn("relative", className)}>
      <TabbyMascot state="reading" className="relative z-10 ml-6 block h-24 text-fg sm:h-28" />
      <div className="border-[3px] border-fg bg-bg px-4 py-3 font-game text-xl leading-6 text-fg">
        <p className="sr-only">{lines.map((l) => l.slice(2)).join(" ")}</p>
        <div aria-hidden>
          {lines.map((l, i) => {
            const n = Math.max(0, Math.min(l.length, shown - starts[i]!));
            return (
              <p key={i} className="pl-[2ch] -indent-[2ch]">
                {l.slice(0, n)}
                <span className="invisible">{l.slice(n)}</span>
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}
