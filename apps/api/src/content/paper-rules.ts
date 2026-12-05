/**
 * Papers whose exam rules the full-paper (CBT) scoring cannot apply yet. They are not listed as full papers and a
 * PYQ_PAPER session for them is refused; their questions stay available everywhere else (chapter practice, question
 * pages, search). Remove an entry once its rule is implemented.
 *
 * NEET (UG) 2021 to 2024: each subject has a Section B of 15 questions of which only 10 count (NTA evaluates the first
 * 10 attempted). Scoring all 15 would allow more than the real 720 marks, so these papers are held back until Section B
 * scoring exists (in the database score trigger and in the web results, like numerical_counted_per_subject).
 * NEET 2020 and 2025 onwards have no Section B (180 compulsory questions).
 */
export const FULL_PAPER_UNSUPPORTED: ReadonlyMap<string, string> = new Map([
  ['neet-ug-2021-code-n2', 'Section B (10 of 15 per subject) is not scored yet'],
  ['neet-ug-2023-code-e2', 'Section B (10 of 15 per subject) is not scored yet'],
  // NEET 2024: Section B too, and both are partial (questions transcribed from candidates' marked copies; S4 lacks its
  // last pages, R3 supplies only what S4 lacks), so neither can ever be sat as a complete paper.
  ['neet-ug-2024-code-s4', 'Partial paper (Section B not scored yet; only the questions from a readable copy)'],
  ['neet-ug-2024-code-r3', 'Partial paper (Section B not scored yet; only the questions from a readable copy)'],
  ['neet-ug-2024-code-q1', 'Section B (10 of 15 per subject) is not scored yet'],
  // Candidates' marked copies, transcribed to text: only the readable questions, so never a complete paper.
  ['neet-ug-2022-code-s3', 'Partial paper (Section B not scored yet; only the questions from a readable copy)'],
  ['neet-ug-2026-re-code-80', 'Partial paper (only the questions from a readable copy)'],
]);

export function fullPaperSupported(slug: string): boolean {
  return !FULL_PAPER_UNSUPPORTED.has(slug);
}
