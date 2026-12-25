import { describe, expect, it } from "vitest";
import { isReleaseDue, RELEASE } from "./release";
import { earnedNote } from "./xp";

describe("earnedNote", () => {
  it("explains only what the number does not", () => {
    expect(earnedNote({ xp: 10, kind: "CORRECT", goalDay: false })).toBe("");
    expect(earnedNote({ xp: 35, kind: "FIXED", goalDay: true })).toBe("mistake fixed, includes +20 for 10 questions today");
    expect(earnedNote({ xp: 0, kind: null, goalDay: false })).toMatch(/^No XP/);
  });
});

describe("isReleaseDue", () => {
  it("is for onboarded accounts that have not seen this release", () => {
    expect(isReleaseDue({ onboarded: true, lastSeenRelease: null })).toBe(true);
    expect(isReleaseDue({ onboarded: true, lastSeenRelease: "2026-01" })).toBe(true);
    expect(isReleaseDue({ onboarded: true, lastSeenRelease: RELEASE.id })).toBe(false);
    expect(isReleaseDue({ onboarded: false, lastSeenRelease: null })).toBe(false);
    expect(isReleaseDue(null)).toBe(false);
  });
  it("stays quiet when the API cannot save that it was seen", () => {
    expect(isReleaseDue({ onboarded: true })).toBe(false);
  });
});
