"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ReferralMe } from "@projectx/contracts";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { DemoGate } from "@/components/app/DemoGate";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Bar, Card, Eyebrow, PageSkeleton, Stat } from "@/components/ui/Primitives";
import { track } from "@/lib/analytics";
import { claimReferral, referralMe, type ClaimOutcome } from "@/lib/api/referrals";
import { inviteUrl, onDays } from "@/lib/referrals/pending";
import { routes } from "@/lib/routes";

const noopSubscribe = () => () => {};

/** /invite/: the student's invite link and code, how the reward works, honest counts, and (if new) a code field. */
export function InvitePage() {
  return <DemoGate>{() => <Invite />}</DemoGate>;
}

const REFUSAL_COPY: Record<Exclude<ClaimOutcome, { ok: true }>["reason"], string> = {
  REFERRAL_DISABLED: "Invites are not open right now.",
  REFERRAL_CODE_INVALID: "That code doesn't exist. Check it with your friend; codes look like K7Q2MX.",
  REFERRAL_SELF: "That's your own code. Share it with a friend instead.",
  REFERRAL_ALREADY_REFERRED: "You've already joined with a friend's code. Each account can use one.",
  REFERRAL_ACCOUNT_TOO_OLD: "Invite codes work only for new accounts.",
  REFERRAL_EMAIL_USED: "This email address has already used an invite code.",
  NETWORK: "Couldn't reach TabbyPrep. Check your connection and try again.",
  OTHER: "That code couldn't be used.",
};

function Invite() {
  const [me, setMe] = useState<ReferralMe | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const { refresh } = useEntitlements();
  useEffect(() => {
    let live = true;
    void referralMe().then((m) => {
      if (!live) return;
      setMe(m);
      // Loading this page can settle a pending referral (Plus days granted): keep the header badge in step.
      if (m?.enabled && (m.invited.qualified > 0 || m.as_friend?.status === "QUALIFIED")) void refresh();
    });
    return () => {
      live = false;
    };
  }, [attempt, refresh]);

  if (me === undefined) return <PageSkeleton />;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Eyebrow>Invite friends</Eyebrow>
      <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Study with friends, get Tabby Plus</h1>
      {me === null ? (
        <Card className="mt-8 p-6" role="alert">
          <p className="text-sm text-fg-muted">Your invite details couldn&rsquo;t load. Check your connection and try again.</p>
          <Button variant="secondary" className="mt-4" onClick={() => setAttempt((a) => a + 1)}>
            Try again
          </Button>
        </Card>
      ) : !me.enabled || !me.code ? (
        <Card className="mt-8 p-6">
          <p className="text-fg-muted">Invites aren&rsquo;t open right now. Check back soon.</p>
          <ButtonLink href={routes.home} variant="secondary" className="mt-4">
            Back to Home
          </ButtonLink>
        </Card>
      ) : (
        <Enabled me={{ ...me, code: me.code }} onChange={setMe} />
      )}
    </div>
  );
}

