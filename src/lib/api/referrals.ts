/**
 * Referrals ("invite a friend"), contracts in packages/contracts/src/dto/referrals.ts. Browser-only calls.
 * The API's `enabled` flag is the only switch: with it off the web shows no invite UI anywhere.
 */
import { z } from "zod";
import {
  AdminReferralsSchema,
  ReferralMeSchema,
  ReferralSweepResultSchema,
  type ReferralClaimRefusal,
  type ReferralMe,
} from "@projectx/contracts";
import { getToken } from "./auth";
import { apiEnabled } from "./env";
import { ApiError, isApiError } from "./errors";
import { apiFetch } from "./http";

async function authed<S extends z.ZodType>(path: string, opts: { schema: S; method?: "GET" | "POST"; body?: unknown }) {
  const token = await getToken();
  if (!token) throw new ApiError(401, "UNAUTHENTICATED", "Not signed in");
  return (await apiFetch(path, { ...opts, token, base: "browser", retry: opts.method && opts.method !== "GET" ? 0 : 2 })).data;
}

// One fetch per tab every few minutes is plenty for "is the feature on" (the header asks on every page).
const ENABLED_KEY = "tp_referrals_on";
const ENABLED_TTL_MS = 30 * 60_000;
let inflight: Promise<ReferralMe | null> | null = null;

function remember(me: ReferralMe | null) {
  try {
    if (me) sessionStorage.setItem(ENABLED_KEY, JSON.stringify({ on: me.enabled, at: Date.now() }));
  } catch {
    /* private mode */
  }
}

/** The student's referral state; also settles their pending referrals on the server. Null when it cannot load. */
export async function referralMe(): Promise<ReferralMe | null> {
  if (!apiEnabled()) return null;
  inflight ??= authed("/referrals/me", { schema: ReferralMeSchema })
    .then((m) => {
      remember(m);
      return m;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Cached "is the invite feature on" for the header menu. Never throws. */
export async function referralsEnabled(): Promise<boolean> {
  if (!apiEnabled()) return false;
  try {
    const raw = sessionStorage.getItem(ENABLED_KEY);
    if (raw) {
      const v = JSON.parse(raw) as { on: boolean; at: number };
      if (Date.now() - v.at < ENABLED_TTL_MS) return v.on;
    }
  } catch {
    /* ignore */
  }
  return (await referralMe())?.enabled ?? false;
}

export type ClaimOutcome = { ok: true; me: ReferralMe } | { ok: false; reason: ReferralClaimRefusal | "NETWORK" | "OTHER"; message: string; final: boolean };

/** `final`: retrying the same code can never work (so a stored invite can be forgotten). */
export async function claimReferral(code: string): Promise<ClaimOutcome> {
  try {
    const me = await authed("/referrals/claim", { schema: ReferralMeSchema, method: "POST", body: { code } });
    remember(me);
    return { ok: true, me };
  } catch (e) {
    if (isApiError(e) && e.status >= 400 && e.status < 500 && e.status !== 429 && e.status !== 401) {
      const reason = (e.details as { reason?: ReferralClaimRefusal } | undefined)?.reason;
      return { ok: false, reason: reason ?? "OTHER", message: e.message, final: true };
    }
    return { ok: false, reason: "NETWORK", message: "Couldn't reach TabbyPrep. Check your connection and try again.", final: false };
  }
}

// ---- admin
export const adminReferrals = () => authed("/admin/referrals", { schema: AdminReferralsSchema });
export const rejectReferral = (id: string, reason: string) =>
  authed(`/admin/referrals/${encodeURIComponent(id)}/reject`, { schema: z.object({ ok: z.literal(true) }), method: "POST", body: { reason } });
export const sweepReferrals = () => authed("/admin/referrals/sweep", { schema: ReferralSweepResultSchema, method: "POST", body: {} });
