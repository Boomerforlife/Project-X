"use client";

import { Suspense, useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuthView } from "@/components/layout/NavLinks";
import { TabbyMascot } from "@/components/mascot/TabbyMascot";
import { Button } from "@/components/ui/Button";
import { isReleaseDue } from "@/lib/release";
import { TOUR_EVENT, TOUR_STEPS, clearReplayRequest, hasReplayRequest, isDashboardPath, markSeen, placeCard, shouldAutoStart, tourStorage, type Box } from "@/lib/tour/steps";
import "@/components/promo/art-card.css";
import "./site-tour.css";

export { startSiteTour } from "@/lib/tour/steps";

const POLL_MS = 200;
const GIVE_UP_MS = 8000;
const HOLE_PAD = 6;

/** The first one on screen: the desktop nav and the phone tab bar carry the same value, and one of them is hidden. */
function findTarget(name: string): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return (
    all.find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    }) ?? null
  );
}

/** Inside the sticky header or the fixed tab bar: already on screen, and scrolling would not move it. */
function isPinned(el: HTMLElement): boolean {
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
    const { position } = getComputedStyle(n);
    if (position === "fixed" || position === "sticky") return true;
  }
  return false;
}

/** Scrolls so the target and the card both fit under the header, where the screen is tall enough. */
function scrollToTarget(el: HTMLElement, cardHeight: number) {
  if (isPinned(el)) return;
  const r = el.getBoundingClientRect();
  const top = Math.max(68, (window.innerHeight - (r.height + HOLE_PAD + 12 + cardHeight)) / 2);
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  window.scrollBy({ top: r.top - top, behavior: still ? "auto" : "smooth" });
}

/**
 * The quick site tour for signed-in students. Starts by itself once per browser on a dashboard; "Site tour" in the
 * account menu replays it. Mounted in the (app) layout only, so never in the practice player or the CBT.
 */
export function SiteTour() {
  // usePathname makes this dynamic, and layouts prerender with cache components.
  return (
    <Suspense fallback={null}>
      <Tour />
    </Suspense>
  );
}

function Tour() {
  const pathname = usePathname() ?? "/";
  const { s, view } = useAuthView();
  // "What's new" introduces the same things to a returning student, and offers this tour itself.
  const announcing = isReleaseDue(s?.user);
  const [run, setRun] = useState<{ path: string; index: number } | null>(null);
  const [requests, setRequests] = useState(0);
  const returnTo = useRef<Element | null>(null);

  // Leaving the page (or signing out) ends the tour.
  if (run && (run.path !== pathname || view !== "signedIn")) setRun(null);

  useEffect(() => {
    const onRequest = () => setRequests((n) => n + 1);
    window.addEventListener(TOUR_EVENT, onRequest);
    return () => window.removeEventListener(TOUR_EVENT, onRequest);
  }, []);

  useEffect(() => {
    if (view !== "signedIn") return;
    const replay = hasReplayRequest(tourStorage("session"));
    if (!replay && !(isDashboardPath(pathname) && !announcing && shouldAutoStart(tourStorage("local")))) return;
    // Home's next-step card (JEE/NEET and CUET alike) arrives with the student's data.
    const waitForCard = isDashboardPath(pathname);
    const began = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const attempt = () => {
      if (waitForCard && !findTarget("next-action") && Date.now() - began < GIVE_UP_MS) {
        timer = setTimeout(attempt, POLL_MS);
        return;
      }
      if (replay) clearReplayRequest(tourStorage("session"));
      // Seen as soon as it starts, so it never nags; if that cannot be saved, it does not start by itself.
      const saved = markSeen(tourStorage("local"));
      if (!replay && !saved) return;
      returnTo.current = document.activeElement;
      setRun({ path: pathname, index: 0 });
    };
    timer = setTimeout(attempt, replay ? 0 : 600);
    return () => clearTimeout(timer);
  }, [view, pathname, requests, announcing]);

  if (!run || run.path !== pathname || view !== "signedIn") return null;

  const close = () => {
    setRun(null);
    const back = returnTo.current;
    if (!back || back === document.body) return;
    const el = back.isConnected ? (back as HTMLElement) : findTarget("account");
    el?.focus({ preventScroll: true });
  };

  return <TourCard index={run.index} onIndex={(index) => setRun({ path: pathname, index })} onClose={close} />;
}