function Enabled({ me, onChange }: { me: ReferralMe & { code: string }; onChange: (m: ReferralMe) => void }) {
  const r = me.rules;
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "");
  const canShare = useSyncExternalStore(noopSubscribe, () => typeof navigator.share === "function", () => false);
  const url = origin ? inviteUrl(origin, me.code) : "";
  const [copied, setCopied] = useState(false);

  const message = `I'm practising JEE and NEET past-year questions on TabbyPrep. Join with my invite and we both get ${r.friend_days} days of Tabby Plus free: ${url}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      track("invite_shared", { context: "copy" });
    } catch {
      /* the link stays visible to copy by hand */
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: "TabbyPrep invite", text: message });
      track("invite_shared", { context: "share" });
    } catch {
      /* dismissed */
    }
  };
  const monthLeft = Math.max(0, r.monthly_cap - me.rewarded_this_month);
  const yearLeft = Math.max(0, r.yearly_days_cap - me.days_earned_last_365);

  return (
    <div className="mt-8 space-y-4">
      <Card className="p-6">
        <h2 className="font-medium">Your invite link</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <label className="min-w-0 flex-1 max-sm:basis-full">
            <span className="sr-only">Invite link</span>
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="h-11 w-full rounded-lg border border-line-strong bg-bg px-3 font-mono text-sm outline-none focus:border-fg" />
          </label>
          <Button variant="secondary" onClick={() => void copy()} disabled={!url}>
            <Icon name={copied ? "check" : "layers"} className="size-4" /> {copied ? "Copied" : "Copy link"}
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("invite_shared", { context: "whatsapp" })}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-fg px-4 text-[0.95rem] font-medium text-bg hover:bg-fg-soft"
          >
            Share on WhatsApp
          </a>
          {canShare && (
            <Button variant="ghost" onClick={() => void share()}>
              More ways to share
            </Button>
          )}
        </div>
        <p className="mt-4 text-sm text-fg-muted">
          Or your friend can type your code after signing up: <span className="font-mono text-base font-semibold tracking-widest text-fg">{me.code}</span>
        </p>
      </Card>

      <Card className="p-6">
        <h2 className="font-medium">How it works</h2>
        <ol className="mt-4 space-y-3 text-sm">
          {[
            `Your friend signs up with your link, or enters your code within ${r.claim_window_days} days of signing up.`,
            `They answer ${r.min_attempts} questions ${onDays(r.min_active_days)}.`,
            `You get ${r.reward_days} days of Tabby Plus and so do they${r.friend_days !== r.reward_days ? ` (${r.friend_days} days)` : ""}. If you already have Plus, the days are added after it ends.`,
          ].map((t, i) => (
            <li key={t} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line-strong text-xs tabular-nums">{i + 1}</span>
              <span className="pt-0.5">{t}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="p-6">
        <h2 className="font-medium">Your invites</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Joined" value={me.invited.joined} />
          <Stat label="Still practising" value={me.invited.pending} />
          <Stat label="Qualified" value={me.invited.qualified} />
          <Stat label="Plus days earned" value={me.invited.days_earned} />
        </div>
        <p className="mt-5 text-sm text-fg-muted">
          You can earn for up to {r.monthly_cap} friends a month and {r.yearly_days_cap} days of Plus a year. Left this month: {monthLeft}. Left this year: {yearLeft} days.
        </p>
        {me.invited.capped > 0 && (
          <p className="mt-2 text-sm text-fg-muted">
            {me.invited.capped} {me.invited.capped === 1 ? "friend" : "friends"} qualified after you reached the limit. They still got their days.
          </p>
        )}
        <p className="mt-2 text-sm text-fg-muted">We only show counts. Who joined stays private.</p>
      </Card>

      {me.as_friend && me.as_friend.status !== "REJECTED" && <FriendProgress me={me} />}
      {me.can_claim && <ClaimForm onClaimed={onChange} />}

      <p className="px-1 text-xs leading-relaxed text-fg-muted">
        Rewards are for real friends who practise. Each account can join with one code, only when it is new. Accounts made to
        collect rewards are removed and their Plus days taken back. Rewards may change or end; days already given stay.
      </p>
    </div>
  );
}

function FriendProgress({ me }: { me: ReferralMe }) {
  const f = me.as_friend!;
  const r = me.rules;
  if (f.status === "QUALIFIED") {
    return (
      <Card className="p-6">
        <h2 className="font-medium">You joined with a friend&rsquo;s invite</h2>
        <p className="mt-2 text-sm text-fg-muted">Done: you both got your Tabby Plus days.</p>
      </Card>
    );
  }
  const q = Math.min(f.attempts, r.min_attempts);
  const d = Math.min(f.active_days, r.min_active_days);
  return (
    <Card className="p-6">
      <h2 className="font-medium">You joined with a friend&rsquo;s invite</h2>
      <p className="mt-2 text-sm text-fg-muted">
        Answer {r.min_attempts} questions {onDays(r.min_active_days)} and you both get {f.reward_days} days of Tabby Plus.
      </p>
      <p className="mt-3 text-sm tabular-nums">
        {q}/{r.min_attempts} questions · {d}/{r.min_active_days} {r.min_active_days === 1 ? "day" : "days"}
      </p>
      <Bar value={(q / r.min_attempts + d / r.min_active_days) / 2} className="mt-2" colorClass="bg-plus" label="Progress to the invite reward" />
    </Card>
  );
}

function ClaimForm({ onClaimed }: { onClaimed: (m: ReferralMe) => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Card className="p-6">
      <h2 className="font-medium">Got a code from a friend?</h2>
      <form
        className="mt-4 flex flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!code.trim()) return;
          setBusy(true);
          setError(null);
          const r = await claimReferral(code);
          setBusy(false);
          if (r.ok) onClaimed(r.me);
          else setError(REFUSAL_COPY[r.reason]);
        }}
      >
        <label className="flex-1 text-sm">
          <span className="text-fg-muted">Friend&rsquo;s code</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.slice(0, 24))}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="K7Q2MX"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "claim-error" : undefined}
            className="mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-bg px-3 font-mono uppercase tracking-widest outline-none focus:border-fg"
          />
        </label>
        <Button type="submit" variant="secondary" disabled={busy || !code.trim()}>
          {busy ? "Checking…" : "Use code"}
        </Button>
      </form>
      {error && (
        <p id="claim-error" role="alert" className="mt-3 text-sm text-bad">
          {error}
        </p>
      )}
    </Card>
  );
}
