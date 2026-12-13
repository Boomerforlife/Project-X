/**
 * Editorial guides (served at /resources/[slug]/). Plain typed data, no CMS, no MDX dependency.
 * Rules: no invented statistics, credentials or exam rules. Anything that changes by year (dates, pattern, syllabus,
 * fees, eligibility) is either left to the official NTA / JoSAA sources, or stated only in a guide that names the year,
 * lists the official documents in `sources` and says when they were checked.
 */
export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "note"; text: string }
  | { type: "table"; caption: string; head: string[]; rows: string[][] }
  | { type: "link"; text: string; href: string; label: string };

export type GuideSection = {
  /** Used as the H2 and, via slugify, the in-page anchor. Question-style headings are encouraged where natural. */
  heading: string;
  /** 1-2 sentence direct answer shown first (quotable by search/answer engines). */
  answer?: string;
  blocks: GuideBlock[];
};

export type Guide = {
  slug: string;
  title: string;
  description: string;
  category: "Strategy" | "Physics" | "Chemistry" | "Mathematics" | "Practice" | "Exam basics";
  published: string; // ISO date
  updated: string; // ISO date
  readingMinutes: number;
  /** Short direct answer to the title's question, shown at the top. */
  summary: string;
  sections: GuideSection[];
  /** Internal links to practice pages, e.g. "/jee/physics/". */
  practiceLinks: { label: string; href: string }[];
  /** Slugs of related guides. */
  related: string[];
  /** Official documents the facts come from, for guides that state year-specific rules. `checked` is an ISO date. */
  sources?: { checked: string; items: { label: string; href: string }[] };
};
