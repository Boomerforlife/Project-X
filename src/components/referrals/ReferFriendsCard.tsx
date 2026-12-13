"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReferralMe } from "@projectx/contracts";
import { ArtCard } from "@/components/promo/ArtCard";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { track } from "@/lib/analytics";
import { referralMe } from "@/lib/api/referrals";
import { dismiss, isDismissed } from "@/lib/promo/dismissal";
import { inviteUrl, onDays } from "@/lib/referrals/pending";
import { routes } from "@/lib/routes";
import { useAuthStatus } from "@/lib/session/store";

const DISMISS_KEY = "tabby.referCard.dismissedAt";

type Ready = { code: string; rules: ReferralMe["rules"] };

/**
 * Home: a dismissible invite card for a signed-in student. Shown only while referrals are on, the student has an invite
 * code, and they have not closed the card in this browser before. Renders nothing otherwise.
 */
export function ReferFriendsCard({ className }: { className?: string }) {
  const { status } = useAuthStatus();
  const [ready, setReady] = useState<Ready | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (status !== "ready") return;
    let live = true;
    void referralMe().then((m) => {
      if (!live) return;
      if (!m || !m.enabled || !m.code || isDismissed(DISMISS_KEY)) {
        setReady(null);
        return;
      }
      setReady({ code: m.code, rules: m.rules });
    });
    return () => {
      live = false;
    };
  }, [status]);

  if (!ready) return null;
  const { code, rules: r } = ready;
  const url = typeof window === "undefined" ? "" : inviteUrl(window.location.origin, code);
  const reward =
    r.friend_days === r.reward_days
      ? `you both get ${r.reward_days} days of Tabby Plus`
      : `you get ${r.reward_days} days of Tabby Plus and they get ${r.friend_days}`;
  const message = `I'm practising past-year exam questions on TabbyPrep. Join with my invite: answer ${r.min_attempts} questions ${onDays(r.min_active_days)} and we both get Tabby Plus days. ${url}`;

  const close = () => {
    dismiss(DISMISS_KEY);
    setReady(null);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      track("invite_shared", { context: "copy" });
    } catch {
      /* the link stays visible as text to copy by hand */
    }
  };

  return (
    <ArtCard accent="plus" eyebrow="Invite friends" title="Refer friends, get free Plus" onDismiss={close} className={className}>
      <div className="mt-3 space-y-4">
        <p className="max-w-2xl text-sm leading-relaxed text-fg-soft sm:text-base">
          When a friend joins with your link and answers {r.min_attempts} questions {onDays(r.min_active_days)}, {reward}.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 max-w-full select-all break-all rounded-lg border border-line-strong bg-bg px-3 py-2 font-mono text-sm">{url}</p>
          <Button variant="secondary" onClick={() => void copy()} disabled={!url}>
            <Icon name={copied ? "check" : "layers"} className="size-4" /> {copied ? "Copied" : "Copy link"}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("invite_shared", { context: "whatsapp" })}
            className="inline-flex h-11 items-center rounded-lg bg-fg px-4 font-medium text-bg hover:bg-fg-soft"
          >
            WhatsApp
          </a>
          <Link href={routes.invite} className="inline-flex items-center gap-1 text-fg underline-offset-4 hover:underline">
            How it works <Icon name="arrowRight" className="size-3.5" />
          </Link>
        </div>
        <p className="max-w-2xl text-xs text-fg-muted">
          Closed this card? <span className="text-fg-soft">Invite friends</span> is always in your profile menu: your initial at the top right, or the
          menu button on phones.
        </p>
      </div>
    </ArtCard>
  );
}
