import { describe, expect, it } from "vitest";
import { ALL_CAMEO_LINES, isCameoRouteAllowed, pickCameoLine } from "./cameo-lines";

describe("pickCameoLine", () => {
  it("never repeats the last line", () => {
    for (const last of ALL_CAMEO_LINES) {
      for (let i = 0; i < 20; i++) expect(pickCameoLine(last, () => i / 20)).not.toBe(last);
    }
  });
  it("handles a null or unknown last line", () => {
    expect(ALL_CAMEO_LINES).toContain(pickCameoLine(null, () => 0.999));
    expect(ALL_CAMEO_LINES).toContain(pickCameoLine("gone", () => 0));
  });
});

describe("isCameoRouteAllowed", () => {
  it.each([
    "/",
    "/dashboard/",
    "/jee/",
    "/jee/physics/",
    "/jee/physics/electrostatics/",
    "/jee/pyq/",
    "/jee/pyq/2025/",
    "/progress/",
    "/mistakes/",
    "/bookmarks/",
    "/review/",
    "/resources/",
    "/resources/some-guide/",
  ])("allows %s", (p) => expect(isCameoRouteAllowed(p)).toBe(true));
  it.each([
    "/practice/new/",
    "/practice/",
    "/tests/abc/",
    "/results/1/",
    "/plan/",
    "/pricing/",
    "/billing/",
    "/pay/x/",
    "/onboarding/",
    "/login/",
    "/signup/",
    "/admin/",
    "/jee/questions/some-slug/",
    "/jee/pyq/2025/shift-1/extra/",
    "/account/",
    null,
  ])("denies %s", (p) => expect(isCameoRouteAllowed(p)).toBe(false));
});
