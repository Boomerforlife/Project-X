import type { BillingMe } from "@projectx/contracts";
import { expect, it } from "vitest";
import { plusEndedAt } from "./ended";

const pass = (ends_at: string, revoked_at: string | null = null) => ({ ends_at, revoked_at }) as BillingMe["entitlements"][number];
const now = Date.parse("2027-01-02T00:00:00Z");

it("gives the last day of Plus a Free student had", () => {
  expect(plusEndedAt({ tier: "FREE", entitlements: [pass("2026-11-01T00:00:00Z"), pass("2026-12-30T00:00:00Z")] }, now)).toBe("2026-12-30T00:00:00Z");
});
it("stays silent for Plus, for a refunded pass and for someone who never had any", () => {
  expect(plusEndedAt({ tier: "PLUS", entitlements: [pass("2026-12-30T00:00:00Z")] }, now)).toBeNull();
  expect(plusEndedAt({ tier: "FREE", entitlements: [pass("2026-12-30T00:00:00Z", "2026-12-20T00:00:00Z")] }, now)).toBeNull();
  expect(plusEndedAt({ tier: "FREE", entitlements: [] }, now)).toBeNull();
});
