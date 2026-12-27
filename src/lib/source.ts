import type { Source } from "@/contracts";
import { EXAMS } from "@/lib/exams";

/** "JEE Main 2026 (2 Apr 2026, Shift 1)" for a heading: the date never splits across two lines ("(2 / Apr 2026"). */
export function paperHeading(title: string): string {
  return title.replace(/(\d{1,2}) ([A-Z][a-z]{2,8}) (\d{4})/g, "$1\u00a0$2\u00a0$3").replace(/(Shift|Paper|Slot) (\d)/g, "$1\u00a0$2");
}

/**
 * Where a question comes from, as one short line shown with the question ("JEE Advanced 2025 Paper 1",
 * "JEE Main 2024 · April · Shift 2"). Prefers the official paper title the backend sends; never invents one.
 */
export function sourceLabel(src: Source): string {
  if (src.kind === "pyq") {
    if (src.paper) return src.paper;
    return [EXAMS[src.exam].name, src.year || null, src.session, src.shift != null ? `Shift ${src.shift}` : null]
      .filter((x) => x != null && x !== "")
      .join(" · ");
  }
  return src.kind === "original" ? "Practice question" : "Sample (development)";
}
