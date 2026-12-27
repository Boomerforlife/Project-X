import { describe, expect, it } from "vitest";
import { homeUpdates, updatesKey } from "./home-updates";

const live = { paperCount: 6, freePaperSlug: "jee-main-2027-predicted-paper-01", chapterCount: 53, patternCount: 460, questionCount: 7115, years: [], repeated: null };
const none = { ...live, paperCount: 0, freePaperSlug: null, patternCount: 0 };
const titles = (...a: Parameters<typeof homeUpdates>) => homeUpdates(...a).map((x) => x.title);

describe("homeUpdates", () => {
  it("shows Free and Plus the same news, with paid items marked for Free only", () => {
    expect(titles("FREE", "jee", live)).toEqual(["6 predicted papers", "Most repeated questions", "Study plan", "XP and leaderboard"]);
    expect(titles("PLUS", "jee", live)).toEqual(titles("FREE", "jee", live));
    expect(homeUpdates("FREE", "jee", live).filter((x) => x.plus).map((x) => x.title)).toEqual(["Most repeated questions", "Study plan"]);
    expect(homeUpdates("PLUS", "jee", live).some((x) => x.plus)).toBe(false);
  });
  it("sends a Free student to the paper that is free", () => {
    expect(homeUpdates("FREE", "jee", live)[0]!.href).toContain("paper-01");
    expect(homeUpdates("PLUS", "jee", live)[0]!.href).not.toContain("paper-01");
  });
  it("leaves out content that is not published, and JEE Main content for NEET and CUET", () => {
    expect(titles("PLUS", "jee", none)).toEqual(["Study plan", "XP and leaderboard"]);
    expect(titles("FREE", "neet", live)).toEqual(["Quicker practice", "Study plan", "XP and leaderboard"]);
    expect(titles("FREE", "cuet")).toEqual(["CUET past papers", "Study plan", "XP and leaderboard"]);
  });
  it("remembers a closed card separately for Free and Plus", () => {
    expect(updatesKey("FREE")).not.toBe(updatesKey("PLUS"));
  });
});
