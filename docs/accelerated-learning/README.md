# Accelerated Learning

`/accelerated-learning/` (web), migration `0040_accelerated_learning.sql`, API `GET /patterns`, `GET /patterns/{chapter}` and
`GET /public/papers?kind=PREDICTED`. Three parts: predicted practice papers, the Most Repeated Question Notebook, and the
existing study plan (`/plan/`).

**This repository is public. Paid questions, answers and pattern notes are never committed.** The content files live in the
gitignored `.local/accelerated-learning/` on the machine that produced them: keep a private backup.

## Predicted papers

Six original papers for JEE Main 2027. Paper 01 is Free; the rest are Plus. Papers 04 to 06 (2026-12-27) follow the same steps; their chapter counts
bring all six together to the weights below.

| Step | What was done |
|---|---|
| Pattern | 75 questions, 180 minutes, 300 marks, 20 MCQ + 5 numerical a subject, +4/−1 for both, from the NTA JEE Main 2027 bulletin. Sources: `RESEARCH_EXAM_2027.md` |
| Evidence | Chapter counts for every session from June 2022 to January 2026 (95 shifts, about 8,100 questions; totals per shift checked against 30 or 25 a subject), counted from MathonGo's public chapter-wise lists, plus our own April 2026 papers. Only counts were kept, no question text. Weights: 2025 and 2026 1, 2024 0.5, 2022 and 2023 0.2. Largest-remainder allocation over the three papers together; `WEIGHTAGE.md` has the table |
| Difficulty | Easy/Medium/Hard per subject: Physics about 10/13/2, Chemistry 9/14/2, Mathematics 3/18/4. Taken from AI-estimated difficulty of recent papers, so it is an estimate |
| Writing | Original questions, AI-assisted. No past question is reused and none needs a figure |
| Checking | Structure, syllabus and TeX validator; overlap check against the PYQ library and between the papers; a separate solve of every question with the answer hidden. Only items where both answers agree are kept. One late replacement (Paper 01, Mathematics 12) was checked by direct computation instead of a second solver |
| Not done | No teacher or subject expert has reviewed them. Say "automated checks", never "verified" |

Known limits of the evidence: MathonGo files chapters slightly differently from the NTA syllabus (purification of organic compounds sits partly in
general organic chemistry), so a chapter can be one question out; figure-based questions are left out although real papers have them.

Wording rules: "predicted" describes the chapter mix. Never promise questions, topics, marks or ranks, and always show
`PREDICTED_DISCLAIMER`.

## Most Repeated Question Notebook

460 patterns in 53 chapters, grouped from 7,115 published JEE Main PYQs with official keys (2019 to 2026, with the 2022 and 2023 papers added on
2026-12-27; questions still filed under "not yet tagged" are left out). A pattern needs
at least three past questions. The whole notebook is Plus: without it the API sends each
pattern's title and counts only, and the loader stores every pattern as `PREMIUM`.

Grouping and notes are AI-assisted. In samples of 212 and 316 question-to-pattern links, 8 and 11 (about 4%) did not fit and were removed, so expect
a similar share of misplaced questions in the rest.

## Loading content

Order for a release: migration 0040, API, content, web. The older API does not know `paper_only`, so never load content before
the new API serves.

```bash
npm run build -w @projectx/api          # or: npx tsx apps/api/src/jobs/load-accelerated-learning.ts
DATABASE_URL=… CONTENT_DIR=.local/accelerated-learning node apps/api/dist/load-accelerated-learning.mjs    # dry run
DATABASE_URL=… CONTENT_DIR=.local/accelerated-learning DRY_RUN=false node apps/api/dist/load-accelerated-learning.mjs
```

A paper that already exists is left alone; a chapter's patterns are replaced. After loading, the web pages refresh within their
cache time (purge the `papers` and `patterns` tags to see them at once). To take a paper down, unpublish its questions (`publication_status`): a paper with
no published questions is not listed or started. Do not delete it, because students may hold attempts.

`src/content/predicted-coverage.ts` holds chapter counts for the paper pages (no questions). Update it when a paper changes.

## Adding a paper or another exam

Add a JSON file in `predicted/` with a slug containing `-predicted-paper-` (the web routes on it), repeat every checking step
above, regenerate the coverage file, and load. The tables are exam-neutral; the web pages list `jee-main` only.
