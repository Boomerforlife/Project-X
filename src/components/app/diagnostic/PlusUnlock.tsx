"use client";

import Link from "next/link";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { buttonClass } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { routes } from "@/lib/routes";

/**
 * The paywall for the full diagnostic report. Purely a door: it shows no withheld data (the API sends the chapter breakdown
 * only to Plus accounts, so the rows behind the glass are placeholders), and its CTA is the existing pricing and checkout
 * flow, returning to the study plan afterwards.
 */
export function PlusUnlock({ title, body, highlights, next = routes.studyPlan }: { title: string; body: string; highlights: string[]; next?: string }) {
  const { paymentsEnabled } = useEntitlements();
  return (
    <div className="surface plus-tint edge-sheen rise mt-4 overflow-hidden p-0 [--sheen:var(--plus)]">
      <div className="grid lg:grid-cols-[1fr_1.1fr]">
        {/* Placeholder rows behind frosted glass: the shape of the full breakdown, none of its content. */}
        <div aria-hidden className="relative hidden border-r border-line lg:block">
          <ul className="divide-y divide-line">
            {[0.62, 0.48, 0.74, 0.4, 0.56, 0.68].map((w, i) => (
              <li key={i} className="flex items-center gap-4 px-5 py-3.5">
                <span className="size-2 shrink-0 bg-fg-subtle" />
                <span className="h-2.5 rounded-full bg-surface-3" style={{ width: `${w * 100}%` }} />
                <span className="ml-auto h-5 w-20 rounded-sm border border-line" />
              </li>
            ))}
          </ul>
          <div className="absolute inset-0 bg-linear-to-r from-transparent via-surface/40 to-surface backdrop-blur-[2px]" />
          <span className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-plus/40 bg-bg text-plus">
            <PixelIcon name="lock" className="size-6" />
          </span>
        </div>

        <div className="p-6 sm:p-8">
          <PlusBadge size="md" label="Tabby Plus" />
          <p className="mt-4 text-balance font-display text-2xl font-semibold leading-tight">{title}</p>
          <p className="mt-2 text-fg-muted">{body}</p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {highlights.map((h, i) => (
              <li key={h} className="stagger-in flex items-start gap-2.5" style={{ "--i": i } as React.CSSProperties}>
                <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-plus/15 text-plus">
                  <Icon name="check" className="size-2.5" />
                </span>
                <span className="text-fg-soft">{h}</span>
              </li>
            ))}
          </ul>
          {paymentsEnabled ? (
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <span className="plus-glow inline-flex">
                <Link href={routes.pricing(next)} className={buttonClass({ variant: "plus", size: "lg", pixel: true, className: "group" })}>
                  Unlock with Plus <Icon name="arrowRight" className="cta-arrow size-4" />
                </Link>
              </span>
              <span className="text-sm text-fg-muted">Practice stays free either way.</span>
            </div>
          ) : (
            <p className="mt-6 text-sm text-fg-muted">Tabby Plus isn&rsquo;t on sale right now. Everything above stays free.</p>
          )}
        </div>
      </div>
    </div>
  );
}
