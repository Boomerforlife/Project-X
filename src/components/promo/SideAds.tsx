"use client";

/**
 * The promotions that follow the visitor: one down each side of a wide screen, or one stuck to the bottom of a narrow
 * one. A side one can be hidden, and comes back after a few minutes; the bottom one stays, except in a practice session,
 * where it can be hidden too, and it always makes way for the result of an answer. Never for Plus, never during a paper
 * or timed test, never on money, account or legal pages (lib/promo/eligibility.ts).
 */
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { useNoAds } from "@/components/ads/NoAds";
import { track } from "@/lib/analytics";
import { PAPERS_ENABLED } from "@/lib/demo/progress";
import { promo, useAudience, useBusy, usePromo } from "@/lib/promo/client";
import { sideEligible } from "@/lib/promo/eligibility";
import { campaignsFor, fill, pickCampaign, type Campaign, type Slot } from "@/lib/promo/house";
import { pagePromo } from "@/lib/promo/page-claim";
import HouseAdCard, { pricingFor } from "./HouseAdCard";
import { countView, rotation, usePriceLine } from "./promo-hooks";

type Side = Exclude<Slot, "inline">;
/** How long a hidden one stays away. */
const SNOOZE_MS = 5 * 60_000;
const SIDES: Side[] = ["left", "right", "dock"];
const HIDDEN = "tabby.promo.hidden";
/** Let the page settle before anything slides in. */
const ARRIVE_MS = 1500;

function hidden(): Partial<Record<Side, number>> {
  try {
    return JSON.parse(sessionStorage.getItem(HIDDEN) ?? "{}") as Partial<Record<Side, number>>;
  } catch {
    return {};
  }
}

/** Puts one away for its snooze, and says when that was. */
function snooze(slot: Side): { next: Partial<Record<Side, number>>; at: number } {
  const at = Date.now();
  const next = { ...hidden(), [slot]: at + SNOOZE_MS };
  try {
    sessionStorage.setItem(HIDDEN, JSON.stringify(next));
  } catch {
    /* it stays hidden on this page */
  }
  return { next, at };
}

export default function SideAds() {
  const path = usePathname() ?? "/";
  const audience = useAudience();
  const { tier, paymentsEnabled, entitlements } = useEntitlements();
  const noAds = useNoAds();
  const { prompt, modal } = usePromo();
  const busy = useBusy();
  const freePapers = entitlements?.limits.full_papers_per_month ?? null;
  const studying = useSyncExternalStore(pagePromo.subscribe, pagePromo.studying, () => false);
  const resultUnderDock = useSyncExternalStore(pagePromo.subscribe, pagePromo.resultUnderDock, () => false);
  /** While practising, the bottom one can be put away like the side ones. */
  const practising = /\/practice\/session\//.test(path) || studying;
  const eligible = !noAds && sideEligible({ audience, tier, path, studying });
  const visitor = audience === "anonymous";
  const price = usePriceLine(visitor);

  const [shown, setShown] = useState<{ path: string; cards: Partial<Record<Side, Campaign>> } | null>(null);
  const [until, setUntil] = useState<Partial<Record<Side, number>>>({});
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!eligible) return;
    const t = window.setTimeout(() => {
      const { turn, last } = rotation();
      const cards: Partial<Record<Side, Campaign>> = {};
      for (const [i, slot] of SIDES.entries()) {
        const list = campaignsFor({ path, slot, visitor, plus: paymentsEnabled, papers: PAPERS_ENABLED && freePapers !== null });
        // The dock stands in for the two rails on narrow screens, so it may show what a rail would.
        const taken = slot === "dock" ? new Set<Campaign["id"]>() : pagePromo.taken(slot);
        const picked = pickCampaign(list, turn + i, last, taken);
        if (!picked) continue;
        if (slot !== "dock") pagePromo.show(slot, picked.id);
        cards[slot] = fill(picked, freePapers ?? 0);
      }
      setShown({ path, cards });
      setUntil(hidden());
      setNow(Date.now());
    }, ARRIVE_MS);
    return () => {
      window.clearTimeout(t);
      SIDES.forEach((s) => pagePromo.drop(s));
    };
  }, [eligible, path, visitor, paymentsEnabled, freePapers]);

  // Bring a hidden one back when its time is up.
  useEffect(() => {
    const next = Math.min(...Object.values(until).filter((t) => t > now));
    if (!Number.isFinite(next)) return;
    const t = window.setTimeout(() => setNow(Date.now()), next - now);
    return () => window.clearTimeout(t);
  }, [until, now]);

  const cards = eligible && shown?.path === path ? shown.cards : {};
  // The bottom one can be hidden only while practising, and stays hidden only there.
  const open = (slot: Side) => (cards[slot] && ((slot === "dock" && !practising) || (until[slot] ?? 0) <= now) ? cards[slot] : null);
  // One ask at a time along the bottom: the sign-in prompt has it first.
  const dock = prompt || modal || resultUnderDock ? null : open("dock");

  // Count what is really in front of someone: the rails on wide screens, the dock on narrow ones.
  const ids = SIDES.map((s) => (s === "dock" && !dock ? "" : (open(s)?.id ?? ""))).join(",");
  useEffect(() => {
    if (ids === ",," || modal) return;
    const t = window.setTimeout(() => {
      const wide = window.matchMedia("(min-width: 85rem)").matches;
      ids.split(",").forEach((id, i) => {
        const slot = SIDES[i]!;
        if (id && (slot === "dock") !== wide && document.visibilityState === "visible") countView(id as Campaign["id"], slot, path);
      });
    }, 1000);
    return () => window.clearTimeout(t);
  }, [ids, path, modal]);

  useEffect(() => {
    if (!dock) return;
    document.documentElement.dataset.dock = "true";
    return () => {
      delete document.documentElement.dataset.dock;
    };
  }, [dock]);

  const hide = (slot: Side) => {
    const { next, at } = snooze(slot);
    setUntil(next);
    setNow(at);
  };

  const card = (slot: Side, campaign: Campaign) => (
    <HouseAdCard
      campaign={campaign}
      slot={slot}
      price={price}
      calm={/\/(questions|practice\/session)\//.test(path)}
      still={busy}
      href={campaign.kind === "plus" ? pricingFor(campaign, path) : undefined}
      onPress={() => {
        track("house_ad_clicked", { context: `${campaign.id}_${slot}` });
        if (campaign.kind === "signup") promo()?.openFrom(`ad_${slot}`);
      }}
      onClose={slot === "dock" && !practising ? undefined : () => hide(slot)}
    />
  );
  const left = open("left");
  const right = open("right");
  return (
    <div className={modal ? "invisible" : undefined}>
      {left && <div className="house-rail house-rail--left">{card("left", left)}</div>}
      {right && <div className="house-rail house-rail--right">{card("right", right)}</div>}
      {dock && (
        <div data-floating-card className="house-dock">
          {card("dock", dock)}
        </div>
      )}
    </div>
  );
}
