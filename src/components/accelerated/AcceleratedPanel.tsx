"use client";

import Link from "next/link";
import { useState } from "react";
import { useEntitlements } from "@/components/ads/AdsProvider";
import type { AcceleratedHighlights } from "@/lib/accelerated-highlights";
import type { Track } from "@/lib/exams";
import { currentDiagnostic } from "@/lib/plans";
import { routes } from "@/lib/routes";
import { AcceleratedCard, DiagnosticCard } from "./AcceleratedCard";

/**
 * Accelerated Learning on Home. It leads with what is free (Paper 01, the diagnostic); the study plan and its diagnostic
 * are here and nowhere else on Home. NEET students get the diagnostic and the plan.
 */
export function AcceleratedPanel({ track, highlights }: { track: Track; highlights: AcceleratedHighlights }) {
  const { tier, paymentsEnabled } = useEntitlements();
  const plus = tier === "PLUS";
  // Local storage, read once: Home renders only after client state has loaded, never during the server render.
  const [hasDiagnostic] = useState(() => typeof window !== "undefined" && currentDiagnostic() !== null);
  const plan = { href: routes.studyPlan, action: hasDiagnostic ? "Open study plan" : "Take the free diagnostic" };
  const free = plus ? null : highlights.freePaperSlug;
  const secondary = tier === "FREE" && paymentsEnabled && (
    <Link href={routes.pricing()} className="inline-flex min-h-11 items-center text-sm text-fg-soft underline decoration-line-strong underline-offset-4 hover:text-fg">
      See Plus plans
    </Link>
  );
  return (
    <section aria-labelledby="acc-h">
      {track === "jee" ? (
        <AcceleratedCard
          as="h2"
          titleId="acc-h"
          highlights={highlights}
          unlocked={plus}
          cta={free ? { href: routes.predictedPaper(free), action: "Try Paper 01 free" } : { href: routes.accelerated, action: "Open" }}
          secondary={secondary}
          papers={{ href: routes.predictedPapers, action: "See the papers" }}
          repeated={{ href: routes.mostRepeated, action: `Browse ${highlights.chapterCount || "all"} chapters` }}
          plan={plan}
        />
      ) : (
        <DiagnosticCard titleId="acc-h" cta={plan} secondary={secondary} unlocked={plus} />
      )}
    </section>
  );
}
