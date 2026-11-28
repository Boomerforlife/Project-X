# Question transcription with Haiku sub-agents (Chemistry run, 2026-11-28)

Published JEE Main PYQs are scanned images. Their `question_text` (and the image `alt` that feeds the "Text version"
and SEO excerpts) is RapidOCR output: chemical formulas, charges, arrows and structures come out garbled. This run
re-transcribes the **Chemistry** questions from the images with Claude Haiku sub-agents. Owner A runs the same idea for
**Physics**; this file is the shared format so both can be applied the same way.

**Production is unchanged.** Nothing below writes to the database or the public bucket. Outputs live in the private
`source-docs` bucket until both owners agree how to apply them.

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

## How it should be applied (proposal, not done)

The image stays the source of truth on the page. Text only improves what is read from it:
- `questions.question_text` ← `stem_text` (search, SEO excerpt, dedupe), and the stem image block's `alt` ← `stem_text`
  (the public "Text version").
- `question_options.content_text` ← option `text` **only when** the option is not `OPTION_STRUCTURE_ONLY` (a description
  of a drawing is fine as alt text, not as the option's text).
- `stem_latex` / option `latex` are kept for a later rich text version (KaTeX), not shown yet.
- Only accepted items (validator passed, no flags). Flagged items go to `/admin/questions/` review first.
- Must go through the API/worker publish path or a reviewed migration-style script with an audit row per question,
  never ad-hoc SQL, and must keep `content_hash`/dedupe rules intact.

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

Three published 2025 Chemistry questions show the source paper's **broken-image icon** (a 39×39 placeholder) as one
option, so students see a broken option:
- `the-number-of-species-from-the-following-that-are-involved-in-sp-d-jee-main-2025` (option C)
- `match-the-list-i-with-list-ii-list-i-list-ii-complex-species-shape-magnetic-mome-jee-main-2025` (option C)
- `the-correct-decreasing-order-of-spin-only-magnetic-moment-values-bm-of-jee-main-2025` (option D)

Fix: re-cut the option from the official PDF, or unpublish the three questions until it is fixed.

**Third-party watermark.** Some option images carry a light-blue "Prepp — Your Personal Exam Guide" watermark (a
commercial exam site), so those crops did not come from NTA's own paper. One of them
(`the-correct-order-of-the-following-compounds-showing-increasing-tendency-towards-jee-main-2021`, option B) also shows
all four options in one crop. A colour heuristic finds **36 Chemistry questions** with a watermark-like overlay
(`watermark_suspects.json`; it also catches the broken-image icons above, so treat it as a review list). Decide whether
those papers should be re-ingested from the official NTA PDF; this is a source/licence question as well as a quality one.
