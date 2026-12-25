"use client";

import { useState } from "react";
import type { LeaderboardVisibility } from "@projectx/contracts";
import { cn } from "@/lib/cn";
import { updateUser } from "@/lib/demo/store";
import type { DemoUser } from "@/lib/demo/types";

const CHOICES: { id: LeaderboardVisibility; label: string; note: string }[] = [
  { id: "ALIAS", label: "Nickname", note: "A made-up name, like Quiet Tabby 412." },
  { id: "NAME", label: "First name", note: "Your first name and last initial." },
  { id: "HIDDEN", label: "Hidden", note: "You are not listed. You still earn XP." },
];

/** How other students see this one on the leaderboard. Saved on the account. */
export function VisibilityChoice({ user, onSaved, className }: { user: DemoUser; onSaved?: () => void; className?: string }) {
  const [busy, setBusy] = useState(false);
  const value = user.leaderboardVisibility;
  if (value === undefined) return null;
  const choose = async (v: LeaderboardVisibility) => {
    if (v === value) return;
    setBusy(true);
    await updateUser({ leaderboardVisibility: v });
    setBusy(false);
    onSaved?.();
  };
  return (
    <fieldset disabled={busy} className={className}>
      <legend className="font-medium">How others see you</legend>
      <div className="mt-3 grid gap-1">
        {CHOICES.map((c) => (
          <label
            key={c.id}
            className={cn(
              "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-fg",
              value === c.id ? "border-line-strong bg-surface-2" : "border-transparent hover:bg-surface-2",
            )}
          >
            <input type="radio" name="leaderboard-visibility" checked={value === c.id} onChange={() => void choose(c.id)} className="mt-0.5 size-4 accent-current outline-none" />
            <span>
              <span className="block">{c.label}</span>
              <span className="block text-xs text-fg-muted">{c.note}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-3 text-xs text-fg-muted">Your email and full name are never shown.</p>
    </fieldset>
  );
}
