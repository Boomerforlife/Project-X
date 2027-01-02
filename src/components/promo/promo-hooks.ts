"use client";
/** Shared by the card in the page and the side and bottom promotions: live numbers, turns, counting. */
import { useEffect, useState } from "react";
import type { BillingPlan } from "@projectx/contracts";
import { plans } from "@/lib/api/billing";
import { track } from "@/lib/analytics";
import { promo } from "@/lib/promo/client";
import type { CampaignId } from "@/lib/promo/house";
import { priceLine } from "@/lib/promo/price";

/** The price list, asked once a tab. Null when it cannot be read: then no price is shown. */
let list: Promise<BillingPlan[] | null> | null = null;

/** "From ₹59. No auto-renewal.", or for someone without an account the launch price, which only new accounts get. */
export function usePriceLine(visitor: boolean): string | null {
  const [all, setAll] = useState<BillingPlan[] | null>(null);
  useEffect(() => {
    let live = true;
    list ??= plans().then(
      (p) => p?.plans ?? null,
      () => null,
    );
    void list.then((p) => live && setAll(p));
    return () => {
      live = false;
    };
  }, []);
  return all && priceLine(all, visitor);
}

const ROTATION = "tabby.promo.house";
export type Rotation = { turn: number; last: CampaignId | null };

export function rotation(): Rotation {
  try {
    return { turn: 0, last: null, ...(JSON.parse(sessionStorage.getItem(ROTATION) ?? "{}") as Partial<Rotation>) };
  } catch {
    return { turn: 0, last: null };
  }
}

const counted = new Set<string>();
/** One view: counted once per page load for a campaign in a place, and the rotation moves on. */
export function countView(campaign: CampaignId, where: string, page: string) {
  const key = `${campaign}:${where}:${page}`;
  if (counted.has(key)) return;
  counted.add(key);
  track("house_ad_impression", { context: `${campaign}_${where}` });
  promo()?.houseSeen();
  try {
    sessionStorage.setItem(ROTATION, JSON.stringify({ turn: rotation().turn + 1, last: campaign }));
  } catch {
    /* rotation is a convenience */
  }
}
