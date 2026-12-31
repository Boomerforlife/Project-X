"use client";
/** Shared by the card in the page and the side and bottom promotions: live numbers, turns, counting. */
import { useEffect, useState } from "react";
import { formatInr, plans } from "@/lib/api/billing";
import { track } from "@/lib/analytics";
import { promo } from "@/lib/promo/client";
import type { CampaignId } from "@/lib/promo/house";

/** The cheapest pass on sale, asked once a tab. Null when it cannot be read: then no price is shown. */
let cheapest: Promise<number | null> | null = null;
export function useLowestPrice(): string | null {
  const [price, setPrice] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    cheapest ??= plans().then(
      (p) => {
        const prices = (p?.plans ?? []).filter((x) => !x.launch_only).map((x) => x.price_paise);
        return prices.length ? Math.min(...prices) : null;
      },
      () => null,
    );
    void cheapest.then((p) => live && setPrice(p));
    return () => {
      live = false;
    };
  }, []);
  return price === null ? null : formatInr(price);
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
