"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { TabbyMascot } from "./TabbyMascot";
import { isCameoRouteAllowed, pickCameoLine } from "./cameo-lines";
import "./cat-cameo.css";

const SESSION_KEY = "tp:cameo:session";
const LAST_AT_KEY = "tp:cameo:last-at";
const LAST_LINE_KEY = "tp:cameo:last-line";
const PROBABILITY = 0.25;
const COOLDOWN_MS = 6 * 60 * 60 * 1000;
const VISIBLE_MS = 7000;
const ENTER_MS = 350;
const EXIT_MS = 250;

type Phase = "in" | "shown" | "out";

function read(kind: "session" | "local", key: string): string | null {
  try {
    return (kind === "session" ? window.sessionStorage : window.localStorage).getItem(key);
  } catch {
    return null;
  }
}
function write(kind: "session" | "local", key: string, value: string) {
  try {
    (kind === "session" ? window.sessionStorage : window.localStorage).setItem(key, value);
  } catch {
    /* storage blocked: the in-memory guard below still holds for this page load */
  }
}

let rolledThisPageLoad = false;

function devForced(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return new URLSearchParams(window.location.search).get("cameo") === "1";
}

/** True when nothing on the page should be interrupted right now. */
function pageIsBusy(): boolean {
  if (document.hidden) return true;
  if (document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]')) return true;
  if (document.querySelector("[data-floating-card]")) return true;
  const el = document.activeElement as HTMLElement | null;
  if (el) {
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable) return true;
  }
  return false;
}

function reducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/**
 * An occasional cat cameo: at most once per session, rarely, on calm pages only. Mounted in the (app) and (site)
 * layouts, never in the exam, focus or auth layouts. Renders nothing on the server.
 */
/** Suspense boundary: usePathname makes this dynamic, and layouts prerender with cache components. */
export function CatCameo() {
  return (
    <Suspense fallback={null}>
      <Cameo />
    </Suspense>
  );
}

function Cameo() {
  const pathname = usePathname();
  const [line, setLine] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [paused, setPaused] = useState(false);
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const dismiss = useCallback(() => {
    setPhase((p) => (p === null || p === "out" ? p : "out"));
  }, []);

  // Dwell timer: starts when an eligible page is open, restarts when the route changes.
  useEffect(() => {
    if (line !== null || !isCameoRouteAllowed(pathname)) return;
    const forced = devForced();
    if (!forced) {
      if (rolledThisPageLoad || read("session", SESSION_KEY)) return;
      const last = Number(read("local", LAST_AT_KEY));
      if (Number.isFinite(last) && last > 0 && Date.now() - last < COOLDOWN_MS) return;
    }
    let timer: ReturnType<typeof setTimeout>;
    let tries = 0;
    const attempt = () => {
      if (!isCameoRouteAllowed(pathRef.current)) return;
      if (pageIsBusy()) {
        if (++tries <= 6) timer = setTimeout(attempt, 10_000);
        return;
      }
      if (!forced) {
        // One roll per session, win or lose.
        write("session", SESSION_KEY, "1");
        rolledThisPageLoad = true;
        if (Math.random() >= PROBABILITY) return;
        write("local", LAST_AT_KEY, String(Date.now()));
      }
      const next = pickCameoLine(read("local", LAST_LINE_KEY));
      write("local", LAST_LINE_KEY, next);
      setLine(next);
      setPhase("in");
    };
    timer = setTimeout(attempt, forced ? 1500 : 20_000 + Math.random() * 25_000);
    return () => clearTimeout(timer);
  }, [pathname, line]);

  // Entrance, then visible.
  useEffect(() => {
    if (phase !== "in") return;
    const t = setTimeout(() => setPhase("shown"), reducedMotion() ? 0 : ENTER_MS);
    return () => clearTimeout(t);
  }, [phase]);

  // Visible time; paused on hover/focus.
  useEffect(() => {
    if (phase !== "shown" || paused) return;
    const t = setTimeout(dismiss, VISIBLE_MS);
    return () => clearTimeout(t);
  }, [phase, paused, dismiss]);

  // Exit, then unmount.
  useEffect(() => {
    if (phase !== "out") return;
    const t = setTimeout(
      () => {
        setPhase(null);
        setLine(null);
        setPaused(false);
      },
      reducedMotion() ? 0 : EXIT_MS,
    );
    return () => clearTimeout(t);
  }, [phase]);

  // Escape dismisses; hiding the tab dismisses.
  useEffect(() => {
    if (!phase) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    const onVis = () => {
      if (document.hidden) dismiss();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [phase, dismiss]);

  // Navigating to a page where the cameo is not allowed hides it at once.
  if (!line || !phase || !isCameoRouteAllowed(pathname)) return null;
  return (
    <aside
      role="complementary"
      aria-label={`A note from the cat: ${line}`}
      className="cat-cameo"
      data-phase={phase}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="cat-cameo__bubble">
        <p aria-hidden>{line}</p>
        <button type="button" className="cat-cameo__close" aria-label="Dismiss" onClick={dismiss}>
          <span aria-hidden>×</span>
        </button>
        <span className="cat-cameo__tail" aria-hidden />
      </div>
      <TabbyMascot state="happy" className="cat-cameo__cat" />
    </aside>
  );
}
