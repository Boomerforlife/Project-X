import { describe, expect, it } from "vitest";
import type { DemoUser } from "@/lib/demo/types";
import { RELEASE, isReleaseDue } from "./release";

const user = (over: Partial<DemoUser>) => ({ name: "R", exam: "jee-main", onboarded: true, ...over }) as DemoUser;

describe("who sees What's new", () => {
  it("students from before this release, until they close it", () => {
    expect(isReleaseDue(user({ lastSeenRelease: null }))).toBe(true);
    expect(isReleaseDue(user({ lastSeenRelease: "2025-01" }))).toBe(true);
    expect(isReleaseDue(user({ lastSeenRelease: RELEASE.id }))).toBe(false);
  });
  it("not visitors, students still onboarding, or an API that cannot remember it", () => {
    expect(isReleaseDue(null)).toBe(false);
    expect(isReleaseDue(user({ onboarded: false, lastSeenRelease: null }))).toBe(false);
    expect(isReleaseDue(user({ lastSeenRelease: undefined }))).toBe(false);
  });
  it("the id is one the API accepts", () => {
    expect(RELEASE.id).toMatch(/^[a-z0-9.-]{1,40}$/);
  });
});
