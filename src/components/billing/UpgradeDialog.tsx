"use client";

import { useEffect, useId, useState } from "react";
import type { BillingPlans, PlusFeature } from "@projectx/contracts";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { Dialog } from "@/components/ui/Primitives";
import { formatInr, plans } from "@/lib/api/billing";
import { track } from "@/lib/analytics";
import { UPGRADE_COPY } from "@/lib/billing/upgrade-copy";
import { cn } from "@/lib/cn";
import { PlusBadge } from "./PlusBadge";
import { passLength } from "./PricingPlans";
import { AnalysisPreview, PapersPreview, PlanPreview } from "./PlusPreviews";
import { pricingHref, useCurrentUrl } from "./pricingNext";

const PREVIEW: Partial<Record<PlusFeature, (p: { className?: string }) => React.ReactNode>> = {
  study_plan: PlanPreview,
  paper_analysis: AnalysisPreview,
  full_papers: PapersPreview,
};

/**
 * The one upgrade window. It opens only when a student presses something that needs Plus, never by itself, so it needs no
 * frequency cap (the unprompted weekly card is PremiumUpgradePrompt). It names the feature, shows live prices and what
 * stays free, and leads to the pricing page: payment starts only there, on a second, explicit press.
 * Mount it while it is wanted (`feature` set) and unmount to close.
 */
export function UpgradeDialog({ feature, onClose }: { feature: PlusFeature | null; onClose: () => void }) {
  return (
    <Dialog open={feature !== null} onClose={onClose} title={feature ? UPGRADE_COPY[feature].title : ""} className="plus-tint text-left">
      {feature && <Body feature={feature} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ feature, onClose }: { feature: PlusFeature; onClose: () => void }) {
  const copy = UPGRADE_COPY[feature];
  const here = useCurrentUrl();
  const { paymentsEnabled } = useEntitlements();
  const [data, setData] = useState<BillingPlans | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const name = useId();
  useEffect(() => {
    track("upgrade_prompt_shown", { context: feature });
    let live = true;
    plans().then(
      (p) => live && (p ? setData(p) : setFailed(true)),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [feature]);
  const paid = (data?.plans ?? []).filter((p) => !p.launch_only).sort((a, b) => a.duration_days - b.duration_days);
  const plan = paid.find((p) => p.code === picked) ?? paid.find((p) => p.badge === "RECOMMENDED") ?? paid[0];
  const onSale = paymentsEnabled && (data?.payments_enabled ?? true);
  const Preview = PREVIEW[feature];
  const href = pricingHref(here);
  return (
    <div>
      <p className="flex flex-wrap items-center gap-2 text-sm text-fg-soft">
        <PlusBadge /> {copy.body}
      </p>
      <ul className="mt-4 space-y-2 text-sm">
        {copy.benefits.map((b) => (
          <li key={b} className="flex gap-2.5">
            <PixelIcon name="check" className="mt-0.5 size-4 shrink-0 text-plus" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
      {Preview && <Preview className="mt-4 max-sm:hidden" />}

      {onSale && plan ? (
        <fieldset className="mt-5">
          <legend className="text-xs text-fg-muted">Choose a pass</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {paid.map((p) => (
              <label
                key={p.code}
                className={cn(
                  "cursor-pointer rounded-lg border p-2.5 text-center transition-colors focus-within:ring-2 focus-within:ring-plus",
                  p.code === plan.code ? "border-plus bg-plus/10" : "border-line hover:border-line-strong",
                )}
              >
                <input type="radio" name={name} className="sr-only" checked={p.code === plan.code} onChange={() => setPicked(p.code)} />
                <span className="block text-xs text-fg-muted">{passLength(p.duration_days)}</span>
                <span className="mt-0.5 block font-display text-lg font-semibold tabular-nums">{formatInr(p.price_paise)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : !onSale ? (
        <p className="mt-5 text-sm text-fg-muted">Plus passes are not on sale right now.</p>
      ) : failed ? (
        <p className="mt-5 text-sm text-fg-muted">Prices couldn&rsquo;t load here. The pricing page has them.</p>
      ) : (
        <div className="skeleton mt-5 h-16" aria-hidden />
      )}

      <div className="mt-5 grid gap-2">
        {onSale && (
          <ButtonLink
            href={plan ? `${href}${href.includes("?") ? "&" : "?"}pass=${plan.code}` : href}
            variant="plus"
            size="lg"
            className="w-full"
            onClick={() => {
              track("upgrade_prompt_clicked", { context: feature });
              onClose();
            }}
          >
            {plan ? `Continue with ${passLength(plan.duration_days)} for ${formatInr(plan.price_paise)}` : "See Plus passes"}
          </ButtonLink>
        )}
        <Button variant="ghost" onClick={onClose}>
          Continue with Free
        </Button>
      </div>
      <p className="mt-3 text-center text-xs text-fg-muted">
        One payment. No auto-renewal. Nothing is charged until you confirm on the next pages. {copy.free}
      </p>
    </div>
  );
}

/** A small locked marker that opens the upgrade window. */
export function PlusLockButton({ feature, children, className }: { feature: PlusFeature; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" className={cn("border-plus/50 text-plus hover:border-plus", className)} onClick={() => setOpen(true)}>
        <PixelIcon name="lock" className="size-3.5" /> {children}
      </Button>
      <UpgradeDialog feature={open ? feature : null} onClose={() => setOpen(false)} />
    </>
  );
}
