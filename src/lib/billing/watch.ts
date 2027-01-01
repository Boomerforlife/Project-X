/**
 * Asking our server about an order while a student waits. Each question is one small read by id, asked often at first and
 * then rarely, so a page left open costs next to nothing.
 */

/** How long after the start to ask the nth time (ms), or null to stop: every 5 s for a minute, every 15 s to 15 min. */
export function nextCheckMs(elapsedMs: number): number | null {
  if (elapsedMs < 60_000) return 5_000;
  if (elapsedMs < 15 * 60_000) return 15_000;
  return null;
}

/** Razorpay shows its own "payment successful" screen for a few seconds before it reports back: let it. */
export const GRACE_MS = 8_000;

/**
 * Calls `onPaid` once the server says the order is paid, `graceMs` later. Errors count as "not yet". Asks nothing while
 * the tab is hidden and straight away when it comes back (a UPI app opens over it). Returns a function that stops it.
 */
export function watchForPayment(isPaid: () => Promise<boolean>, onPaid: () => void, graceMs: number = GRACE_MS): () => void {
  const started = Date.now();
  let live = true;
  let asking = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const doc = typeof document === "undefined" ? null : document;

  const stop = () => {
    live = false;
    clearTimeout(timer);
    doc?.removeEventListener("visibilitychange", onShow);
  };
  const plan = () => {
    clearTimeout(timer);
    const ms = nextCheckMs(Date.now() - started);
    if (!live || doc?.visibilityState === "hidden") return;
    if (ms === null) return stop();
    timer = setTimeout(() => void ask(), ms);
  };
  const ask = async () => {
    if (asking || !live) return;
    asking = true;
    const paid = await isPaid().catch(() => false);
    asking = false;
    if (!live) return;
    if (!paid) return plan();
    doc?.removeEventListener("visibilitychange", onShow);
    timer = setTimeout(() => {
      if (!live) return;
      stop();
      onPaid();
    }, graceMs);
  };
  function onShow() {
    clearTimeout(timer);
    if (doc?.visibilityState === "visible") void ask();
  }

  doc?.addEventListener("visibilitychange", onShow);
  plan();
  return stop;
}
