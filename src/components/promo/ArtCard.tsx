"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { TabbyMascot, type MascotState } from "@/components/mascot/TabbyMascot";
import { IconButton } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import "./art-card.css";

export type ArtAccent = "plus" | "physics" | "chemistry" | "mathematics" | "biology";

/**
 * The one "artsy" promo card: pixel-cut frame in an accent colour, dot-grid and pixel sparks, the kitty sitting on the
 * top edge, and a close button top right. Only for calm pages (never practice, CBT, results or checkout).
 * `floating` marks a fixed corner card so the cat cameo stays out of its way.
 */
export function ArtCard({
  accent = "plus",
  eyebrow,
  title,
  onDismiss,
  dismissLabel = "Dismiss",
  mascot = "happy",
  floating = false,
  className,
  children,
}: {
  accent?: ArtAccent;
  eyebrow: string;
  title: string;
  onDismiss: () => void;
  dismissLabel?: string;
  mascot?: MascotState;
  floating?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-floating-card={floating ? "" : undefined}
      className={cn("art-card", className)}
      style={{ "--art": `var(--${accent})` } as CSSProperties}
    >
      <TabbyMascot state={mascot} className="art-card__cat" />
      <div className="art-card__frame pixel-corners">
        <div className="art-card__body pixel-corners">
          <span aria-hidden className="art-card__dots dot-grid" />
          <span aria-hidden className="art-card__sparks" />
          <IconButton icon="x" label={dismissLabel} onClick={onDismiss} className="art-card__close" />
          <div className="relative">
            <p className="eyebrow art-card__eyebrow">{eyebrow}</p>
            <h2 id={id} className="mt-2 pr-8 font-display text-xl font-semibold leading-snug sm:text-2xl">
              {title}
            </h2>
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
