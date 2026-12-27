import { expect, it } from "vitest";
import { chapterProgress } from "./chapter-progress";

const item = (chapter: string | null, done = false) => ({ subject: chapter ? ("physics" as const) : null, chapter, chapterName: chapter, completedAt: done ? "2026-12-27" : null });

it("counts tasks per chapter, under way first and finished last; tests without a chapter are left out", () => {
  const rows = chapterProgress([item("done", true), item("new"), item("half", true), item("half"), item(null)]);
  expect(rows.map((r) => [r.name, r.done, r.total])).toEqual([["half", 1, 2], ["new", 0, 1], ["done", 1, 1]]);
});
