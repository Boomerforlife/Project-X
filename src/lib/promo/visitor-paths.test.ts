import { describe, expect, it } from "vitest";
import { isSignupCardPath } from "./visitor-paths";

describe("isSignupCardPath", () => {
  it("allows calm browsing pages", () => {
    expect(isSignupCardPath("/")).toBe(true);
    expect(isSignupCardPath("/jee/")).toBe(true);
    expect(isSignupCardPath("/jee/physics/")).toBe(true);
    expect(isSignupCardPath("/jee/pyq/2025/")).toBe(true);
    expect(isSignupCardPath("/resources/")).toBe(true);
  });

  it("blocks the commercial, legal and auth pages", () => {
    for (const p of ["/pricing", "/pricing/", "/pay", "/pay/", "/privacy", "/terms", "/refund-policy", "/contact", "/login", "/login/", "/signup", "/signup/"]) {
      expect(isSignupCardPath(p), p).toBe(false);
    }
  });

  it("blocks question pages, which have their own sign-up prompt", () => {
    expect(isSignupCardPath("/jee/questions/some-slug/")).toBe(false);
    expect(isSignupCardPath("/neet/questions/some-slug/")).toBe(false);
  });

  it("does not block similar-looking paths", () => {
    expect(isSignupCardPath("/jee/questions")).toBe(true);
    expect(isSignupCardPath("/pricing-guide/")).toBe(true);
  });
});

describe("payment sub-pages", () => {
  it("never shows on a payment link or anything under a blocked page", () => {
    expect(isSignupCardPath("/pay/abc123/")).toBe(false);
    expect(isSignupCardPath("/pricing/plus/")).toBe(false);
    expect(isSignupCardPath("/payments-guide/")).toBe(true);
  });
});
