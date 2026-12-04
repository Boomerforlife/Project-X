import { describe, expect, it } from "vitest";
import { REELS, publishedReels, reelLabel, reelQuestionHref, type Reel } from "./reels";

const reel = (number: number, publishedAt: string): Reel => ({
  number, title: `Reel ${number}`, subject: "Physics", chapter: "Kinematics", year: 2024,
  questionUrl: `/jee/questions/q-${number}/`, youtubeUrl: "https://www.youtube.com/shorts/abc", instagramUrl: null, publishedAt,
});

describe("reels", () => {
  it("parses the data file with unique numbers", () => {
    expect(REELS.length).toBeGreaterThan(0);
    expect(new Set(REELS.map((r) => r.number)).size).toBe(REELS.length);
  });

  it("hides scheduled reels and lists the rest newest first", () => {
    const list = [reel(1, "2026-12-01T18:00:00Z"), reel(2, "2026-12-01T18:00:00Z"), reel(3, "2026-12-02T13:30:00Z"), reel(4, "2026-12-03T13:30:00Z")];
    expect(publishedReels(new Date("2026-12-03T13:29:59Z"), list).map((r) => r.number)).toEqual([3, 2, 1]);
    expect(publishedReels(new Date("2026-12-03T13:30:00Z"), list).map((r) => r.number)).toEqual([4, 3, 2, 1]);
    expect(publishedReels(new Date("2026-11-30T00:00:00Z"), list)).toEqual([]);
  });

  it("formats labels and tags the question link", () => {
    expect(reelLabel(5)).toBe("#005");
    expect(reelQuestionHref(reel(5, "2026-12-01T18:00:00Z"))).toBe("/jee/questions/q-5/?utm_source=reels_page");
  });
});
