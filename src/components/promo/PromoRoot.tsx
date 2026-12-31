"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "@/components/ui/Toast";
import { recordStandaloneAttempt, toggleBookmark, useDemo } from "@/lib/demo/store";
import { promo, useAudience, useHasInlineSlot, usePromo } from "@/lib/promo/client";
import { PROMO } from "@/lib/promo/config";
// The floating wrapper is positioned by this: it must be there before the lazily loaded prompt is.
import "./signin.css";

// Loaded only when first needed: no visitor pays for them on arrival.
const SigninDialog = dynamic(() => import("./SigninDialog"), { ssr: false });
const SigninPrompt = dynamic(() => import("./SigninPrompt").then((m) => m.SigninPrompt), { ssr: false });
const SideAds = dynamic(() => import("./SideAds"), { ssr: false });

const TICK_MS = 1000;

/** True while something else has the visitor's attention: a field being typed in, an open dialog, the phone menu. */
function occupied(): boolean {
  const el = document.activeElement;
  if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return true;
  if ((el as HTMLElement | null)?.isContentEditable) return true;
  return Boolean(document.querySelector('dialog[open], [role="dialog"][aria-modal="true"], button[aria-label="Close menu"]'));
}

/**
 * Mounted once, above every page: counts active time, shows the floating prompt and the sign-in window, and finishes
 * what a visitor was doing when they signed in.
 */
export function PromoRoot() {
  const path = usePathname() ?? "/";
  const audience = useAudience();
  const { prompt, modal } = usePromo();
  const inline = useHasInlineSlot();
  const pathRef = useRef(path);

  useEffect(() => {
    promo()?.setAudience(audience);
  }, [audience]);

  useEffect(() => {
    pathRef.current = path;
    promo()?.visit(path);
  }, [path, audience]);

  // Active foreground time only: the tab is visible and someone has touched it recently.
  useEffect(() => {
    if (audience !== "anonymous") return;
    let lastInput = Date.now();
    let lastTick = Date.now();
    let release: (() => void) | null = null;
    const input = () => {
      lastInput = Date.now();
    };
    const events = ["pointerdown", "pointermove", "keydown", "scroll", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, input, { passive: true, capture: true }));
    const timer = window.setInterval(() => {
      const now = Date.now();
      const ms = Math.min(now - lastTick, TICK_MS * 1.5); // a sleeping laptop does not count
      lastTick = now;
      if (document.visibilityState !== "visible" || now - lastInput > PROMO.idleAfterMs) return;
      const busy = occupied();
      if (busy && !release) release = promo()?.busy() ?? null;
      else if (!busy && release) {
        release();
        release = null;
      }
      promo()?.tick(ms, pathRef.current);
    }, TICK_MS);
    return () => {
      window.clearInterval(timer);
      release?.();
      events.forEach((e) => window.removeEventListener(e, input, { capture: true }));
    };
  }, [audience]);

  return (
    <>
      <ResumeAfterSignIn />
      <SideAds />
      {prompt && !inline && (
        <div data-floating-card className="signin-float">
          <SigninPrompt kind={prompt.kind} />
        </div>
      )}
      {modal && <SigninDialog modal={modal} />}
    </>
  );
}

/** Saves what the visitor was saving: the bookmark they pressed, the question they had just answered. */
function ResumeAfterSignIn() {
  const s = useDemo();
  const signedIn = Boolean(s?.user);
  const bookmarks = useRef(s?.bookmarks);
  useEffect(() => {
    bookmarks.current = s?.bookmarks;
  }, [s?.bookmarks]);

  useEffect(() => {
    if (!signedIn) return;
    const pending = promo()?.takePending() ?? [];
    for (const p of pending) {
      if (p.kind !== "bookmark" || bookmarks.current?.[p.questionId]) continue;
      void toggleBookmark(p.questionId).then(() => toast("Bookmarked. It's in your Notebook.", { icon: "bookmark" }));
    }
    // One after another: each is scored and counted by the server.
    void (async () => {
      let saved = 0;
      for (const p of pending) {
        if (p.kind !== "answer") continue;
        if (await recordStandaloneAttempt({ questionId: p.questionId, response: p.response, timeSpentSec: p.timeSpentSec })) saved++;
      }
      if (saved) toast(saved === 1 ? "Your answer is saved to your progress." : `${saved} answers saved to your progress.`, { icon: "check" });
    })();
  }, [signedIn]);
  return null;
}
