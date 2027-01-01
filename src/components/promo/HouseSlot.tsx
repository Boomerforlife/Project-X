"use client";

/**
 * A house promotion inside the page, standing in the inventory of an existing ad placement (components/ads/AdSlot.tsx
 * renders this when there is no AdSense unit to show). Renders nothing unless the viewer is a visitor or a free student,
 * the plan is known and the page allows it. Drawn only when scrolled near, so it moves nothing that is on screen.
 */
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { useNoAds } from "@/components/ads/NoAds";
import { track } from "@/lib/analytics";
import type { PlacementId } from "@/lib/ads/policy";
import { PAPERS_ENABLED } from "@/lib/demo/progress";
import { promo, useAudience, usePromo } from "@/lib/promo/client";
import { houseEligible } from "@/lib/promo/eligibility";
import { campaignsFor, fill, pickCampaign, type Campaign } from "@/lib/promo/house";
import { pagePromo } from "@/lib/promo/page-claim";
import { pricingFor } from "./HouseAdCard";
import { countView, rotation, usePriceLine } from "./promo-hooks";

const HouseAdCard = dynamic(() => import("./HouseAdCard"), { ssr: false });

/** Screens where a student is answering: no kitty, no red. */
const CALM: ReadonlySet<PlacementId> = new Set(["solution-end", "question-bottom"]);

/** The worked solution on a public question page is collapsed: a promotion waits until it has been opened. */
function useSolutionRead(needed: boolean): boolean {
  const [read, setRead] = useState(false);
  useEffect(() => {
    if (!needed) return;
    const check = () => {
      if (document.querySelector("details#solution[open]")) setRead(true);
    };
    // `toggle` does not bubble: listen on the way down.
    document.addEventListener("toggle", check, true);
    const t = window.setTimeout(check, 0);
    return () => {
      document.removeEventListener("toggle", check, true);
      window.clearTimeout(t);
    };
  }, [needed]);
  return !needed || read;
}

export default function HouseSlot({ placement, className }: { placement: PlacementId; className?: string }) {
  const path = usePathname() ?? "/";
  const audience = useAudience();
  const { tier, paymentsEnabled, entitlements } = useEntitlements();
  const noAds = useNoAds();
  const solutionRead = useSolutionRead(placement === "solution-end");
  const eligible = !noAds && solutionRead && houseEligible({ audience, tier, paymentsEnabled, placement, path });
  const held = useSyncExternalStore(pagePromo.subscribe, pagePromo.held, () => false);
  const quiet = Boolean(usePromo().modal);
  const freePapers = entitlements?.limits.full_papers_per_month ?? null;
  const visitor = audience === "anonymous";
  const price = usePriceLine(visitor);

  const id = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [campaign, setCampaign] = useState<Campaign | null>(null);

  useEffect(() => {
    const el = anchor.current;
    if (!eligible || near || !el) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "300px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [eligible, near]);

  useEffect(() => {
    if (!eligible || !near || held || !pagePromo.claimInline(id)) return;
    const { turn, last } = rotation();
    const list = campaignsFor({ path, slot: "inline", placement, visitor, plus: paymentsEnabled, papers: PAPERS_ENABLED && freePapers !== null });
    const picked = pickCampaign(list, turn, last, pagePromo.taken(id));
    if (picked) pagePromo.show(id, picked.id);
    let live = true;
    void Promise.resolve().then(() => live && setCampaign(picked ? fill(picked, freePapers ?? 0) : null));
    return () => {
      live = false;
      pagePromo.drop(id);
      pagePromo.releaseInline(id);
      setCampaign(null);
    };
  }, [eligible, near, held, id, path, placement, visitor, paymentsEnabled, freePapers]);

  // Counted once half of it has really been on screen for a second.
  const shown = campaign?.id;
  useEffect(() => {
    const el = anchor.current;
    if (!shown || quiet || !el) return;
    let timer: number | null = null;
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5)) {
          if (timer !== null) window.clearTimeout(timer);
          timer = null;
          return;
        }
        timer ??= window.setTimeout(() => countView(shown, placement.replace(/-/g, "_"), path), 1000);
      },
      { threshold: [0, 0.5] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [shown, quiet, placement, path]);

  if (!eligible || held) return null;
  const press = () => {
    if (!campaign) return;
    track("house_ad_clicked", { context: `${campaign.id}_${placement.replace(/-/g, "_")}` });
    if (campaign.kind === "signup") promo()?.openFrom("ad_inline");
  };
  return (
    <div ref={anchor} data-promo={campaign?.id} className={campaign ? `my-8 ${className ?? ""}` : undefined}>
      {campaign && (
        <HouseAdCard
          campaign={campaign}
          slot="inline"
          price={price}
          calm={CALM.has(placement) || path.includes("/questions/")}
          href={campaign.kind === "plus" ? pricingFor(campaign, path) : undefined}
          onPress={press}
        />
      )}
    </div>
  );
}
