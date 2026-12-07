import { describe, expect, it } from "vitest";
import { VISIT_GAP_MS, excluded, isBot, onPage, sectionOf, type Store } from "./visits";

function mem(): Store & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}

describe("visits", () => {
  it("maps paths to a fixed list of sections", () => {
    expect(sectionOf("/")).toBe("home");
    expect(sectionOf("/cuet/economics/")).toBe("cuet");
    expect(sectionOf("/study-plans/")).toBe("study_plans");
    expect(sectionOf("/some/odd/path")).toBe("other");
  });

  it("counts a visit on the first page, not on the next one, and again after 30 minutes away", () => {
    const s = mem();
    const t0 = 1_800_000_000_000;
    expect(onPage(s, t0)).toEqual({ visit: true, newVisitor: true });
    expect(onPage(s, t0 + 60_000)).toEqual({ visit: false, newVisitor: false });
    // 29 minutes after the last page: same visit.
    expect(onPage(s, t0 + 60_000 + VISIT_GAP_MS - 60_000)).toEqual({ visit: false, newVisitor: false });
    const later = t0 + 60_000 + VISIT_GAP_MS - 60_000 + VISIT_GAP_MS;
    expect(onPage(s, later)).toEqual({ visit: true, newVisitor: false });
  });

  it("counts every page as a visit when storage is blocked, without throwing", () => {
    const broken: Store = {
      get: () => {
        throw new Error("blocked");
      },
      set: () => {
        throw new Error("blocked");
      },
    };
    expect(onPage(broken, 1)).toEqual({ visit: true, newVisitor: true });
  });

  it("skips bots and admin pages", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)", false)).toBe(true);
    expect(isBot("Mozilla/5.0 (Windows NT 10.0) Chrome/130", true)).toBe(true);
    expect(isBot("Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile", false)).toBe(false);
    expect(excluded("/admin/")).toBe(true);
    expect(excluded("/admin/cuet/")).toBe(true);
    expect(excluded("/administer/")).toBe(false);
  });
});
