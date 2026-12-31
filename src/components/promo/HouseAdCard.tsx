"use client";

import Link from "next/link";
import { useId } from "react";
import { KittyMark } from "@/components/brand/Kitty";
import { PixelFire } from "@/components/updates/PixelFire";
import { cn } from "@/lib/cn";
import type { Campaign, Slot } from "@/lib/promo/house";
import { Sprite } from "./Sprite";
import "./house.css";

/** Flame grid per shape: rows of `cell`-pixel squares, and how high they reach. */
const FLAMES = {
  inline: { rows: 30, cell: 5, reach: 1, sparks: 14 },
  left: { rows: 58, cell: 5, reach: 2, sparks: 10 },
  right: { rows: 58, cell: 5, reach: 2, sparks: 10 },
  dock: { rows: 12, cell: 4, reach: 0.55, sparks: 5 },
} satisfies Record<Slot, object>;

export function pricingFor(campaign: Campaign, from: string): string {
  const next = from && from !== "/" ? `&next=${encodeURIComponent(from)}` : "";
  return `/pricing/?ref=house_${campaign.id}${next}`;
}

/**
 * One promotion, on fire. `calm` is for answer screens: no kitty, and no red (red means wrong there). `still` holds the
 * flames while the student is working on a question. A sign-up promotion opens the window; a Plus one goes to pricing.
 */
export default function HouseAdCard({
  campaign,
  slot,
  price = null,
  calm = false,
  still = false,
  href,
  onPress,
  onClose,
}: {
  campaign: Campaign;
  slot: Slot;
  price?: string | null;
  calm?: boolean;
  still?: boolean;
  href?: string;
  onPress?: () => void;
  onClose?: () => void;
}) {
  const id = useId();
  const colour = calm && campaign.fire === "ember" ? "violet" : campaign.fire;
  const action = href ? (
    <Link href={href} className="house__cta pixel-corners" onClick={onPress}>
      {campaign.cta}
    </Link>
  ) : (
    <button type="button" className="house__cta pixel-corners" onClick={onPress}>
      {campaign.cta}
    </button>
  );

  return (
    <aside aria-labelledby={id} data-campaign={campaign.id} className={cn("house", `house--${slot}`, `house--${colour}`)}>
      <PixelFire className="house__fire" colour={colour} paused={still} {...FLAMES[slot]} />
      {onClose && (
        <button type="button" className="house__x" onClick={onClose} aria-label="Hide this promotion">
          ×
        </button>
      )}
      <div className="house__copy">
        <Sprite name={campaign.sprite} className="house__sprite" />
        <p className="house__brand">
          {!calm && <KittyMark />}
          {campaign.kind === "plus" ? "TabbyPrep Plus" : "TabbyPrep, free"}
        </p>
        <h2 id={id} className="house__shout">
          <span>{campaign.shout[0]}</span> <span>{campaign.shout[1]}</span>
        </h2>
        <p className="house__body">{campaign.body}</p>
        <div className="house__actions">
          {action}
          <span className="house__price">{campaign.kind === "signup" ? "No card needed." : price ? `From ${price}. No auto-renewal.` : "No auto-renewal."}</span>
        </div>
      </div>
    </aside>
  );
}
