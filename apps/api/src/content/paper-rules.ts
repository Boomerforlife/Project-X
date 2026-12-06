/**
 * Papers whose exam rules the full-paper (CBT) scoring cannot apply yet. They are not listed as full papers and a
 * PYQ_PAPER session for them is refused; their questions stay available everywhere else (chapter practice, question
 * pages, search). Remove an entry once its rule is implemented.
 *
 * NEET (UG) 2021 to 2024 have a Section B of 15 questions per subject of which only the first 10 attempted count: that is
 * scored since migration 0033 (exam_papers.counted_blocks), so those complete papers are full papers. Only partial
 * papers stay here.
 */
export const FULL_PAPER_UNSUPPORTED: ReadonlyMap<string, string> = new Map([
  // NEET 2024 S4/R3 (archived, replaced by Q1) and the copies below are partial (questions transcribed from candidates'
  // marked copies), so none can be sat as a complete paper.
  ['neet-ug-2024-code-s4', 'Partial paper (only the questions from a readable copy)'],
  ['neet-ug-2024-code-r3', 'Partial paper (only the questions from a readable copy)'],
  // Candidates' marked copies, transcribed to text: only the readable questions, so never a complete paper.
  ['neet-ug-2022-code-s3', 'Partial paper (only the questions from a readable copy)'],
  ['neet-ug-2026-re-code-80', 'Partial paper (only the questions from a readable copy)'],
]);

export function fullPaperSupported(slug: string): boolean {
  return !FULL_PAPER_UNSUPPORTED.has(slug);
}