function TourCard({ index, onIndex, onClose }: { index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const step = TOUR_STEPS[index]!;
  const last = TOUR_STEPS.length - 1;
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [layout, setLayout] = useState<{ hole: Box | null; top: number; left: number } | null>(null);
  const titleId = useId();
  const bodyId = useId();

  // Find, scroll to and follow the target.
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const card = cardRef.current;
      if (!card) return;
      const r = step.target ? findTarget(step.target)?.getBoundingClientRect() : undefined;
      const hole = r ? { top: r.top - HOLE_PAD, left: r.left - HOLE_PAD, width: r.width + HOLE_PAD * 2, height: r.height + HOLE_PAD * 2 } : null;
      const view = { width: document.documentElement.clientWidth, height: window.innerHeight };
      setLayout({ hole, ...placeCard(hole, { width: card.offsetWidth, height: card.offsetHeight }, view) });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const target = step.target ? findTarget(step.target) : null;
    if (target) scrollToTarget(target, cardRef.current?.offsetHeight ?? 240);
    schedule();
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    const watch = new ResizeObserver(schedule);
    watch.observe(document.body);
    if (cardRef.current) watch.observe(cardRef.current);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      watch.disconnect();
    };
  }, [step]);

  // Focus moves into the card, and stays there when a button becomes disabled (Back on the first step).
  useEffect(() => {
    const active = document.activeElement;
    if (!cardRef.current?.contains(active) || (active as HTMLButtonElement).disabled) nextRef.current?.focus({ preventScroll: true });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") {
        if (index < last) onIndex(index + 1);
      } else if (e.key === "ArrowLeft") {
        if (index > 0) onIndex(index - 1);
      } else if (e.key === "Tab") {
        const items = Array.from(cardRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
        if (!items.length) return;
        const at = items.indexOf(document.activeElement as HTMLButtonElement);
        const to = at < 0 ? 0 : (at + (e.shiftKey ? -1 : 1) + items.length) % items.length;
        items[to]!.focus();
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [index, last, onIndex, onClose]);

  const hole = layout?.hole;
  return (
    // Clicks on the dimmed page do nothing, and must not pull focus out of the card.
    <div className="site-tour" data-dim={hole ? undefined : ""} onMouseDown={(e) => e.preventDefault()}>
      {hole && <div aria-hidden className="site-tour__hole" style={hole} />}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="site-tour__card"
        style={layout ? { top: layout.top, left: layout.left } : { opacity: 0 }}
      >
        <div className="art-card__frame pixel-corners">
          <div className="art-card__body pixel-corners">
            <span aria-hidden className="art-card__dots dot-grid" />
            <div className="relative">
              <div className="flex items-end justify-between gap-3">
                <p className="eyebrow site-tour__eyebrow">
                  Site tour · {index + 1} of {TOUR_STEPS.length}
                </p>
                <TabbyMascot state="happy" className="site-tour__cat text-fg" />
              </div>
              <div aria-live="polite">
                <h2 id={titleId} className="mt-2 font-display text-xl font-semibold leading-snug">
                  {step.title}
                </h2>
                <p id={bodyId} className="mt-2 text-sm leading-relaxed text-fg-soft">
                  {step.body}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <Button type="button" variant="ghost" size="sm" className="-ml-3 max-sm:min-h-11" onClick={onClose}>
                  Skip tour
                </Button>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" size="sm" className="max-sm:min-h-11" disabled={index === 0} onClick={() => onIndex(index - 1)}>
                    Back
                  </Button>
                  <Button ref={nextRef} type="button" size="sm" pixel className="min-w-16 max-sm:min-h-11" onClick={index === last ? onClose : () => onIndex(index + 1)}>
                    {index === last ? "Done" : "Next"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
