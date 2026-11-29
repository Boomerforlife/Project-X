"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { buttonClass } from "@/components/ui/Button";
import { currentDiagnostic } from "@/lib/plans";
import { routes } from "@/lib/routes";
import { ReportPreview } from "./ReportPreview";

/**
 * Home's diagnostic feature: the way into a study plan, given real presence below the day's main action.
 * Shown only to students who haven't started a diagnostic on this device; once they have, Home's small "Study plan" link
 * and the plan task take over. The diagnostic and its summary are free; the plan itself is Tabby Plus.
 */
export function useHasDiagnostic(): boolean {
  // Local storage. Home renders inside DemoGate, which only renders children once client state has loaded, so this never
  // runs during the server render. Read once: starting a diagnostic navigates away from Home.
  const [has] = useState(() => typeof window !== "undefined" && currentDiagnostic() !== null);
  return has;
}

export function DiagnosticFeature() {
  return (
    <section aria-labelledby="diag-h" className="border-t border-line py-10">
      <div className="surface edge-sheen rise grid gap-8 overflow-hidden p-6 sm:p-8 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:gap-12">
        <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_0%_0%,black,transparent_60%)]" />
        <div className="relative min-w-0">
          <p className="eyebrow flex items-center gap-2">
            <PixelIcon name="target" className="size-3.5 text-fg" /> Diagnostic
          </p>
          <h2 id="diag-h" className="mt-3 text-balance font-display text-3xl font-semibold leading-tight sm:text-4xl">
            Find out exactly where you stand
          </h2>
          <p className="mt-3 max-w-xl text-pretty text-lg leading-relaxed text-fg-muted">
            One timed test with a question from every chapter. You see where you stand in each subject and which chapters need you first, and with Plus we turn
            it into a 1-week, 2-week or 1-month plan built from your own results.
          </p>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-fg-soft">
            {["A question from every chapter", "Pause and resume any time", "Free to take"].map((t) => (
              <li key={t} className="inline-flex items-center gap-2">
                <Icon name="check" className="size-3.5 text-ok" /> {t}
              </li>
            ))}
          </ul>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Link href={routes.studyPlan} className={buttonClass({ size: "lg", pixel: true, className: "group" })}>
              Take the diagnostic <Icon name="arrowRight" className="cta-arrow size-4" />
            </Link>
            <span className="text-sm text-fg-muted">You can stop and come back.</span>
          </div>
        </div>
        <ReportPreview className="relative" />
      </div>
    </section>
  );
}
