# Question transcription with Haiku sub-agents (Mathematics, Chemistry, Physics, 2026-11-28/29)

Published JEE Main PYQs are scanned images. Their `question_text` (and the image `alt` that fed the old "Text version"
box and SEO excerpts) was RapidOCR output: fractions, powers, chemical formulas, charges and arrows came out garbled.
All three subjects were re-transcribed from the images with Claude Haiku sub-agents and are live as text by default, with the
scan behind a "View original question" toggle (PR #70 added the web side and removed the "Text version" box).

| Subject | Live as text | Kept as scan | Notes |
|---|---|---|---|
| Mathematics | 1,527 of 1,536 published PYQs | 9 with graphs/figures | Section "Mathematics run" below |
| Chemistry | 1,607 of 1,614 (phase A + phase B) | 7 | Sections below |
| Physics | 1,605 of 1,606 published PYQs (339 show their diagram) | 1 (an option missing from the source paper) | Section "Physics run" below |

**Applied 2026-11-28 (owner's go-ahead).** Chemistry: the 1,351 accepted items are in the live database (rules below);
the raw outputs stay in the private `source-docs` bucket.

## Scope

- Published JEE Main Chemistry PYQs reachable through `GET /practice/questions?exam=jee-main&subject=jee-main-chemistry&origin=PYQ`: **1,380 questions** (955 single-correct MCQ, 425 numerical), 5,219 images.
- Not covered: ~234 paper-only Chemistry questions (hidden "Not yet tagged" chapter, not in the public list), drafts, JEE Advanced.

## Pipeline

1. **Export** (public API, no answers): stem and option image URLs, the current machine OCR, question type and chapter.
2. **Prepare**: images downscaled to 1,100 px wide (text stays legible, fewer image tokens), batches of 15 questions.
3. **Transcribe**: one Haiku sub-agent per batch with only Read/Write tools. It reads every stem and option image and
   writes one JSON line per question (format below). Instructions: transcribe exactly, never solve or choose an answer,
   drop the printed NTA header ("Orientation : Vertical / Correct Marks …"), describe structure-only drawings factually and
   flag them, mark unreadable parts instead of guessing.
4. **Validate** (script): every id present and in order; stem non-empty; no NTA header left; MCQ option labels match the
   question's options exactly; numericals have no options; confidence present. Then **flags** for human review: low
   confidence, `[unreadable]`, less than 50% word overlap with the old machine OCR (a hallucination guard; most of these
   are cases where the old OCR was garbage), or text that looks like it states an answer.
5. **Retry** missing or rejected items once, then hand the rest to review.

## Output format (one JSON object per line)

```json
{"id":"<question uuid>",
 "stem_text":"Unicode text: H₂SO₄, Fe³⁺, 10⁻³, →, ⇌, °C",
 "stem_latex":"Same text with formulas as inline LaTeX: $\\mathrm{H_2SO_4}$",
 "options":[{"label":"A","text":"...","latex":"..."}],
 "has_diagram":false,
 "diagram_description":"factual description of a drawn structure/graph/table, or empty",
 "confidence":"high|medium|low",
 "issues":["HEADER_IN_IMAGE","OPTION_STRUCTURE_ONLY","STRUCTURE_ONLY_STEM","TABLE","MATCH_THE_COLUMN","UNREADABLE_PART","IMAGE_MISSING"]}
```

## How it was applied: the PR #70 convention

PR #70 (live since web revision 00055) renders a transcribed question as **text by default** and keeps the scans behind a
"View original" toggle. A question counts as transcribed when its content holds image blocks captioned exactly
`Original question` (stem) or `Original option A`–`E` (`src/components/content/originals.ts`). Mapping for Chemistry:

- **Stem** (`questions.structured_content`): a text block from `stem_latex` (KaTeX renders the `$…$`), followed by the
  existing stem image block(s) with `caption: "Original question"`. `questions.question_text` ← `stem_text` (search, SEO
  excerpt, dedupe).
- **Options** (`question_options.content` / `content_text`): a text block from the option `latex` plus the original image
  with `caption: "Original option X"`; `content_text` ← option `text`.
- **Structure drawings stay images.** If an option is `OPTION_STRUCTURE_ONLY`, keep that option as its plain image (no
  "Original" caption, so it shows inline) and do not use the description as its text. If the stem is `STRUCTURE_ONLY_STEM`
  or `has_diagram`, keep the stem image visible inline (no caption) under the text, because the drawing carries part of the
  question.
- Only accepted items (validator passed, no flags). The 29 flagged items go to review first.
- Applied 2026-11-28 in 4 transactions of ≤350 (`apply-0N.sql` in the bucket's `apply/` folder, run by one-off
  `pyq-official` job executions). Before each write the old values went to `app_private.transcription_ledger`
  (batch `chem-2026-11-28`), and each question got an `audit_log` row (`question.transcription_applied`).
  Slug, `content_hash`, dedupe text, answers, status and sitemap flags were not touched. Only image-only stems/options
  were converted.
- Result: **974** questions text-by-default (+ "View original"); **377** keep the scan inline (structures, tables,
  match-the-column, medium confidence) and only got clean `question_text` and image `alt`; 2,284 options have text.
- **Rollback** (per question or all): `update public.questions q set structured_content = l.old_structured_content,
  question_text = l.old_question_text from app_private.transcription_ledger l where l.question_id = q.id and
  l.batch = 'chem-2026-11-28';` then restore each option's `content`/`content_text` from `l.old_options` by label.

## Results (Chemistry, 2026-11-28)

- 92 batches of 15, one Haiku sub-agent each (about 100k tokens and 2–3 minutes per batch); 1 question missed and re-run.
- **1,351 of 1,380 accepted** (97.9%): every check passed and nothing flagged. Confidence on accepted items: 1,273 high,
  78 medium. 156 accepted items have structure-only options (their option `text` is a description, see the apply rule).
- **29 flagged for review**: 15 low agreement with the old OCR (spot checks show these are mostly the old OCR being
  garbled, but they still need a look), 12 with an unreadable part, 10 low confidence, 1 matching the answer-leak pattern
  (it was the printed "the correct option is" wording). Lists are in `report.json`.
- Spot checks against the images: exact on plain-text stems and formulas (e.g. `[Fe(NH₃)₂(CN)₄]⁻`, `C₆H₁₂O₆`, unit
  corrections where the old OCR said `5 L` and the scan says `10 mL`). Structure descriptions are best-effort and are
  never used as option text.

**Files** (private bucket, not public): `gs://projectx-staging-a7k2-source-docs/ocr/chemistry/2026-11-28/`:
`accepted.jsonl`, `report.json`, `out/batch-*.jsonl` (raw), `manifest.json` (what was sent), `INSTRUCTIONS.md` (the
sub-agent prompt), `validate.mjs`, `broken_images.json`, `watermark_suspects.json`.

## Content defects found on the way

Three published 2025 Chemistry questions showed the source paper's **broken-image icon** (a 39×39 placeholder) as one
option:
- `the-number-of-species-from-the-following-that-are-involved-in-sp-d-jee-main-2025` (option C = 5)
- `match-the-list-i-with-list-ii-list-i-list-ii-complex-species-shape-magnetic-mome-jee-main-2025` (option C = A-IV, B-I, C-III, D-II)
- `the-correct-decreasing-order-of-spin-only-magnetic-moment-values-bm-of-jee-main-2025` (option D = Cu²⁺ > Cu⁺ > Cr²⁺ > Cr³⁺)

**Fixed 2026-11-28.** The icon is in the source PDF's English version, but the Hindi version of the same question on the
same page prints the missing option (same option id). The three questions are now text (stem, list table and all four
options) with the scan behind "View original"; the broken option crop is left out of "View original". Script:
`.claude/ocr/fix-chem3.cjs` (local), audit rows `question.transcribe_text` with the old content in `details.old`.

**Third-party watermark.** Some option images carry a light-blue "Prepp — Your Personal Exam Guide" watermark (a
commercial exam site), so those crops did not come from NTA's own paper. One of them
(`the-correct-order-of-the-following-compounds-showing-increasing-tendency-towards-jee-main-2021`, option B) also shows
all four options in one crop. A colour heuristic finds **36 Chemistry questions** with a watermark-like overlay
(`watermark_suspects.json`; it also catches the broken-image icons above, so treat it as a review list). Decide whether
those papers should be re-ingested from the official NTA PDF; this is a source/licence question as well as a quality one.

## Mathematics run (2026-11-28)

- **Scope:** all 1,536 published JEE Main Mathematics PYQs (2020, 2021, 2024, 2025, 2026), every one image-only.
  The 161 AI practice questions were already text.
- **Prepare:** the public API gave each question's stem and option images. They were joined into **one labelled image
  per question** (stem on top, dark "OPTION A–D" tags, a red "NUMBER nnnn" stamp), so a sub-agent opens one image per
  question instead of five. The stamp stops answers landing under the wrong question, which happened once in the pilot.
- **Transcribe:** 38 Haiku sub-agents, 40 questions each (about 70 s and 115k tokens per batch). Plain tagged-text output
  (`@@nnnn h|m|l`, `#S`, `#A`–`#D`, `#X`), so LaTeX needs no escaping.
- **Convert and check (script):** paragraphs, display maths and tables become content blocks; top-level `\frac` becomes
  `\dfrac` (readable size); lines split only by the printed line wrap are rejoined. Checks: KaTeX parses every formula,
  option count matches, no TeX outside `$…$`, no NTA header left, word overlap with the old OCR (a weak signal: the old
  OCR is the garbled part), self-reported confidence.
- **Results:** 1,407 passed every check; 113 more were flagged only for one unsure symbol or low overlap with the old OCR.
  A side-by-side audit of about 55 questions (original next to the rendered text) found every checked transcription
  exact, so those 113 were applied too. 9 questions with graphs or geometric figures stay as scans.
- **Seven broken crops fixed by hand from the source PDF:** 0952 and 0984 (option C is the paper's broken-image icon;
  the Hindi version on the same page prints it), 1058, 1197, 1479, 0744, 0759 (an option crop had captured other
  questions' text or several options). Options were read from the PDF page; the broken crop is left out of
  "View original".
- **Written:** `questions.structured_content` = text blocks + the old image block(s) captioned `Original question`;
  `question_text` = the rich text; each option = text block + its old image captioned `Original option X`,
  `content_text` = the option text. One transaction per question; anything not in the expected image-only state was
  skipped. Slug, answers, status and sitemap flags untouched.
- **Rollback:** every question has an `audit_log` row (`question.transcribe_text`, `details.source =
  'ocr-maths-2026-11-28'`) holding the previous content in `details.old` (the three Chemistry fixes above use the same
  source tag). `.claude/ocr/rollback.cjs <all|id,id> apply` restores from those rows.
- **Working files** (local, not in git): `.claude/ocr/` (brief, scripts, manifest, per-batch outputs, QC report, ledger).

## Open

- The 9 Mathematics figure questions: the Physics figure cropper (`figcrop.cjs`) can now give them text plus the drawing.
- 29 flagged Chemistry items and the 377 Chemistry questions that keep the scan inline.
- Papers mirrored from a third-party site carry a "Prepp" watermark (seen in Chemistry and in Mathematics, e.g. 1058):
  decide whether to re-ingest those papers from NTA's own PDFs.

## Phase B (2026-11-28 evening): full Chemistry coverage

- The 377 questions that had kept their scan were converted too, and 260 more were transcribed (234 paper-only plus the
  ones flagged in phase A; batches 101–118). Result: **1,607 of 1,614** published Chemistry PYQs render as text; 7 stay
  scan-only (unreadable parts or low confidence).
- Questions with a structure, graph or apparatus show the text, then the drawing inline (image caption
  `Figure from the paper`), plus the usual hidden `Original question` copy for "View original". Option drawings stay
  images. Tables and match-the-column lists render as line-by-line text.
- Applied in 5 transactions (`applyb-0N.sql` in the bucket's `applyb/` folder); ledger batch `chem-2026-11-28b`
  (old values for these questions, which for the 377 already had phase-A alt text; the phase-A ledger holds the scans'
  original state). 630 questions changed.
- Some paper-only questions are **Hindi-language** copies of the papers; they were transcribed in Devanagari as printed.
  Whether Hindi duplicates should be published at all is an open question.


## Physics run (2026-11-29)

- **Scope:** all 1,606 published JEE Main Physics PYQs, including the 40 paper-only ones in the hidden "Not yet tagged"
  chapter (the list and image URLs came straight from the database, because the public API hides paper-only questions).
- **Transcribe:** same pipeline as Mathematics (one labelled image per question, 41 Haiku batches of 40, tagged text).
  Physics additions to the brief: units in `\mathrm`, vectors, nuclear symbols, and diagrams are never described:
  the transcript holds a `[FIGURE: label]` line where each drawing sits.
- **Diagrams stay pictures.** `figcrop.cjs` splits the scan into whitespace-separated bands; a band taller than about 2.6
  text lines, plus the narrow label bands touching it, is a drawing. If the number of drawings found equals the number of
  `[FIGURE]` lines, each one is cropped (279 questions, 281 crops); otherwise the whole stem scan is shown in its place
  (60 questions, the stem's first line can then repeat inside the picture). Crops are new `question_assets` rows
  (kind `DIAGRAM`, `PUBLIC_ASSETS`, key `assets/<sha[0:2]>/<sha256>.png`) shown with caption `Figure from the paper`.
  Options that are drawings (27 questions) keep their own image, visible, with no "Original" caption.
- **QC:** 1,200 passed every check, 337 had diagrams, 69 were flagged. Audit: the low-overlap flags were false alarms (the old
  OCR is the garbled part), the "one unsure symbol" flags matched the printed paper. Fixed by hand: 0362 (an option crop
  had caught two other options) and five 2025 questions whose English option is the paper's broken-image icon
  (1238 A, 1285 A, 1334 B, 1358 D, 1373 C, read from the Hindi copy on the same PDF page; the broken crop is left out of
  "View original"). Truth-table options are real tables.
- **Not converted:** `an-infinitely-long-wire-has-uniform-linear-charge-density…-jee-main-2025` (local 1266): option C is
  the broken-image icon in both the English and Hindi copies, so it cannot be recovered and the question stays a scan.
- **Written:** 1,605 questions, one transaction each, `audit_log` action `question.transcribe_text`,
  `details.source = 'ocr-physics-2026-11-29'`, previous state in `details.old`. Rollback:
  `SOURCE=ocr-physics-2026-11-29 node rollback.cjs <all|ids> apply` (the crop asset rows stay; they are unreferenced after a rollback).
- **Working files** (local, not in git): `.claude/ocr/` (`phys-fetch.cjs`, `BRIEF-physics.md`, `figcrop.cjs`,
  `figplan.cjs`, `payload-phys.cjs`, `prep-assets.cjs`, `write-phys.cjs`, `purge.cjs`, `physics/`).

## Chemistry figures, Physics-style (2026-11-29)

Phase B had shown the **whole scan** as the figure for diagram questions, so the text appeared twice. Now Chemistry
follows the Physics convention:
- **Cropped drawings.** `figcrop.py` (bucket `ocr/chemistry/2026-11-28/fig/`) splits each stem scan into ink bands; a band
  taller than ~2.6 text lines is a drawing, and nearby label bands join it (spread-out labels such as "Side X  SPM  Side Y"),
  but question-text lines (start at the left margin, densely inked, only word-sized gaps) never do. **260 questions,
  279 crops**, new `question_assets` rows (kind `DIAGRAM`, `PUBLIC_ASSETS`, key `assets/<sha[0:2]>/<sha256>[-<id8>].png`),
  caption `Figure from the paper`, alt text from the transcription's diagram description. 48 questions where no clean
  drawing band was found keep the whole stem scan as the figure (as Physics does for 60).
- **No described drawings in the text.** The transcripts had bracketed descriptions ("[Reaction scheme: …]",
  "[benzene ring with …]") and "(see the figure)" placeholders. Lines that held a drawing are replaced by the figure at
  that point (a real lead-in sentence on the same line is kept); `question_text` (search, list excerpts) is cleaned the
  same way. 52 + 79 + 106 questions updated in three passes.
- Ledger batches: `chem-2026-11-29-fig`, `-fig2`, `-clean`, `-clean2`, `-relayout` (old `structured_content` and
  `question_text` per question). Pages were revalidated (`qslug-<slug>` tags) and the CDN purged.
- A list session started before a change keeps its own copy of the questions in the browser; a new session shows the
  current version.

## NEET (UG) 2020 and 2021 (2026-12-05)

The first NEET questions on the site: NEET 2020 (13 Sep, code E5, 180 questions) and NEET 2021 (code N2, 200), 380 in all.
- **Answers:** NTA's final keys, code-wise (2021 from neet.nta.nic.in, `2022021699.pdf`; 2020 from ntaneet.nic.in via the
  Internet Archive, "Final Answer Keys on which the Result Declared on 16.10.2020"), stored as `official_answer_keys`
  (source documents under `sources/NTA/2021/` and `sources/NTA_MIRROR/2020/`) and linked with
  `app_private.link_official_answer_keys`. Option (1)-(4) = label A-D; checked by hand on 2021 Q1.
- **Chapters:** seed `0006_chapters_neet_ug.sql` (NMC 2026 syllabus; older-syllabus chapters kept and labelled). A Biology
  question's subject follows its chapter (NCERT convention): NEET 2020 prints one Biology block, and NEET 2021's Zoology
  section also asks cell division and molecular biology. 42 low-confidence tags were reviewed and corrected by hand.
- **Transcription, chapter, difficulty, blind solve:** Claude Code subagents (sonnet) read each question crop and wrote
  text (KaTeX), options, figure region, chapter, difficulty and a worked solution **without the key**
  (`$CLAUDE_JOB_DIR/tmp/neet/INSTRUCTIONS.md`). Checked by a validator, a KaTeX render of all 1,266 maths segments, and a
  scan for shell backslash damage (44 damaged answers were redone). Figures: 12 cropped drawings (`question_assets`
  DIAGRAM, public bucket), 13 questions whose options are drawings keep the printed question inline; every question keeps
  the scan behind "View original question". Ledger batch `neet-2026-12-05-text`; audit `question.transcribe_text`.
- **Publishing:** `pyq-official` (PYQ_STEP=publish, PYQ_EXAM=neet-ug) published all 380 answer-only; then 376 AI worked
  solutions whose blind answer equals NTA's key were attached (`question.attach_ai_solution`, note "automated check, not
  human-reviewed"). 4 disagreed and show the official answer only: 2020 Q22, Q103; 2021 Q8, Q46. The `neet-ug` exam was
  then activated.
- **Full paper since 2026-12-06:** Section B (first 10 attempted of 15 per subject) is scored by migration 0033
  (`exam_papers.counted_blocks`), so NEET 2021, 2023 and 2024 Q1 are full CBT papers. NEET 2019 and 2022 still need NTA's own booklets (only re-typed copies found); 2024 is partial (below).

## NEET (UG) 2023 and 2025 (2026-12-05)

NEET 2023 (7 May, code E2, 200 questions) and NEET 2025 (4 May, code 45, 180), 380 more; 759 NEET questions published.
- **Source:** NTA's own printed booklets on the owner-approved mirror (cdn-images.prepp.in; NTA two-column layout,
  "<code>_English" footer). Manifest `workers/manifests/neet-2023-2025-nta-mirror.manifest.json`. The mirror's 2022 and
  2024 copies are re-typed and its 2026 copies are photos or candidate-marked, so they were not used.
- **Reading the scans:** these booklets have no text layer. `neet_booklet` OCRs them: the column rule is found in the
  image, and question markers come from the OCR'd margin numbers that form a rising sequence plus number-sized ink blobs
  in each column's number strip (OCR alone missed "66" and read "41" as "411"). 200 and 180 found, every OCR'd number
  agrees except two OCR misreads. 2023 Q136/Q138 were held as possible duplicates of 2021 Q140/Q116: Q136 differs (M
  phase, not S phase); Q138 is the same question set again, published as part of its paper with `NOINDEX`.
- **Answers:** NTA final keys (2023 `uploads/2023/06/2023061524.pdf`, all 48 codes; 2025 `uploads/2025/06/2025061450.pdf`,
  codes 45-48) via the Internet Archive, stored under `sources/NTA_MIRROR/<year>/`. NTA's 2023 legend: B = options 1 and
  3, E = 2 and 4, 5 = dropped. 2023 Q30 was dropped (unpublished, in review); 2023 Q142 and 2025 Q40, Q63 accept two
  options (any of them scores).
- **Transcription, chapter, difficulty, blind solve:** as for 2020/2021 (one Sonnet subagent at a time, 8 batches), with
  the full 29-chapter Chemistry list (the old `chapters.json` lacked the 9 older-syllabus chapters; batch 3 was re-tagged).
  Validator clean, 1,529 maths segments render, no backslash damage. Blind answers matched NTA's key on 368 of 379.
  27 cropped figures (5 regions corrected by eye), 19 questions whose options are drawings keep the printed question.
  Ledger batch `neet-2026-12-05b-text`.
- **Publishing:** 379 published answer-only (`pyq-official`), then 365 AI worked solutions attached where the blind answer
  equals the key (two-answer questions keep the official answer only). Slugs were regenerated from the transcribed text
  (`question.slug_regenerate`; old OCR slugs redirect). NEET 2025 is a full CBT paper; NEET 2023 (Section B) became one on
  2026-12-06 with migration 0033. Only partial copies stay in `apps/api/src/content/paper-rules.ts`.
- Working files: `$CLAUDE_JOB_DIR/tmp/neet2` (batches, outputs, apply SQL) and `tmp/neet/more` (booklets, keys, OCR cache).

## NEET (UG) 2024, partial (2026-12-05)

No clean copy of NTA's 2024 booklet was found. The only genuine ones are candidates' copies on an education site
(collegedunia, owner-approved 2026-12-05): code S4, a flat scan missing its last pages (about Q1-142), and code R3, phone
photos with duplicates and a rotated page. Both carry handwriting (ticks, working, stamps). Owner decision: use them as
**text only**.
- **Pages, not crops:** the booklets are registered (manifest `neet-2024-nta-booklet-scans.manifest.json`) but their
  PROCESS_DOCUMENT jobs were cancelled: marks confuse the margin markers. Sonnet subagents (one at a time) read whole page
  images and transcribed each question by its printed number, ignoring all handwriting. Left out: anything needing a
  drawing (31) or whose stem points at a figure, anything with a word, numeral or label obscured or crossed by pen, and
  questions not fully on the pages. Drawn structures rewritten "by interpretation" were dropped too.
- **Selection:** all usable S4 questions; R3 Botany only where S4 lacks the question (22 identical ones dropped); all
  usable R3 Zoology. Quality gate: a question goes in only when the blind answer equals NTA's key for its code (5 failed).
- **Answers:** NTA's revised final key of 26.07.2024 (exams.nta.ac.in/NEET, after the Supreme Court order), via the
  Internet Archive; one source document for both codes.
- **Result:** 155 questions (S4 108, R3 47), inserted directly as DRAFT rows (audit `question.import_page_transcription`,
  batch `neet-2026-12-05c-2024`), no scan or figure shown. Both papers are partial and have Section B, so they are held
  out of full-paper mode (`paper-rules.ts`). Working files: `$CLAUDE_JOB_DIR/tmp/neet3`.
- **Replaced 2026-12-06:** once NTA's clean 2024 booklet turned up (below), the 155 S4/R3 questions were archived and
  each slug redirected to its Q1 twin (audit `question.retire_replaced`).

## NEET (UG) 2024 code Q1, 2022 code S3, 2026 re-examination code 80 (2026-12-06)

Found with the owner's Chrome (Shiksha and collegedunia load their files with scripts; Allen and the Shiksha papers for
2019 and the 2026 re-exam sit behind a sign-up form, which was not filled in). Downloads approved by the owner.
- **NEET 2024, code Q1 (200):** NTA's own booklet as NTA released it (images.shiksha.com, clean 600-dpi scan).
  Registered by SQL (bucket upload + `source_documents` + `enqueue_pipeline_job`), extracted by `neet_booklet` (200
  found, no OCR disagreements), transcribed from crops, NTA revised final key (26.07.2024). 194 AI solutions.
  2 figure regions fixed by eye. Full CBT paper since migration 0033 (Section B scoring).
- **NEET 2022, code S3 (131 of 200):** candidate's marked copy (images.shiksha.com). **NEET 2026 re-examination, code 80
  (65 of 180):** candidate's marked copy (image-static.collegedunia.com; codes 50 and 60 there are skewed photos and a
  bilingual booklet). Both transcribed from page images like 2024 S4/R3: text only, scan never shown; left out when a
  drawing is needed, any printed word/numeral/option label is crossed by pen, or a drawn structure would need
  interpretation. Kept only where the blind answer equals NTA's final key (all did). Keys: NTA 2022 final key
  (`2022090743.pdf`; S3 Q91 reads "5" with no legend: no key, left out) and the 2026 re-exam final key
  (`20260716131467523.pdf`; Q2 dropped). Both papers are partial: held from full-paper mode.
- **Result:** NEET 1,155 published (2020 180, 2021 200, 2022 131, 2023 199, 2024 200, 2025 180, 2026 re-exam 65).
  Working files: `$CLAUDE_JOB_DIR/tmp/neet4` (marked copies) and `tmp/neet5` (2024 Q1, retirement).
- **Still missing:** NEET 2019 and 2026 re-exam (clean copies are behind a Shiksha sign-up form), the 2020 re-exam (no
  booklet found), and NEET 2026 of 3 May (no final key: the exam was held again).

## NEET (UG) 2026 re-examination, code 70 (2026-12-07)

- **Source:** a candidate's marked copy of NTA's code-70 booklet (image-static.collegedunia.com,
  `NEET_Re_Exam_2026_Question_Paper_5419e17….pdf`, 27 pages; found through the Internet Archive's index of that host;
  download approved by the owner). Same sitting as code 80, questions in a different order.
- **Method:** as code 80 (text only, scan never shown). Workers were given the 65 already-published code-80 questions
  and skipped them (65 matched exactly). Left out: figure questions, stems pointing at a figure, and four drawn
  structures rewritten in words (Q46, 58, 65, 90). Key: NTA's 2026 re-exam final key (`20260716131467523.pdf`, code 70;
  Q40 dropped, Q22 absent).
