import { describe, expect, it } from "vitest";
import { isUndecided, recoveryLink } from "./recovery";

describe("recoveryLink", () => {
  it("reads the token from our own email link", () => {
    expect(recoveryLink("#token_hash=pkce_abc123&type=recovery")).toEqual({ kind: "token", tokenHash: "pkce_abc123" });
  });
  it("recognises Supabase's used or expired link", () => {
    expect(recoveryLink("#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid")).toEqual({ kind: "error" });
  });
  it("leaves a plain visit and a Supabase session link alone", () => {
    expect(recoveryLink("")).toEqual({ kind: "none" });
    expect(recoveryLink("#access_token=x&refresh_token=y&type=recovery")).toEqual({ kind: "none" });
    expect(recoveryLink("#token_hash=")).toEqual({ kind: "none" });
  });
});

describe("isUndecided", () => {
  it("keeps the link usable when the check never got an answer", () => {
    for (const s of [undefined, 0, 429, 500, 503]) expect(isUndecided(s)).toBe(true);
  });
  it("treats a refused token as a dead link", () => {
    for (const s of [400, 401, 403, 404, 422]) expect(isUndecided(s)).toBe(false);
  });
});
