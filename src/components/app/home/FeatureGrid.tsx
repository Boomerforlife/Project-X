"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { Icon, type IconName } from "@/components/ui/Icon";
import { referralsEnabled } from "@/lib/api/referrals";
import { cn } from "@/lib/cn";
import { COPY } from "@/lib/copy";
import type { Track } from "@/lib/exams";
import { routes } from "@/lib/routes";

type Feature = { href: string; icon: IconName; name: string; line: string; plus?: boolean };

/** Predicted papers, the notebook and the problem library are JEE only; the study plan is for every track. */
function acceleratedFeatures(track: Track): Feature[] {
  const plan: Feature = { href: routes.studyPlan, icon: "list", name: COPY.studyPlan, line: "Daily tasks from your results", plus: true };
  if (track !== "jee") return [plan];
  return [
    { href: routes.predictedPapers, icon: "monitor", name: "Predicted papers", line: "Paper 01 is free", plus: true },
    { href: routes.mostRepeated, icon: "rotate", name: "Most Repeated Questions", line: "Patterns that come back", plus: true },
    plan,
    { href: routes.allQuestions, icon: "grid", name: "Problem library", line: "Problems by chapter", plus: true },
  ];
}

/** `notebook` adds the mistakes card, for when Home does not already show its Notebook section. */
function practiceFeatures(track: Track, opts: { notebook: boolean; invite: boolean; free: boolean }): Feature[] {
  return [
    { href: routes.practice(track), icon: "target", name: "Chapter practice", line: "Questions by chapter" },
    { href: routes.pyq(track), icon: "layers", name: "Previous year papers", line: "Real papers by year" },
    { href: routes.pyq(track), icon: "clock", name: "Exam simulation (CBT)", line: "Timed, like the real screen" },
    ...(opts.notebook ? [{ href: routes.mistakes, icon: "book" as const, name: "Mistakes and review", line: "Retry what you got wrong", plus: opts.free }] : []),
    { href: routes.progress, icon: "chart", name: COPY.progress, line: "Accuracy and streaks" },
    { href: routes.leaderboard, icon: "trophy", name: COPY.leaderboard, line: "Weekly and all-time XP" },
    ...(opts.invite ? [{ href: routes.invite, icon: "user" as const, name: "Invite friends", line: "You both get Plus days" }] : []),
  ];
}

/** Home's one overview of the product, Accelerated Learning first. */
export function FeatureGrid({ track, notebook = false }: { track: Track; notebook?: boolean }) {
  const free = useEntitlements().tier === "FREE";
  const [invite, setInvite] = useState(false);
  useEffect(() => {
    let live = true;
    void referralsEnabled().then((on) => live && setInvite(on));
    return () => {
      live = false;
    };
  }, []);
  return (
    <section aria-labelledby="features-h" className="border-t border-line py-10">
      <h2 id="features-h" className="text-2xl font-semibold">
        Everything you can use
      </h2>
      <h3 className="mt-3 text-sm text-fg-muted">
        <Link href={routes.accelerated} className="inline-flex min-h-11 items-center gap-1 hover:text-fg">
          {COPY.accelerated} <Icon name="arrowRight" className="size-3.5" />
        </Link>
      </h3>
      <FeatureList items={acceleratedFeatures(track)} />
      <h3 className="mb-3 mt-6 text-sm text-fg-muted">Practice and progress</h3>
      <FeatureList items={practiceFeatures(track, { notebook, invite, free })} />
    </section>
  );
}

function FeatureList({ items }: { items: Feature[] }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-3 md:grid-cols-3", items.length === 5 ? "lg:grid-cols-5" : items.length !== 6 && "lg:grid-cols-4")}>
      {items.map((f) => (
        <li key={f.name}>
          <Link href={f.href} className={cn("surface-flat flex h-full min-h-11 flex-col p-4 transition-colors hover:border-line-strong", f.plus && "plus-tint")}>
            <span className="flex items-center justify-between gap-2">
              <Icon name={f.icon} className="size-5 text-fg-muted" />
              {f.plus && <PlusBadge />}
            </span>
            <span className="mt-3 text-sm font-medium">{f.name}</span>
            <span className="mt-0.5 text-xs text-fg-muted">{f.line}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
