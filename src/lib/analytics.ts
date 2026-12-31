/**
 * Privacy-light product analytics. Events are aggregated server-side into daily counters
 * (`POST /analytics/events` -> analytics_daily): no user id, no IP, no cookies, no third-party script.
 * Only allow-listed event names and one short dimension (e.g. plan code) are accepted.
 * No-op in mock mode, during SSR, and when the browser asks not to be tracked.
 */
import { browserBaseUrl, apiEnabled } from "@/lib/api/env";
import { visitChannel } from "@/lib/channel";

export type AnalyticsEvent =
  | "signup_completed"
  | "session_started"
  | "session_completed"
  | "pricing_view"
  | "upgrade_prompt_shown"
  | "upgrade_prompt_clicked"
  | "checkout_start"
  | "checkout_submitted"
  | "checkout_dismissed"
  | "payment_confirmed"
  | "payment_link_created"
  | "visit"
  | "page_view"
  | "new_visitor"
  | "invite_shared"
  // Sign-in prompts (src/lib/promo): dim is `<arm>_<surface>`, e.g. standard_reminder_2.
  | "sign_in_prompt_eligible"
  | "sign_in_prompt_shown"
  | "sign_in_prompt_dismissed"
  | "sign_in_cta_clicked"
  | "sign_in_completed"
  | "promo_experiment_session"
  // A promotion was seen this session, and the visitor carried on afterwards (the gap is the abandonment).
  | "promo_seen_session"
  | "promo_continued"
  // Public question pages: dim is the experiment arm, or "member" when signed in.
  | "question_answered"
  // TabbyPrep's own Plus promotions: dim is `<campaign>_<placement>`. Checkout and purchase carry where they came from.
  | "house_ad_impression"
  | "house_ad_clicked"
  | "plus_checkout_started"
  | "plus_purchase_completed"
  // The visit's channel (src/lib/channel.ts), counted on arrival, at sign-up and at the start of a practice session.
  | "visit_source"
  | "signup_source"
  | "practice_source";

const queue: { event: AnalyticsEvent; dim?: string }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function optedOut(): boolean {
  try {
    const n = navigator as Navigator & { globalPrivacyControl?: boolean };
    return n.doNotTrack === "1" || n.globalPrivacyControl === true;
  } catch {
    return true;
  }
}

function flush() {
  timer = null;
  if (queue.length === 0) return;
  const body = JSON.stringify({ events: queue.splice(0, 20) });
  const url = `${browserBaseUrl()}/analytics/events`;
  try {
    if (!navigator.sendBeacon?.(url, new Blob([body], { type: "text/plain" }))) {
      void fetch(url, { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(() => undefined);
    }
  } catch {
    /* analytics must never break the page */
  }
}

export function track(event: AnalyticsEvent, props?: { plan?: string; mode?: string; context?: string }) {
  if (typeof window === "undefined" || !apiEnabled() || optedOut()) return;
  const dim = props?.plan ?? props?.mode ?? props?.context;
  queue.push(dim ? { event, dim: dim.slice(0, 40) } : { event });
  // Practice sessions are also counted by channel, so organic and AI traffic can be judged by what it does.
  // (signup_source is sent once per new account by completeOnboarding, which email and Google sign-ups both reach.)
  const source = event === "session_started" ? "practice_source" : null;
  const channel = source && visitChannel();
  if (source && channel) queue.push({ event: source, dim: channel });
  if (!timer) timer = setTimeout(flush, 1500);
  if (queue.length >= 20) flush();
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
}
