import { describe, expect, it, vi } from "vitest";

const chapter = (seg: string, name: string, questions: number) => ({ subject: { segment: seg }, chapter: { slug: `${seg}-${name}`, segment: name }, pattern_count: 3, question_count: questions });
const data = vi.hoisted(() => ({ getPredictedPapers: vi.fn(), getPatternIndex: vi.fn(), getChapterPatterns: vi.fn() }));
vi.mock("@/lib/data", () => data);
import { getAcceleratedHighlights } from "./accelerated-highlights";

describe("getAcceleratedHighlights", () => {
  it("shows the type asked in the most years, from each subject's busiest chapter, with gaps as zero", async () => {
    data.getPredictedPapers.mockResolvedValue([{ slug: "jee-main-2027-predicted-paper-02", plus: true }, { slug: "jee-main-2027-predicted-paper-01", plus: false }]);
    data.getPatternIndex.mockResolvedValue({ coverage: { questions: 90, years: [2024, 2025, 2026] }, chapters: [chapter("physics", "optics", 40), chapter("physics", "waves", 10), chapter("mathematics", "conics", 40)] });
    data.getChapterPatterns.mockImplementation(async (slug: string) =>
      slug === "physics-optics"
        ? { patterns: [{ title: "Lens", count: 3, years: [{ year: 2024, count: 1 }, { year: 2025, count: 1 }, { year: 2026, count: 1 }] }] }
        : { patterns: [{ title: "Tangents", count: 30, years: [{ year: 2025, count: 30 }] }] },
    );
    const h = await getAcceleratedHighlights();
    expect(h.repeated).toEqual({ title: "Lens", count: 3, perYear: [1, 1, 1] });
    expect(h).toMatchObject({ freePaperSlug: "jee-main-2027-predicted-paper-01", paperCount: 2, chapterCount: 3, patternCount: 9 });
    expect(data.getChapterPatterns).toHaveBeenCalledTimes(2);
  });
  it("survives an API that is down", async () => {
    for (const f of Object.values(data)) f.mockRejectedValue(new Error("down"));
    expect(await getAcceleratedHighlights()).toMatchObject({ repeated: null, freePaperSlug: null, chapterCount: 0 });
  });
});
