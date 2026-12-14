import { describe, expect, it } from "vitest";
import type { QuestionStats } from "./chapter-stats";
import { countIn, recentYears, type ChapterWeight } from "./weightage";

const stats = (years: [number, number][]) => ({ years: years.map(([year, total]) => ({ year, total, mcq: total, numerical: 0 })) }) as unknown as QuestionStats;
const row = (years: [number, number][]) => ({ stats: stats(years) }) as unknown as ChapterWeight;

describe("weightage", () => {
  it("takes the newest years that exist, not calendar years", () => {
    expect(recentYears([row([[2021, 1]]), row([[2026, 2], [2024, 1]])])).toEqual([2026, 2024]);
    expect(recentYears([])).toEqual([]);
  });

  it("counts only the given years", () => {
    expect(countIn(stats([[2026, 5], [2025, 3], [2020, 9]]), [2026, 2025])).toBe(8);
    expect(countIn(stats([]), [2026])).toBe(0);
  });
});
