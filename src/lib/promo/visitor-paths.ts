/** Paths where the visitor sign-up card must never appear: commercial, legal, auth, and question pages (own prompt). */
/** Each entry also blocks everything under it: payment links are /pay/<token>. */
const BLOCKED = ["/pricing", "/pay", "/billing", "/privacy", "/terms", "/refund-policy", "/contact", "/login", "/signup"];
const QUESTION_PAGE = /^\/(jee|neet)\/questions\//;

/** True when the sign-up card may be shown on this pathname (trailing slash ignored). */
export function isSignupCardPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (BLOCKED.some((p) => path === p || path.startsWith(`${p}/`))) return false;
  if (QUESTION_PAGE.test(pathname)) return false;
  return true;
}
