import type { BillingMe } from "@projectx/contracts";

/** When a Free student's last Plus time ran out, or null if they never had any (refunded passes do not count). */
export function plusEndedAt(me: Pick<BillingMe, "tier" | "entitlements">, now: number = Date.now()): string | null {
  if (me.tier === "PLUS") return null;
  const past = me.entitlements.filter((e) => !e.revoked_at && Date.parse(e.ends_at) <= now).map((e) => e.ends_at);
  return past.sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
}
