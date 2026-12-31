"use client";

/** The browser's one sign-in controller (./controller.ts) and the hooks React reads it through. */
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { track } from "@/lib/analytics";
import { useDemo } from "@/lib/demo/store";
import { useAuthStatus } from "@/lib/session/store";
import { DATA_SOURCE } from "@/lib/site";
import { PROMO } from "./config";
import { createPromoController, type PromoController, type PromoSnapshot } from "./controller";
import { audienceOf, type Audience } from "./eligibility";
import { pagePromo } from "./page-claim";

const EMPTY: PromoSnapshot = { prompt: null, modal: null };
let instance: PromoController | null = null;

/** Null while server rendering: nothing here runs outside a browser. */
export function promo(): PromoController | null {
  if (typeof window === "undefined") return null;
  return (instance ??= createPromoController({
    storage: {
      getItem: (k) => window.sessionStorage.getItem(k),
      setItem: (k, v) => window.sessionStorage.setItem(k, v),
      removeItem: (k) => window.sessionStorage.removeItem(k),
    },
    config: PROMO,
    track: (event, dim) => track(event, dim ? { context: dim } : undefined),
    random: Math.random,
    now: Date.now,
  }));
}

const subscribe = (l: () => void) => promo()?.subscribe(l) ?? (() => {});

export function usePromo(): PromoSnapshot {
  return useSyncExternalStore(subscribe, () => promo()?.get() ?? EMPTY, () => EMPTY);
}

/** Visitor, free, Plus, or not known yet. Demo builds have no server session: their local student is the account. */
export function useAudience(): Audience {
  const { status } = useAuthStatus();
  const demo = useDemo();
  const { tier } = useEntitlements();
  const authStatus = DATA_SOURCE === "api" ? status : demo === null ? "loading" : demo.user ? "ready" : "signedOut";
  return audienceOf({ authStatus, tier });
}

/** True while the student is in the middle of something: moving art holds still. */
export function useBusy(): boolean {
  return useSyncExternalStore(
    (l) => promo()?.subscribe(l) ?? (() => {}),
    () => promo()?.busyNow() ?? false,
    () => false,
  );
}

/**
 * While `active`, the visitor is in the middle of something and no prompt may interrupt. The returned function ends it
 * at once, for the handler that finishes the question (waiting for the re-render would be a beat late).
 */
export function usePromoBusy(active: boolean): () => void {
  const release = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!active) return;
    release.current = promo()?.busy() ?? null;
    return () => release.current?.();
  }, [active]);
  return useCallback(() => release.current?.(), []);
}

/** A Learn-mode session is on screen: the side and bottom promotions may sit beside it. Never pass true for a test. */
export function useStudySession(learnMode: boolean): void {
  useEffect(() => (learnMode ? pagePromo.study() : undefined), [learnMode]);
}

/* ------------------------------------------------------------------ inline slot */

// A page can offer a place in its own flow for the prompt (under an answered question), so it covers nothing.
let slots = 0;
const slotListeners = new Set<() => void>();
const slotSubscribe = (l: () => void) => {
  slotListeners.add(l);
  return () => void slotListeners.delete(l);
};

export function useHasInlineSlot(): boolean {
  return useSyncExternalStore(slotSubscribe, () => slots > 0, () => false);
}

export function useRegisterInlineSlot() {
  useEffect(() => {
    slots += 1;
    slotListeners.forEach((l) => l());
    return () => {
      slots -= 1;
      slotListeners.forEach((l) => l());
    };
  }, []);
}
