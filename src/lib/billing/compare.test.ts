import { describe, expect, it } from "vitest";
import { DEMO_ENTITLEMENTS } from "@/lib/api/monetization";
import { compareGroups, plusHighlights, type CompareInput } from "./compare";

const base: CompareInput = { free: DEMO_ENTITLEMENTS, freeFullPapersPerMonth: 2, papersVisible: false, adsLive: false };
const rows = (i: CompareInput) => compareGroups(i).flatMap((g) => g.rows);
const feature = (i: CompareInput, name: string) => rows(i).find((r) => r.feature === name);

describe("pricing comparison (only what the server enforces and this build shows)", () => {
  it("takes free-tier numbers from the server's entitlements", () => {
    expect(feature(base, "Problem library versions")?.free.text).toBe("3 per problem");
  });

  it("sells study plans as Plus only, in three lengths", () => {
    expect(feature(base, "Study plan")?.free.kind).toBe("no");
    expect(feature(base, "Study plan")?.plus.text).toBe("1 week, 2 weeks or 1 month");
  });

  it("never sells full papers / CBT when the build hides them", () => {
    expect(feature(base, "Full previous-year papers")).toBeUndefined();
    expect(plusHighlights(compareGroups(base)).join(" ")).not.toMatch(/CBT|full paper/i);
    const on = feature({ ...base, papersVisible: true }, "Full previous-year papers");
    expect(on?.free).toEqual({ kind: "limited", text: "2 a month" });
    expect(on?.plus.text).toBe("Unlimited");
  });

  it("does not promise ad-free or solution extras until they are real", () => {
    expect(feature(base, "Ads")).toBeUndefined();
    expect(feature(base, "Solution extras")).toBeUndefined();
    expect(feature({ ...base, adsLive: true }, "Ads")?.plus.text).toBe("No ads");
    // A configured publisher makes Free ad-supported even before units go live.
    expect(feature({ ...base, adsPlanned: true }, "Ads")?.free.text).toBe("Ad-supported");
    expect(feature({ ...base, solutionExtras: true }, "Solution extras")?.free.kind).toBe("no");
  });

  it("drops capped rows when the server could not be reached, instead of guessing numbers", () => {
    const off = { ...base, free: null };
    expect(feature(off, "Problem library versions")).toBeUndefined();
    // The study plan row has no server numbers in it, so it stays.
    expect(feature(off, "Study plan")?.free.kind).toBe("no");
    expect(feature(off, "Practice questions")?.free.text).toBe("Unlimited");
  });

  it("leads the Plus card with the study plan and papers", () => {
    const h = plusHighlights(compareGroups({ ...base, papersVisible: true, adsLive: true }));
    expect(h[0]).toMatch(/study plan/);
    expect(h[1]).toMatch(/^Unlimited full papers/);
    expect(h.at(-1)).toMatch(/^No ads/);
  });

  it("sells the mistake notebook as Plus and keeps bookmarks free", () => {
    expect(feature(base, "Mistake notebook")?.free.kind).toBe("no");
    expect(feature(base, "Bookmarks and review list")?.free.kind).toBe("yes");
  });

  it("highlights only rows where Plus adds something", () => {
    const h = plusHighlights(compareGroups(base));
    expect(h).toContain("Every version of each library problem");
    expect(h).toContain("The full diagnostic report, chapter by chapter");
    for (const r of rows(base).filter((x) => x.highlight)) expect(r.free).not.toEqual(r.plus);
  });

  it("lists predicted papers and the pattern notebook only with published counts", () => {
    expect(feature({ ...base, papersVisible: true, predicted: { free: 0, total: 0 }, patterns: { total: 0 } }, "Predicted practice papers")).toBeUndefined();
    const i = { ...base, papersVisible: true, predicted: { free: 1, total: 3 }, patterns: { total: 457 } };
    expect(feature(i, "Predicted practice papers")?.free.text).toBe("1 of 3");
    expect(feature(i, "Most Repeated Question Notebook")?.free.text).toBe("Pattern names and counts");
  });
});
