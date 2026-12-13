import { afterEach, describe, expect, it, vi } from "vitest";
import { dismiss, isDismissed } from "./dismissal";

function fakeStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

afterEach(() => vi.unstubAllGlobals());

describe("card dismissal", () => {
  it("is not dismissed until the student closes it, then stays closed for good without a ttl", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    expect(isDismissed("k")).toBe(false);
    dismiss("k", 1_000);
    expect(isDismissed("k", undefined, 10 ** 12)).toBe(true);
  });

  it("comes back once the ttl has passed", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    dismiss("k", 1_000);
    expect(isDismissed("k", 500, 1_400)).toBe(true);
    expect(isDismissed("k", 500, 1_600)).toBe(false);
  });

  it("counts as dismissed when storage is blocked", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(isDismissed("k")).toBe(true);
    expect(() => dismiss("k")).not.toThrow();
  });
});
