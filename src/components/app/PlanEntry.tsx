"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { StudyPlanPage } from "@/components/app/StudyPlan";
import { CuetStudyPlan } from "@/components/cuet/app/StudyPlan";
import { CUET_NAME } from "@/components/cuet/meta";
import { cn } from "@/lib/cn";
import { useDemo } from "@/lib/demo/store";
import { DATA_SOURCE } from "@/lib/site";

/**
 * /plan/ for all three entrances. JEE and NEET plans follow the student's exam (the exam switcher changes it); CUET UG
 * has its own plan (/plan/?exam=cuet) because a CUET student picks subjects, not an exam track, and needs no JEE/NEET
 * onboarding. The server keeps one active plan per exam, so both can run side by side. Without ?exam the page shows the
 * student's current exam's plan.
 */
export function PlanEntry() {
  const param = useSearchParams().get("exam");
  const s = useDemo();
  // No ?exam: the student's own exam (a CUET UG student's /plan/ is their CUET plan).
  const cuet = param ? param === "cuet" : Boolean(s?.user?.cuet);
  return (
    <>
      {DATA_SOURCE === "api" && (
        <nav aria-label="Which exam" className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
          <ul className="inline-flex rounded-md border border-line p-0.5 text-sm">
            {[
              { href: "/plan/?exam=jee", label: "JEE or NEET", on: !cuet },
              { href: "/plan/?exam=cuet", label: CUET_NAME, on: cuet },
            ].map((t) => (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={t.on ? "page" : undefined}
                  className={cn("inline-flex min-h-10 items-center rounded-sm px-3", t.on ? "bg-fg text-bg" : "text-fg-soft hover:text-fg")}
                >
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {cuet && DATA_SOURCE === "api" ? <CuetStudyPlan /> : <StudyPlanPage />}
    </>
  );
}
