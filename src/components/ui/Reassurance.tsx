"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { pickMessage, type PoolName } from "@/lib/reassurance";
import "./reassurance.css";

const FADE_MS = 300;

/**
 * One quiet reassurance line that rotates slowly. Purely decorative (aria-hidden): the real, truthful status text next to
 * it is what assistive tech announces. The first line is chosen after mount, so server and client markup match; until
 * then (and during `delayMs`) it renders an empty fixed-height line so nothing shifts. With reduced motion it shows one
 * line and does not rotate.
 */
export function Reassurance({ pool = "general", intervalMs = 4800, delayMs = 0, className }: { pool?: PoolName; intervalMs?: number; delayMs?: number; className?: string }) {
  const [text, setText] = useState("");
  const [show, setShow] = useState(false);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let iv: ReturnType<typeof setInterval> | undefined;
    const reduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timers.push(
      setTimeout(() => {
        setText(pickMessage(pool));
        setShow(true);
        if (reduced) return;
        iv = setInterval(() => {
          setShow(false);
          timers.push(
            setTimeout(() => {
              setText(pickMessage(pool));
              setShow(true);
            }, FADE_MS),
          );
        }, Math.max(intervalMs, 4500));
      }, delayMs),
    );
    return () => {
      timers.forEach(clearTimeout);
      if (iv) clearInterval(iv);
    };
  }, [pool, intervalMs, delayMs]);

  return (
    <p aria-hidden="true" data-show={show} className={cn("reassure text-fg-subtle", className)}>
      {text}
    </p>
  );
}
