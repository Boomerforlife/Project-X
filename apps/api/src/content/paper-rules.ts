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
  ['neet-ug-2026-re-code-70', 'Partial paper (only the questions from a readable copy)'],
  // CUET UG papers with optional sections (NTA's key lists more questions than a candidate answers, e.g. 85 for
  // Mathematics and Computer Science, 140 for Performing Arts): the section choice is not modelled yet, so they would be
  // sat as one long paper. Their questions are ingested and keyed; list them once the section rule is implemented.
  ['cuet-ug-2025-05-13-shift-2-computer-science', 'Optional sections (85 questions in the key): section choice not modelled'],
  ['cuet-ug-2025-05-14-shift-1-mathematics', 'Optional sections (85 questions in the key): section choice not modelled'],
  ['cuet-ug-2025-06-03-shift-1-performing-arts', 'Optional sections (140 questions in the key): section choice not modelled'],
  ['cuet-ug-2026-05-19-shift-1-performing-arts', 'Optional sections (140 questions in the key): section choice not modelled'],
  ['cuet-ug-2026-05-20-shift-1-accountancy', 'More questions in the key (55) than the 50 answered: choice not modelled'],
  ['cuet-ug-2026-05-24-shift-1-computer-science', 'Optional sections (85 questions in the key): section choice not modelled'],
  ['cuet-ug-2026-05-24-shift-2-mathematics', 'Optional sections (85 questions in the key): section choice not modelled'],
]);

export function fullPaperSupported(slug: string): boolean {
  return !FULL_PAPER_UNSUPPORTED.has(slug);
}
