/** Which ask led to this sign-in (`<arm>_<surface>`), kept for the tab so the new account can be counted against it. */
export const SOURCE_KEY = "tabby.promo.source";
export const STATE_KEY = "tabby.promo.signin";

/** With no prompt behind it, a new account is still counted against its experiment arm, so the arms can be compared. */
export function signupSource(storage?: Pick<Storage, "getItem">): string {
  try {
    const from = storage ?? window.sessionStorage;
    const asked = JSON.parse(from.getItem(SOURCE_KEY) ?? "null") as string | null;
    if (asked) return asked;
    const arm = (JSON.parse(from.getItem(STATE_KEY) ?? "null") as { arm?: string } | null)?.arm;
    return arm ? `${arm}_direct` : "direct";
  } catch {
    return "direct";
  }
}

/** Where a checkout started from: the `ref` the pricing page was opened with (house_mock_tests, ad, adblock…). */
const CHECKOUT_KEY = "tabby.promo.checkoutRef";

export function rememberCheckoutSource(ref: string | null) {
  if (!ref || !/^[a-z0-9_]{1,40}$/.test(ref)) return;
  try {
    window.sessionStorage.setItem(CHECKOUT_KEY, ref);
  } catch {
    /* counted as direct */
  }
}

export function checkoutSource(): string {
  try {
    return window.sessionStorage.getItem(CHECKOUT_KEY) ?? "direct";
  } catch {
    return "direct";
  }
}