- **Result:** 81 published (every blind answer matched the key; 81 AI solutions). The sitting now has 146 of 180
  (code 80: 65, code 70: 81). Paper `neet-ug-2026-re-code-70` is held from full-paper mode (`paper-rules.ts`, PR #112).
  NEET total 1,236. Working files: `$CLAUDE_JOB_DIR/tmp/neet7` (`gen_c70.py`, `gen_solutions70.py`).
- **Checked and not usable (2026-12-07):** the 23 June 2024 NEET re-test (NTA's final key for codes A1-D1 is archived at
  exams.nta.ac.in/NEET/images/NEET_2024_RE_EXAM_KEY_30.06.2024.pdf, but the only paper found online is Aakash's re-typed
  "Questions & Answers", excluded); NEET 2019 (no NTA final key archived; Aakash's P1 "Question Paper" is likely
  re-typed and was not fetched).

## JEE Main additions of December 2026: 5,078 questions (2026-12-28)

The papers added in December 2026 (`docs/CONTENT_SOURCES.md` §3.2) went live as pictures. All 5,078 now show as text, and
no published JEE Main PYQ is picture-only any more.

| Year | Questions | Blind answer equals NTA's key |
|---|---|---|
| 2019 | 976 | 967 |
| 2020 | 526 | 515 |
| 2021 | 320 | 317 |
| 2022 | 1,882 | 1,860 |
| 2023 | 890 | 878 |
| 2024 to 2026 | 484 | 479 |
| **All** | **5,078** | **5,016 (98.8%)** |

- **Method:** Claude Sonnet sub-agents, at most about eight at a time, three batches of up to 45 questions each. Each read
  contact sheets of the stem and option pictures and wrote text (KaTeX), figure ranges, difficulty, a chapter where none
  was set, and a blind answer with short working. They were not given the key.
- **Checks before anything went live:** a format check with KaTeX rendering; the blind answer against NTA's key; every
  mismatch and flagged question looked at beside its picture; every cropped figure looked at (643 questions have one; another 121 have a table, typed as text).
- **Worked solutions** are attached only when the blind answer equals the key, inside the database too. A solution that
  doubts itself ("matches none of the options") is held back even if its letter matches. Where they differ, the
  official answer is shown with no worked solution.
- **Figures are uploaded and fetched back before the SQL is applied.** In the first group 14 questions briefly pointed at
  pictures that had not been uploaded.
- **Chapters:** topics no longer in the syllabus (polymers, metallurgy, surface chemistry, mathematical logic,
  communication systems and others) stay in the hidden "Not yet tagged" chapter and are practised through their papers.
- **Rollback:** the old content, text and options of every question are in `app_private.transcription_ledger`, batches
  `jee-pictures-2026-12-28-w0` to `-w31`.
- **Known gap:** 6 September 2020 Shift 1, "A sound source S is moving along a straight track": the stem says "see figure"
  but our picture has none. It can be answered without it.
