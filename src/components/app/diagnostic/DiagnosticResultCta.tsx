"use client";

import Link from "next/link";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { buttonClass } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";

/**
 * After a diagnostic is submitted: the score sits just above this, and this is the one big next step, into the report on
 * /plan/. What's free and what's Plus is stated as the server enforces it (the report endpoint withholds the full chapter
 * breakdown from free accounts and refuses study plans without Plus); this card only describes it and never unlocks anything itself.
 */
export function DiagnosticResultCta({ correct, total }: { correct: number; total: number }) {
  const { entitlements } = useEntitlements();
  const full = entitlements?.features.diagnostic_full_report === true;
  const items: { text: string; plus: boolean }[] = [
    { text: "Your score in each subject", plus: false },
    { text: "The chapters to focus on first", plus: false },
    { text: "Every chapter, with the answers behind it", plus: true },
    { text: "A 1-week, 2-week or 1-month plan from your results", plus: true },
  ];
  return (
    <section aria-labelledby="diag-cta-h" className={cn("surface edge-sheen rise mt-4 grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center", !full && "plus-tint")}>
      <div className="min-w-0">
        <p className="eyebrow flex items-center gap-2">
          <PixelIcon name="check" className="size-3.5 text-ok" /> Diagnostic complete · {correct} of {total} correct
        </p>
        <h2 id="diag-cta-h" className="mt-3 text-balance font-display text-2xl font-semibold leading-tight sm:text-3xl">
          Your personalised report is ready to open
        </h2>
        <p className="mt-2 max-w-2xl text-fg-muted">We&rsquo;ve marked how you did chapter by chapter. Open it to see where to focus and build your study plan.</p>
        <ul className="mt-5 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {items.map((x, i) => (
            <li key={x.text} className="stagger-in flex items-start gap-2" style={{ "--i": i } as React.CSSProperties}>
              <Icon name="check" className={cn("mt-1 size-3.5 shrink-0", x.plus && !full ? "text-plus" : "text-ok")} />
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-fg-soft">
                {x.text}
                {x.plus && !full && <PlusBadge />}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <Link href={routes.studyPlan} className={buttonClass({ size: "lg", pixel: true, className: "group h-14 px-8 text-base" })}>
        See my diagnostic <Icon name="arrowRight" className="cta-arrow size-4" />
      </Link>
    </section>
  );
}
