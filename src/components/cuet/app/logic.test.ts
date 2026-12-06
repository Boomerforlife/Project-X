import { describe, expect, it } from "vitest";
import {
  classifySubmitError,
  crossedWarning,
  formatClock,
  formatMarks,
  formatScore,
  fromResponse,
  isAnswered,
  isTypingElement,
  newUuid,
  optionIndexForKey,
  paletteCounts,
  paletteStatus,
  parseBackup,
  planSubmission,
  practiceKey,
  queueSummary,
  readPracticeParams,
  remainingMs,
  subjectSegment,
  toggleOption,
  toResponse,
  type SubmitQueue,
} from "./logic";

const single = { question_type: "SINGLE_MCQ" as const };
const multi = { question_type: "MULTI_MCQ" as const };
const num = { question_type: "NUMERICAL" as const };

describe("answers", () => {
  it("toggles single-correct options and clears on re-select", () => {
    const a = toggleOption(single, null, "x");
    expect(a).toEqual({ optionIds: ["x"] });
    expect(toggleOption(single, a, "y")).toEqual({ optionIds: ["y"] });
    expect(toggleOption(single, a, "x")).toBeNull();
  });
  it("toggles multi-correct options", () => {
    const a = toggleOption(multi, toggleOption(multi, null, "a"), "b");
    expect(a).toEqual({ optionIds: ["a", "b"] });
    expect(toggleOption(multi, a, "a")).toEqual({ optionIds: ["b"] });
  });
  it("builds API responses only for complete answers", () => {
    expect(toResponse(single, { optionIds: ["x"] })).toEqual({ type: "SINGLE_MCQ", option_id: "x" });
    expect(toResponse(multi, { optionIds: ["b", "a", "a"] })).toEqual({ type: "MULTI_MCQ", option_ids: ["a", "b"] });
    expect(toResponse(num, { value: " 12.5 " })).toEqual({ type: "NUMERICAL", value: "12.5" });
    expect(toResponse(num, { value: "1." })).toBeNull();
    expect(toResponse(single, null)).toBeNull();
    expect(toResponse(single, { optionIds: [] })).toBeNull();
    expect(isAnswered({ value: "-3" })).toBe(true);
  });
  it("round-trips responses", () => {
    expect(fromResponse({ type: "SINGLE_MCQ", option_id: "q" })).toEqual({ optionIds: ["q"] });
    expect(fromResponse({ type: "NUMERICAL", value: "2" })).toEqual({ value: "2" });
  });
});

