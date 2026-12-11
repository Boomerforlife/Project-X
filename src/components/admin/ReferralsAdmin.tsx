"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminReferral, AdminReferrals } from "@projectx/contracts";
import { Button } from "@/components/ui/Button";
import { Card, Stat } from "@/components/ui/Primitives";
import { adminReferrals, rejectReferral, sweepReferrals } from "@/lib/api/referrals";
import { cn } from "@/lib/cn";
import { onDays } from "@/lib/referrals/pending";

/** Short account id for scanning the table; the full id is in the tooltip (use it with Grant / Revoke). */
function Acct({ id }: { id: string | null }) {
  if (!id) return <span className="text-fg-muted">(deleted account)</span>;
  return (
    <span title={id} className="font-mono">
      {id.slice(0, 8)}
    </span>
  );
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

/**
 * Admin → Referrals: totals, the busiest referrers (look here first for farming), the latest 100 referrals with the
 * friend's real practice, a sweep to settle pending ones now, and reject (revokes the Plus days it granted).
 */
export function ReferralsTab() {
  const [data, setData] = useState<AdminReferrals | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("Farmed account");

  const load = useCallback(() => {
    adminReferrals()
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load referrals"));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function sweep() {
    setBusy(true);
    try {
      const r = await sweepReferrals();
      setNote(`Checked ${r.checked} pending, ${r.qualified} qualified now.`);
      load();
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Sweep failed");
    } finally {
      setBusy(false);
    }
  }

  async function reject(r: AdminReferral, reason: string) {
    try {
      await rejectReferral(r.id, reason);
      setNote("Rejected. Any Plus days from it were revoked.");
      setRejecting(null);
      load();
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Reject failed");
    }
  }

  if (error)
    return (
      <Card className="border-bad/50 p-5 text-sm" role="alert">
        <p className="font-medium">Referrals could not load</p>
        <p className="mt-1 text-fg-muted">{error}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={load}>
          Retry
        </Button>
      </Card>
    );
  if (!data) return <p className="text-sm text-fg-muted">Loading referrals…</p>;
  const s = data.summary;
  const r = data.rules;

  return (
    <div className="space-y-6">
      <Card as="section" className="p-5 sm:p-6" aria-label="Referrals">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">Referrals {data.enabled ? "" : "(switched off)"}</h2>
            <p className="mt-1 max-w-3xl text-sm text-fg-muted">
              A friend qualifies after {r.min_attempts} answers {onDays(r.min_active_days)}; then the referrer gets {r.reward_days} days and the friend {r.friend_days}.
              Caps: {r.monthly_cap} rewarded friends a month, {r.yearly_days_cap} days a year per referrer. Codes work for {r.claim_window_days} days after sign-up.
              {!data.enabled && " Turn on with REFERRALS_ENABLED=true on the API."}
            </p>
          </div>
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => void sweep()}>
            {busy ? "Checking…" : "Check pending now"}
          </Button>
        </div>
        {note && (
          <p role="status" className="mb-4 text-sm">
            {note}
          </p>
        )}
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
          <Stat label="Codes made" value={s.codes} />
          <Stat label="Joined" value={s.joined} />
          <Stat label="Pending" value={s.pending} />
          <Stat label="Qualified" value={s.qualified} />
          <Stat label="Rejected" value={s.rejected} />
          <Stat label="Plus days given" value={s.days_granted} />
        </div>
      </Card>

      <Card as="section" className="p-5 sm:p-6" aria-label="Top referrers">
        <h2 className="font-display text-xl font-semibold">Top referrers</h2>
        <p className="mt-1 text-sm text-fg-muted">Many joins with few qualified, or joins that all practise the same minimum, are worth a look.</p>
        {data.top_referrers.length === 0 ? (
          <p className="mt-4 text-sm text-fg-muted">No referrals yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-fg-muted">
                <tr>
                  <th className="py-2 pr-4 font-normal">Referrer</th>
                  <th className="py-2 pr-4 text-right font-normal">Joined</th>
                  <th className="py-2 pr-4 text-right font-normal">Qualified</th>
                  <th className="py-2 text-right font-normal">Rejected</th>
                </tr>
              </thead>
              <tbody>
                {data.top_referrers.map((t) => (
                  <tr key={t.user_id} className="border-t border-line">
                    <td className="py-2 pr-4">
                      <Acct id={t.user_id} />
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{t.joined}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{t.qualified}</td>
                    <td className="py-2 text-right tabular-nums">{t.rejected}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card as="section" className="p-5 sm:p-6" aria-label="Latest referrals">
        <h2 className="font-display text-xl font-semibold">Latest referrals</h2>
        {data.recent.length === 0 ? (
          <p className="mt-4 text-sm text-fg-muted">No referrals yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-fg-muted">
                <tr>
                  <th className="py-2 pr-4 font-normal">Joined</th>
                  <th className="py-2 pr-4 font-normal">Referrer → friend</th>
                  <th className="py-2 pr-4 text-right font-normal">Friend practice</th>
                  <th className="py-2 pr-4 font-normal">Status</th>
                  <th className="py-2 font-normal">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((x) => (
                  <tr key={x.id} className="border-t border-line align-top">
                    <td className="whitespace-nowrap py-2 pr-4 text-fg-muted">{when(x.created_at)}</td>
                    <td className="py-2 pr-4">
                      <span className="block">
                        <Acct id={x.referrer_id} />
                      </span>
                      <span className="block text-fg-muted">
                        → <Acct id={x.referee_id} />
                      </span>
                      <span className="block font-mono text-xs text-fg-muted">{x.code}</span>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right tabular-nums">
                      {x.referee_attempts} q · {x.referee_active_days} d
                    </td>
                    <td className="py-2 pr-4">
                      <span className={cn("font-medium", x.status === "REJECTED" && "text-bad")}>{x.status.toLowerCase()}</span>
                      {x.referrer_reward === "CAPPED" && <span className="block text-xs text-fg-muted">referrer capped</span>}
                      {x.qualified_at && <span className="block text-xs text-fg-muted">{when(x.qualified_at)}</span>}
                      {x.reject_reason && <span className="block text-xs text-fg-muted">{x.reject_reason}</span>}
                    </td>
                    <td className="py-2 text-right">
                      {x.status !== "REJECTED" &&
                        (rejecting === x.id ? (
                          <form
                            className="flex flex-col items-end gap-1.5"
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (reason.trim().length >= 3) void reject(x, reason.trim());
                            }}
                          >
                            <label className="text-xs text-fg-muted">
                              Reason (audit log)
                              <input value={reason} onChange={(e) => setReason(e.target.value.slice(0, 200))} className="mt-1 block h-9 w-48 rounded-md border border-line-strong bg-bg px-2 text-sm text-fg" />
                            </label>
                            <span className="flex gap-1">
                              <Button type="button" variant="ghost" size="sm" onClick={() => setRejecting(null)}>
                                Cancel
                              </Button>
                              <Button type="submit" variant="secondary" size="sm" disabled={reason.trim().length < 3}>
                                Reject and revoke
                              </Button>
                            </span>
                          </form>
                        ) : (
                          <Button variant="ghost" size="sm" onClick={() => setRejecting(x.id)}>
                            Reject
                          </Button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
