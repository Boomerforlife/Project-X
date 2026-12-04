import { describe, expect, it } from "vitest";
import { cuetSubjectIndexable } from "./meta";

describe("cuetSubjectIndexable (thin-content guard)", () => {
  it("keeps the shared 2-unit language syllabus pages out of the index until they have questions", () => {
    expect(cuetSubjectIndexable({ unit_count: 2, published_questions: 0 })).toBe(false);
    expect(cuetSubjectIndexable({ unit_count: 2, published_questions: 12 })).toBe(true);
  });
  it("indexes substantive syllabi, and never a subject with no syllabus", () => {
    expect(cuetSubjectIndexable({ unit_count: 12, published_questions: 0 })).toBe(true);
    expect(cuetSubjectIndexable({ unit_count: 4, published_questions: 0 })).toBe(true);
    expect(cuetSubjectIndexable({ unit_count: 0, published_questions: 5 })).toBe(false);
  });
});
