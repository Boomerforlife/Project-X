/**
 * What a password-reset link carries in its URL fragment (fragments never reach a server or its logs):
 * - `token`: our own email template's one-time token, still to be verified;
 * - `error`: Supabase's default link, already used or expired;
 * - `none`: no link, or Supabase's default link that worked (its client picks the session up by itself).
 */
export type RecoveryLink = { kind: "token"; tokenHash: string } | { kind: "error" } | { kind: "none" };

export function recoveryLink(hash: string): RecoveryLink {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const tokenHash = p.get("token_hash");
  if (tokenHash) return { kind: "token", tokenHash };
  return p.has("error") || p.has("error_code") ? { kind: "error" } : { kind: "none" };
}

/** True when a failed check says nothing about the link itself: no connection (no status or 0), too many tries, server trouble. */
export function isUndecided(status: number | undefined): boolean {
  return !status || status === 429 || status >= 500;
}
