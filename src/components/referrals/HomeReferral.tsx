"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReferralMe } from "@projectx/contracts";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { Icon } from "@/components/ui/Icon";
import { Bar } from "@/components/ui/Primitives";
import { referralMe } from "@/lib/api/referrals";
import { onDays } from "@/lib/referrals/pending";
import { routes } from "@/lib/routes";
import { useAuthStatus } from "@/lib/session/store";

const DAY_MS = 86_400_000;
const SEEN_KEY = "tp_referral_unlocked_seen";

/** The referral state, plus whether the one-time "unlocked" note is due (worked out when it loads, not while rendering). */
function useReferralMe(): { me: ReferralMe | null; unlockedDue: boolean } {
  const { status } = useAuthStatus();
  const [state, setState] = useState<{ me: ReferralMe | null; unlockedDue: boolean }>({ me: null, unlockedDue: false });
  useEffect(() => {
    if (status !== "ready") return;
    let live = true;
    const load = () =>
      void referralMe().then((me) => {
        if (!live) return;
        const f = me?.enabled ? me.as_friend : null;
        let unlockedDue = false;
        if (f?.status === "QUALIFIED" && f.qualified_at && f.reward_days > 0 && Date.now() - new Date(f.qualified_at).getTime() < 7 * DAY_MS) {
          try {
            unlockedDue = localStorage.getItem(SEEN_KEY) !== f.qualified_at;
          } catch {
            unlockedDue = true;
          }
        }
        setState({ me, unlockedDue });
      });
    load();
    window.addEventListener("tp:referral-claimed", load);
    return () => {
      live = false;
      window.removeEventListener("tp:referral-claimed", load);
    };
  }, [status]);
  return state;
}

/**
 * Home, top: only for a student who joined with a friend's invite. Shows their progress to the shared reward, then a
 * one-time "unlocked" note. Renders nothing for everyone else, or while the feature is off.
 */
export function FriendInviteProgress() {
  const { me, unlockedDue } = useReferralMe();
  const [dismissed, setDismissed] = useState(false);
  // The reward was just granted by this same request: re-read entitlements so the header's Plus badge updates now.
  const { refresh } = useEntitlements();
  useEffect(() => {
    if (unlockedDue) void refresh();
  }, [unlockedDue, refresh]);
  const f = me?.enabled ? me.as_friend : null;
  if (!f || f.status === "REJECTED" || dismissed) return null;
  const r = me!.rules;

  if (f.status === "QUALIFIED") {
    if (!unlockedDue) return null;
    return (
      <div role="status" className="mb-8 flex items-start gap-3 rounded-xl border border-plus/40 bg-plus/5 p-4 text-sm">
        <Icon name="zap" className="mt-0.5 size-4 shrink-0 text-plus" />
        <p className="flex-1">
          <span className="font-medium">Invite reward unlocked.</span> {f.reward_days} days of Tabby Plus are now on your account, and your friend got theirs too.
        </p>
        <button
          type="button"
          aria-label="Dismiss"
          className="grid size-8 place-items-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg"
          onClick={() => {
            try {
              localStorage.setItem(SEEN_KEY, f.qualified_at ?? "");
            } catch {
              /* ignore */
            }
            setDismissed(true);
          }}
        >
          <Icon name="x" className="size-4" />
        </button>
      </div>
    );
  }

  const qDone = Math.min(f.attempts, r.min_attempts);
  const dDone = Math.min(f.active_days, r.min_active_days);
  const value = (qDone / r.min_attempts + dDone / r.min_active_days) / 2;
  return (
    <section aria-labelledby="friend-invite-h" className="mb-8 rounded-xl border border-line p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="friend-invite-h" className="font-medium">
          You joined with a friend&rsquo;s invite
        </h2>
        <span className="text-xs tabular-nums text-fg-muted">
          {qDone}/{r.min_attempts} questions · {dDone}/{r.min_active_days} {r.min_active_days === 1 ? "day" : "days"}
        </span>
      </div>
      <p className="mt-1 text-sm text-fg-muted">
        Answer {r.min_attempts} questions {onDays(r.min_active_days)} and you both get {f.reward_days} days of Tabby Plus.
      </p>
      <Bar value={value} className="mt-3" colorClass="bg-plus" label="Progress to the invite reward" />
    </section>
  );
}

/** Home, bottom: one quiet line pointing to Invite friends. Nothing while the feature is off. */
export function InviteFriendsNudge() {
  const { me } = useReferralMe();
  if (!me?.enabled || !me.code) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
      <Icon name="user" className="size-4" />
      Studying with friends? When a friend you invite starts practising, you both get {me.rules.reward_days} days of Tabby Plus.
      <Link href={routes.invite} className="inline-flex items-center gap-1 text-fg underline-offset-4 hover:underline">
        Invite friends <Icon name="arrowRight" className="size-3.5" />
      </Link>
    </p>
  );
}
