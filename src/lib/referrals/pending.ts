/**
 * The invite a visitor arrived with (/r/CODE sets it), kept in a first-party cookie until they have an account and the
 * app claims it. A cookie, not the URL: Google sign-in and e-mail confirmation both leave the site and come back
 * without our query string. Only the code is stored; nothing about the visitor.
 */
export const INVITE_COOKIE = "tp_invite";
export const INVITE_MAX_AGE_SEC = 30 * 24 * 3600;

/** What a student typed or the link carried ("k7q2-mx") to the stored form ("K7Q2MX"); null if it cannot be a code. */
export function cleanInviteCode(input: string | null | undefined): string | null {
  if (!input) return null;
  const c = input.toUpperCase().replace(/[\s-]/g, "");
  return /^[A-Z0-9]{6,12}$/.test(c) ? c : null;
}

export function readInvite(): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.split("; ").find((c) => c.startsWith(`${INVITE_COOKIE}=`));
  return cleanInviteCode(m ? decodeURIComponent(m.slice(INVITE_COOKIE.length + 1)) : null);
}

export function clearInvite(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${INVITE_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
}

/** The link a student shares. */
export function inviteUrl(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/r/${code}/`;
}

/** "on 2 different days" / "on any one day": the rule text for the friend's practice days. */
export function onDays(n: number): string {
  return n === 1 ? "on any day" : `on ${n} different days`;
}
