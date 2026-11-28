"use client";

import { cn } from "@/lib/cn";
import "./feedback.css";

const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

/** SVG check whose stroke draws in. Fully drawn when reduced motion is on. */
export function AnimatedCheck({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={cn("fb-check", className)}>
      <path d="m5 12 5 5L20 7" />
    </svg>
  );
}

/** Eight small dots radiating from the centre of the nearest positioned parent. Decorative; hidden under reduced motion. */
export function ParticleBurst() {
  return (
    <span aria-hidden className="fb-burst">
      {ANGLES.map((a) => (
        <i key={a} style={{ ["--a" as string]: `${a}deg` }} />
      ))}
    </span>
  );
}
