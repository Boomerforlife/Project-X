/**
 * The one place that decides who may see promotional UI, and where.
 *
 *   visitor           sign-in prompts yes, Plus promotions yes
 *   signed-in free    sign-in prompts no,  Plus promotions yes
 *   Plus              neither
 *   not yet known     neither
 *
 * The tier is the server's answer (GET /entitlements), never a flag kept in the browser: an expired or refunded pass
 * reads FREE there.
 */
import type { Entitlements } from "@projectx/contracts";
import { pathAllowsAds, placementAllowed, type PlacementId } from "@/lib/ads/policy";
import type { AuthStatus } from "@/lib/session/store";

export type Audience = "unknown" | "anonymous" | "free" | "plus";

export function audienceOf({ authStatus, tier }: { authStatus: AuthStatus; tier: Entitlements["tier"] | null }): Audience {
  if (authStatus === "signedOut") return "anonymous";
  if (authStatus !== "ready" || tier === null) return "unknown";
  return tier === "PLUS" ? "plus" : "free";
}

/** Pages where no unprompted sign-in prompt appears: exams, study sessions, money, account, auth and legal. */
const NO_PROMPT = [
  "/cbt/",
  "/practice/session/",
  "/practice/new/",
  "/tests/",
  "/results/",
  "/plan/",
  "/login/",
  "/signup/",
  "/onboarding/",
  "/reset-password/",
  "/pricing/",
  "/pay/",
  "/billing/",
  "/account/",
  "/admin/",
  "/privacy/",
  "/terms/",
  "/refund-policy/",
  "/contact/",
  "/r/",
];

const withSlash = (p: string) => (p.endsWith("/") ? p : `${p}/`);

export function signinPathAllowed(path: string): boolean {
  const p = withSlash(path || "/");
  return !NO_PROMPT.some((b) => p.startsWith(b));
}

/** Where someone is sitting a paper or reading its result, or has just arrived by invitation. */
const NO_SIDES = ["/tests/", "/results/", "/r/"];

/**
 * The promotions down the sides and along the bottom: every page that may carry an ad, outside papers. A practice session
 * has them only when its player says it is in Learn mode (`studying`): a timed test never does.
 */
export function sideEligible(i: { audience: Audience; tier: Entitlements["tier"] | null; path: string; studying?: boolean }): boolean {
  if (i.audience !== "anonymous" && i.audience !== "free") return false;
  if (i.tier !== "FREE") return false;
  const p = withSlash(i.path || "/");
  if (p.startsWith("/practice/session/") && !i.studying) return false;
  return pathAllowsAds(p) && !NO_SIDES.some((b) => p.startsWith(b));
}

/**
 * A first-party promotion goes only where the ad policy already allows an ad (src/lib/ads/policy.ts), and never on a
 * result screen, which the policy still allows for AdSense.
 */
export function houseEligible(i: {
  audience: Audience;
  tier: Entitlements["tier"] | null;
  paymentsEnabled: boolean;
  placement: PlacementId;
  path: string;
}): boolean {
  if (i.audience !== "anonymous" && i.audience !== "free") return false;
  if (i.tier !== "FREE" || !i.paymentsEnabled) return false;
  if (i.placement === "results-bottom") return false;
  return placementAllowed(i.placement, i.path);
}
