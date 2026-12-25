"use client";

import { useState } from "react";
import { NICKNAME_MAX, cleanNickname, type LeaderboardVisibility } from "@projectx/contracts";
import { Button, inputClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { saveNickname, updateUser } from "@/lib/demo/store";
import type { DemoUser } from "@/lib/demo/types";

const CHOICES: { id: LeaderboardVisibility; label: string; note: string }[] = [
  { id: "ALIAS", label: "Nickname", note: "A random one, or your own." },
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
      {value === "ALIAS" && user.nickname !== undefined && <NicknameForm key={user.nickname ?? ""} user={user} onSaved={onSaved} />}
      <p className="mt-3 text-xs text-fg-muted">Your email and full name are never shown.</p>
    </fieldset>
  );
}

function NicknameForm({ user, onSaved }: { user: DemoUser; onSaved?: () => void }) {
  const [text, setText] = useState(user.nickname ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (value: string | null) => {
    setBusy(true);
    const problem = await saveNickname(value);
    setBusy(false);
    setError(problem);
    if (!problem) onSaved?.();
  };
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save(cleanNickname(text));
      }}
    >
      <label htmlFor="leaderboard-nickname" className="text-sm">
        Your nickname
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="leaderboard-nickname"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          placeholder={user.defaultNickname}
          maxLength={NICKNAME_MAX}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error !== null}
          aria-describedby="leaderboard-nickname-note"
          className={inputClass("min-w-0 flex-1 text-base sm:text-sm")}
        />
        <Button type="submit" variant="secondary" disabled={busy || !text.trim() || text.trim() === user.nickname}>
          Save
        </Button>
      </div>
      <p id="leaderboard-nickname-note" role="status" className={cn("mt-1.5 text-xs", error ? "text-bad" : "text-fg-muted")}>
        {error ?? (user.nickname ? "Other students see this name." : `Right now you are ${user.defaultNickname ?? "using a random nickname"}.`)}
      </p>
      {user.nickname && (
        <button type="button" disabled={busy} onClick={() => void save(null)} className="mt-1 inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-fg">
          Use the random one instead
        </button>
      )}
    </form>
  );
}
