"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuthView } from "@/components/layout/NavLinks";
import { TabbyMascot } from "@/components/mascot/TabbyMascot";
import { Button } from "@/components/ui/Button";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { Dialog } from "@/components/ui/Primitives";
import { level, xpState } from "@/lib/demo/progress";
import { acknowledgeRelease } from "@/lib/demo/store";
import type { DemoState } from "@/lib/demo/types";
import { RELEASE, isReleaseDue } from "@/lib/release";
import { isDashboardPath, markSeen, startSiteTour, tourStorage } from "@/lib/tour/steps";

/**
 * "Here's what's new on TabbyPrep": once per release, for students who were here before it. Shown on Home only, and
 * remembered on the account (profiles.last_seen_release), so it does not come back on another device. New students are
 * stamped with the current release when they finish onboarding. Mounted in the (app) layout, never in the player or CBT.
 */
export function WhatsNew() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}

function Gate() {
  const pathname = usePathname() ?? "/";
  const { s } = useAuthView();
  const due = isDashboardPath(pathname) && isReleaseDue(s?.user);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!due) return;
    // Let Home settle (and the splash leave) first.
    const t = setTimeout(() => {
      // One introduction is enough: the tour is offered from here instead of starting by itself afterwards.
      markSeen(tourStorage("local"));
      setOpen(true);
    }, 900);
    return () => clearTimeout(t);
  }, [due]);
  if (!s?.user || !due) return null;
  return <Announcement s={s} open={open} />;
}

function Announcement({ s, open }: { s: DemoState; open: boolean }) {
  const xp = xpState(s).total;
  const close = () => {
    if (open) void acknowledgeRelease(RELEASE.id);
  };
  const items = [
    { icon: "target" as const, title: "A quicker way into practice", body: "Practice opens on your next step instead of a long page. Finished and unfinished sessions are listed in Progress." },
    {
      icon: "star" as const,
      title: "XP and levels that mean something",
      body: `New questions, mistakes you fix later, practice days and full papers earn XP.${xp > 0 ? ` What you had is kept: you are on level ${level(xp).level} with ${xp.toLocaleString("en-IN")} XP.` : ""}`,
    },
    { icon: "crown" as const, title: "Leaderboard", body: "Weekly and all-time. You start with a random nickname. Set your own, use your first name, or stay hidden." },
    { icon: "book" as const, title: "Clearer navigation", body: "The leaderboard has its own link at the top, and your level is always in view next to your menu." },
    { icon: "spark" as const, title: "Tabby Plus, explained properly", body: "See what each part looks like and how many free papers you have left this month." },
  ];
  return (
    <Dialog open={open} onClose={close} title="Here&rsquo;s what&rsquo;s new on TabbyPrep" wide>
      <div className="flex items-end justify-between gap-4">
        <p className="max-w-md text-fg-muted">We rebuilt the parts you use every day. Your history, notebook and streak are unchanged.</p>
        <TabbyMascot state="happy" className="h-14 shrink-0 text-fg max-sm:hidden" />
      </div>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {items.map((x) => (
          <li key={x.title} className="flex gap-4 py-3.5">
            <PixelIcon name={x.icon} className="mt-0.5 size-5 shrink-0 text-mathematics" />
            <div>
              <h3 className="font-sans text-[0.95rem] font-medium">{x.title}</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-fg-muted">{x.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="secondary"
          onClick={() => {
            close();
            startSiteTour();
          }}
        >
          Show me around
        </Button>
        <Button pixel onClick={close}>
          Got it
        </Button>
      </div>
    </Dialog>
  );
}
