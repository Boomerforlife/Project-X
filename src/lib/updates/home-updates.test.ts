import { describe, expect, it } from "vitest";
import { homeUpdates, updatesKey } from "./home-updates";

const live = { paperCount: 3, freePaperSlug: "jee-main-2027-predicted-paper-01", chapterCount: 53, patternCount: 460, questionCount: 7115, years: [], repeated: null };
const none = { ...live, paperCount: 0, freePaperSlug: null, patternCount: 0 };
const titles = (...a: Parameters<typeof homeUpdates>) => homeUpdates(...a).map((x) => x.title);

describe("homeUpdates", () => {
  it("offers a Free student only what Free opens", () => {
    expect(titles("FREE", "jee", live)).toEqual(["A free predicted paper", "What keeps coming back", "XP and leaderboard"]);
  });
  it("lists the papers, question types and plan for Plus", () => {
    expect(titles("PLUS", "jee", live)).toEqual(["3 predicted papers", "Most repeated questions", "Study plan progress", "XP and leaderboard"]);
  });
  it("leaves out content that is not published, and JEE Main content for NEET", () => {
    expect(titles("PLUS", "jee", none)).toEqual(["Study plan progress", "XP and leaderboard"]);
    expect(titles("FREE", "neet", live)).toEqual(["Quicker practice", "XP and leaderboard"]);
  });
  it("remembers a closed card separately for Free and Plus", () => {
    expect(updatesKey("FREE")).not.toBe(updatesKey("PLUS"));
  });
});
