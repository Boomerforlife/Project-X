import { beforeEach, describe, expect, it } from "vitest";
import { navItems } from "@/components/layout/nav";
import { TOUR_SEEN_KEY, TOUR_STEPS, clearReplayRequest, hasReplayRequest, isDashboardPath, markSeen, placeCard, requestReplay, shouldAutoStart } from "./steps";

function memory(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    length: 0,
  };
}

const blocked: Storage = {
  ...memory(),
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

describe("tour steps", () => {
  it("runs in the agreed order, with the account step last", () => {
    expect(TOUR_STEPS.map((s) => s.id)).toEqual(["welcome", "next-action", "nav-practice", "nav-pyqs", "nav-notebook", "nav-progress", "nav-leaderboard", "account"]);
    expect(TOUR_STEPS[0]!.target).toBeNull();
  });

  it("targets nav items that exist for JEE, NEET and CUET students", () => {
    const wanted = TOUR_STEPS.flatMap((s) => (s.target?.startsWith("nav-") ? [s.target] : []));
    for (const track of ["jee", "neet", "cuet"] as const) {
      const have = navItems("signedIn", { track }).map((n) => `nav-${n.id}`);
      for (const target of wanted) expect(have).toContain(target);
    }
  });
});

describe("auto-start", () => {
  it("starts once per browser", () => {
    const store = memory();
    expect(shouldAutoStart(store)).toBe(true);
    expect(markSeen(store)).toBe(true);
    expect(store.getItem(TOUR_SEEN_KEY)).not.toBeNull();
    expect(shouldAutoStart(store)).toBe(false);
  });

  it("never starts when storage is missing or blocked", () => {
    expect(shouldAutoStart(null)).toBe(false);
    expect(shouldAutoStart(blocked)).toBe(false);
    expect(markSeen(blocked)).toBe(false);
  });

  it("only counts the two dashboards", () => {
    expect(isDashboardPath("/dashboard/")).toBe(true);
    expect(isDashboardPath("/dashboard/cuet/")).toBe(true);
    expect(isDashboardPath("/dashboard")).toBe(true);
    expect(isDashboardPath("/progress/")).toBe(false);
  });
});

describe("replay request", () => {
  beforeEach(() => clearReplayRequest(null));

  it("is set until cleared, and ignores the seen flag", () => {
    const store = memory();
    markSeen(store);
    expect(hasReplayRequest(store)).toBe(false);
    requestReplay(store);
    expect(hasReplayRequest(store)).toBe(true);
    clearReplayRequest(store);
    expect(hasReplayRequest(store)).toBe(false);
  });

  it("still works in memory when storage is blocked", () => {
    requestReplay(blocked);
    expect(hasReplayRequest(blocked)).toBe(true);
    clearReplayRequest(blocked);
    expect(hasReplayRequest(blocked)).toBe(false);
  });
});

describe("card placement", () => {
  const card = { width: 336, height: 240 };
  const phone = { width: 360, height: 740 };
  const desktop = { width: 1280, height: 800 };

  it("centres the card when there is no target", () => {
    expect(placeCard(null, card, desktop)).toEqual({ top: 280, left: 472 });
  });

  it("goes below a target near the top and stays inside a narrow screen", () => {
    const pos = placeCard({ top: 8, left: 310, width: 48, height: 48 }, card, phone);
    expect(pos).toEqual({ top: 68, left: 12 });
  });

  it("goes above a target near the bottom", () => {
    const pos = placeCard({ top: 676, left: 0, width: 72, height: 64 }, card, phone);
    expect(pos).toEqual({ top: 424, left: 12 });
  });

  it("goes beside a tall target when there is no room above or below", () => {
    const pos = placeCard({ top: 100, left: 40, width: 500, height: 600 }, card, desktop);
    expect(pos).toEqual({ top: 100, left: 552 });
  });

  it("stays inside the viewport even when nothing fits", () => {
    const pos = placeCard({ top: 100, left: 0, width: 360, height: 600 }, card, phone);
    expect(pos.top).toBeGreaterThanOrEqual(12);
    expect(pos.top + card.height).toBeLessThanOrEqual(phone.height - 12);
    expect(pos.left).toBe(12);
  });
});
