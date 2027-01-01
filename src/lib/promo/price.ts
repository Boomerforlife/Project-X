import type { BillingPlan } from "@projectx/contracts";
import { formatInr } from "@/lib/api/billing";

/** Null when nothing is on sale. A visitor sees the launch price when there is one: an account made now qualifies. */
export function priceLine(plans: readonly Pick<BillingPlan, "price_paise" | "launch_only">[], visitor: boolean): string | null {
  const low = (launch: boolean) => Math.min(...plans.filter((p) => p.launch_only === launch).map((p) => p.price_paise));
  const [usual, launch] = [low(false), low(true)];
  if (visitor && launch < usual) return `From ${formatInr(launch)} for new accounts.`;
  return Number.isFinite(usual) ? `From ${formatInr(usual)}. No auto-renewal.` : null;
}
