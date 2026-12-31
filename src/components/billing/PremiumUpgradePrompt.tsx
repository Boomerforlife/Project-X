"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { ButtonLink } from "@/components/ui/Button";
import { apiEnabled } from "@/lib/api/env";
import { pagePromo } from "@/lib/promo/page-claim";
import { track } from "@/lib/analytics";
import { PAPERS_ENABLED } from "@/lib/demo/progress";
import { useAuthStatus } from "@/lib/session/store";
import { PlusBadge } from "./PlusBadge";
import { pricingHref, useCurrentUrl } from "./pricingNext";

const KEY = "tabby.upgradePrompt.lastShown";
const WEEK_MS = 7 * 86_400_000;
/**
 * Never inside a study session, the CBT, results-in-progress or any checkout surface. These prefixes are matched
 * against the current path; the (focus) and (exam) route groups do not render this component at all.
 */
const BLOCKED = ["/practice/", "/cbt/", "/tests/", "/pricing/", "/billing/", "/pay/", "/onboarding/", "/login/", "/signup/"];

export type UpgradeContext = "dashboard" | "results" | "progress";

/** One benefit that fits the page it is on. Only what the API enforces; papers are named only when this build has them. */
const COPY: Record<UpgradeContext, string> = PAPERS_ENABLED
  ? {
      dashboard: "Not sure what to study next? Plus turns your diagnostic into a daily plan, and makes full papers unlimited. Practice stays free either way.",
      results: "Plus turns results like these into a day-by-day study plan, with unlimited full papers to check yourself.",
      progress: "Plus rates every chapter from your diagnostic and builds a day-by-day plan around the weak ones.",
    }
  : {
      dashboard: "Not sure what to study next? Plus turns your diagnostic into a daily plan of up to a month. Practice stays free either way.",
      results: "Plus turns results like these into a day-by-day study plan.",
      progress: "Plus rates every chapter from your diagnostic and builds a day-by-day plan around the weak ones.",
    };

function lastShown(): number {
  try {
    return Number(localStorage.getItem(KEY) ?? 0);
  } catch {
    return Date.now(); // storage blocked: treat as recently shown (never nag)
  }
}

/**
 * Contextual, quiet upgrade card. Shown at most once a week per browser, only to signed-in FREE users while payments
 * are enabled. Dismissing it counts as shown.
 */
export function PremiumUpgradePrompt({ context }: { context: UpgradeContext }) {
  const path = usePathname() ?? "";
  const { status } = useAuthStatus();
  const here = useCurrentUrl();
  const { tier, paymentsEnabled } = useEntitlements();
  const [show, setShow] = useState(false);
  // Plan status comes from the shared entitlements (no separate /billing/me call).
  const eligible = tier === "FREE" && paymentsEnabled;

  useEffect(() => {
    if (!apiEnabled() || status !== "ready" || !eligible) return;
    if (BLOCKED.some((p) => path.startsWith(p))) return;
    if (Date.now() - lastShown() < WEEK_MS) return;
    // Async on purpose: the effect only schedules the card, the render follows on the next tick.
    let live = true;
    void Promise.resolve().then(() => {
      if (!live) return;
      setShow(true);
      try {
        localStorage.setItem(KEY, String(Date.now()));
      } catch {
        /* convenience only */
      }
      track("upgrade_prompt_shown", { context });
    });
    return () => {
      live = false;
    };
  }, [status, eligible, path, context]);

  // One promotion a page: while this card is up, no house card joins it.
  const up = show && eligible;
  useEffect(() => (up ? pagePromo.hold() : undefined), [up]);

  if (!show || !eligible) return null;
  return (
    <aside aria-label="Tabby Plus" className="plus-tint flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2.5 text-sm text-fg-soft">
        <PlusBadge className="mt-0.5" />
        <span>{COPY[context]}</span>
      </p>
      <div className="flex shrink-0 gap-2">
        <ButtonLink href={pricingHref(here)} size="sm" variant="plus" onClick={() => track("upgrade_prompt_clicked", { context })}>
          See what Plus adds
        </ButtonLink>
        <button type="button" className="h-9 px-3 text-sm text-fg-muted hover:text-fg" onClick={() => setShow(false)}>
          Not now
        </button>
      </div>
    </aside>
  );
}
