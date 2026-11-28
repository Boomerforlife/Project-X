import { beforeEach, describe, expect, it } from "vitest";
import { POOLS, pickMessage, resetReassurance } from "./reassurance";

function fakeStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("pickMessage", () => {
  beforeEach(resetReassurance);

  it("does not repeat until the pool is exhausted", () => {
    const s = fakeStorage();
    const n = POOLS.diagnostic.length;
    const seen = Array.from({ length: n }, () => pickMessage("diagnostic", s));
    expect(new Set(seen).size).toBe(n);
  });

  it("never returns the same line twice in a row, across bag refills", () => {
    const s = fakeStorage();
    let prev = "";
    for (let i = 0; i < 200; i++) {
      const m = pickMessage("general", s);
      expect(m).not.toBe(prev);
      prev = m;
    }
  });

  it("works with no storage", () => {
    let prev = "";
    for (let i = 0; i < 60; i++) {
      const m = pickMessage("diagnostic", null);
      expect(POOLS.diagnostic).toContain(m);
      expect(m).not.toBe(prev);
      prev = m;
    }
  });

  it("survives a storage that throws", () => {
    const bad = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(POOLS.general).toContain(pickMessage("general", bad));
  });
});
