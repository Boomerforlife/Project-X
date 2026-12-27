import { describe, expect, it } from "vitest";
import { PlusFeatureSchema } from "@projectx/contracts";
import { ApiError } from "@/lib/api/errors";
import { plusFeatureOf } from "./plus-feature";
import { UPGRADE_COPY } from "./upgrade-copy";

describe("Plus refusals", () => {
  const refusal = (details: unknown, status = 403) => new ApiError(status, "FORBIDDEN", "no", { details });
  it("reads the feature the API names", () => {
    expect(plusFeatureOf(refusal({ reason: "PREMIUM_REQUIRED", feature: "predicted_papers" }))).toBe("predicted_papers");
  });
  it("ignores every other error", () => {
    expect(plusFeatureOf(refusal({ reason: "ROLE", feature: "predicted_papers" }))).toBeNull();
    expect(plusFeatureOf(refusal({ reason: "PREMIUM_REQUIRED", feature: "unknown" }))).toBeNull();
    expect(plusFeatureOf(refusal(undefined))).toBeNull();
    expect(plusFeatureOf(new Error("x"))).toBeNull();
  });
  it("has upgrade words, and says what stays free, for every feature", () => {
    for (const f of PlusFeatureSchema.options) {
      expect(UPGRADE_COPY[f].benefits.length).toBeGreaterThan(0);
      expect(UPGRADE_COPY[f].free).toMatch(/free|open/i);
      expect(JSON.stringify(UPGRADE_COPY[f])).not.toMatch(/guarantee|will appear|leak/i);
    }
  });
});