describe("keyboard", () => {
  it("maps 1-5 and A-E to option indexes", () => {
    expect(optionIndexForKey("1")).toBe(0);
    expect(optionIndexForKey("4")).toBe(3);
    expect(optionIndexForKey("c")).toBe(2);
    expect(optionIndexForKey("E")).toBe(4);
    expect(optionIndexForKey("6")).toBeNull();
    expect(optionIndexForKey("Enter")).toBeNull();
  });
  it("detects typing targets", () => {
    expect(isTypingElement({ tagName: "input" })).toBe(true);
    expect(isTypingElement({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(isTypingElement({ tagName: "BUTTON" })).toBe(false);
    expect(isTypingElement(null)).toBe(false);
  });
});

describe("marks", () => {
  it("formats marks with a real minus sign", () => {
    expect(formatMarks("5")).toBe("+5");
    expect(formatMarks("-1.00")).toBe("−1");
    expect(formatMarks("0")).toBe("0");
    expect(formatScore(-3)).toBe("−3");
    expect(formatScore(12.5)).toBe("12.5");
  });
});

describe("timer", () => {
  const start = "2026-12-05T10:00:00.000Z";
  const t0 = Date.parse(start);
  it("counts down from the server start", () => {
    expect(remainingMs(start, 3600, t0)).toBe(3_600_000);
    expect(remainingMs(start, 3600, t0 + 60_000)).toBe(3_540_000);
    expect(remainingMs(start, 3600, t0 + 4_000_000)).toBe(0);
  });
  it("never shows more than the limit when the device clock is behind", () => {
    expect(remainingMs(start, 3600, t0 - 120_000)).toBe(3_600_000);
  });
  it("falls back to the full limit for an unreadable start", () => {
    expect(remainingMs("nope", 60, t0)).toBe(60_000);
  });
  it("formats the clock, rounding up", () => {
    expect(formatClock(3_600_000)).toBe("1:00:00");
    expect(formatClock(59_001)).toBe("01:00");
    expect(formatClock(0)).toBe("00:00");
  });
  it("announces 10- and 1-minute warnings once, not after a reload", () => {
    expect(crossedWarning(null, 30_000)).toBeNull();
    expect(crossedWarning(600_500, 599_500)).toBe(600_000);
    expect(crossedWarning(599_500, 598_500)).toBeNull();
    expect(crossedWarning(60_200, 59_200)).toBe(60_000);
    // a long sleep that jumps past both thresholds reports the larger one
    expect(crossedWarning(700_000, 30_000)).toBe(600_000);
  });
});

describe("palette", () => {
  it("derives NTA-style statuses", () => {
    expect(paletteStatus({ visited: false, answered: false, marked: false })).toBe("not-visited");
    expect(paletteStatus({ visited: true, answered: false, marked: false })).toBe("not-answered");
    expect(paletteStatus({ visited: true, answered: true, marked: false })).toBe("answered");
    expect(paletteStatus({ visited: true, answered: false, marked: true })).toBe("marked");
    expect(paletteStatus({ visited: true, answered: true, marked: true })).toBe("answered-marked");
    // answering implies a visit even if the visit flag was lost
    expect(paletteStatus({ visited: false, answered: true, marked: false })).toBe("answered");
  });
  it("counts statuses", () => {
    const c = paletteCounts(["answered", "answered", "marked", "not-visited"]);
    expect(c.answered).toBe(2);
    expect(c.marked).toBe(1);
    expect(c["answered-marked"]).toBe(0);
  });
});

describe("submission queue", () => {
  const qs = [
    { id: "q1", question_type: "SINGLE_MCQ" as const },
    { id: "q2", question_type: "SINGLE_MCQ" as const },
    { id: "q3", question_type: "SINGLE_MCQ" as const },
  ];
  let n = 0;
  const id = () => `id-${++n}`;

  it("queues only answered questions, each with its own id", () => {
    n = 0;
    const q = planSubmission(qs, { q1: { optionIds: ["a"] }, q3: { optionIds: ["c"] } }, null, id);
    expect(Object.keys(q)).toEqual(["q1", "q3"]);
    expect(q.q1).toMatchObject({ clientAttemptId: "id-1", status: "pending", response: { type: "SINGLE_MCQ", option_id: "a" } });
    expect(q.q3!.clientAttemptId).toBe("id-2");
  });
  it("keeps existing ids and statuses on retry (no double posting)", () => {
    n = 0;
    const first = planSubmission(qs, { q1: { optionIds: ["a"] }, q2: { optionIds: ["b"] } }, null, id);
    const afterPartial: SubmitQueue = { ...first, q1: { ...first.q1!, status: "done" } };
    const again = planSubmission(qs, { q1: { optionIds: ["a"] }, q2: { optionIds: ["b"] } }, afterPartial, id);
    expect(again.q1).toEqual(afterPartial.q1);
    expect(again.q2!.clientAttemptId).toBe(first.q2!.clientAttemptId);
    expect(n).toBe(2);
    expect(queueSummary(again)).toEqual({ total: 2, done: 1, pending: 1, rejected: 0 });
  });
  it("classifies errors", () => {
    expect(classifySubmitError({ status: 409, code: "ALREADY_ATTEMPTED" })).toBe("done");
    expect(classifySubmitError({ status: 409, code: "IDEMPOTENCY_CONFLICT" })).toBe("done");
    expect(classifySubmitError({ status: 409, code: "INVALID_STATE_TRANSITION" })).toBe("closed");
    expect(classifySubmitError({ status: 0, code: "NETWORK" })).toBe("retry");
    expect(classifySubmitError({ status: 503, code: "SERVICE_UNAVAILABLE" })).toBe("retry");
    expect(classifySubmitError({ status: 429, code: "RATE_LIMITED" })).toBe("retry");
    expect(classifySubmitError({ status: 401, code: "UNAUTHENTICATED" })).toBe("retry");
    expect(classifySubmitError({ status: 404, code: "NOT_FOUND" })).toBe("rejected");
    expect(classifySubmitError({ status: 400, code: "VALIDATION_ERROR" })).toBe("rejected");
    expect(classifySubmitError(null)).toBe("retry");
  });
});

describe("backup", () => {
  it("parses a valid backup and drops junk", () => {
    const raw = JSON.stringify({
      v: 1,
      sessionId: "s1",
      slug: "m",
      answers: { q1: { optionIds: ["a"] }, q2: { bad: true }, q3: { value: "2" } },
      marked: ["q1", 3],
      visited: ["q1"],
      current: 2,
      queue: { q1: { clientAttemptId: "c1", response: { type: "SINGLE_MCQ", option_id: "a" }, status: "done" }, q9: { status: "weird" } },
      savedAt: 5,
    });
    const b = parseBackup(raw, "s1")!;
    expect(Object.keys(b.answers)).toEqual(["q1", "q3"]);
    expect(b.marked).toEqual(["q1"]);
    expect(b.current).toBe(2);
    expect(Object.keys(b.queue!)).toEqual(["q1"]);
  });
  it("rejects another session's or corrupt backups", () => {
    expect(parseBackup(JSON.stringify({ v: 1, sessionId: "other" }), "s1")).toBeNull();
    expect(parseBackup("{not json", "s1")).toBeNull();
    expect(parseBackup(null, "s1")).toBeNull();
  });
});

describe("practice params", () => {
  const from = (o: Record<string, string>) => (k: string) => o[k] ?? null;
  it("validates and normalises", () => {
    const p = readPracticeParams(from({ subject: "physics", unit: "cuet-ug-physics-electrostatics", difficulty: "hard,easy,bogus,EASY" }));
    expect(p).toEqual({ subject: "physics", unit: "cuet-ug-physics-electrostatics", difficulty: ["EASY", "HARD"] });
    expect(readPracticeParams(from({ subject: "../etc", review: "mistakes" }))).toEqual({ review: "MISTAKES" });
  });
  it("gives one stable key per parameter set", () => {
    expect(practiceKey({ subject: "physics", difficulty: ["EASY"] })).toBe(practiceKey({ subject: "physics", difficulty: ["EASY"] }));
    expect(practiceKey({ subject: "physics" })).not.toBe(practiceKey({ subject: "physics", unit: "u" }));
    expect(practiceKey({ review: "BOOKMARKS" })).toBe("review:BOOKMARKS");
  });
  it("makes v4 uuids and subject segments", () => {
    expect(newUuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(subjectSegment("cuet-ug-physics")).toBe("physics");
    expect(subjectSegment("physics")).toBe("physics");
  });
});
