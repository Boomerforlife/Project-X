# CUET UG

CUET UG (Common University Entrance Test, Undergraduate, conducted by NTA) on Tabby Prep. Built 2026-12-05 on branch `feat/cuet-ug`. CUET uses the same API, database, session engine, grading triggers and review pipeline as JEE. It adds a subject registry, versioned syllabi, a configurable test pattern, subject mock tests, subject selection, a CUET dashboard and a CUET admin section.

## 1. What is in the database

| Migration | Contents |
|---|---|
| `0034_cuet_ug.sql` | Schema only, additive. `subjects.code` CHECK relaxed from PCMB-only to a format check. Added `subjects.official_code`, `category` and `description`, and the `syllabus_versions`, `exam_test_configs`, `mock_tests`, `mock_test_questions` and `user_exam_subjects` tables. `practice_sessions.mock_test_id`. `product_family` on `exams`, `billing_plans` and `billing_entitlements` (default `STUDENT`). The `CUET_UG` exam row (`cuet-ug`, active). |
| `0035_cuet_ug_syllabus.sql` | **Generated** by `research/cuet/build-migration.mjs` from the research JSON in `research/cuet/`. Contains the 37 subjects, 270 units, 1,157 topics, one syllabus version per subject and the exam-wide 2026 test pattern. Idempotent. |

New tables follow 0012: RLS on, no client grants. The API reaches them only through the service role.

### Data provenance

Every subject, code, unit and topic was read from the **official NTA CUET UG 2026 documents**: the syllabus PDFs linked from <https://cuet.nta.nic.in/cuetug-2026-syllabus/> and the 2026 Information Bulletin. No coaching sites were used. Each `syllabus_versions` row stores its NTA PDF URL.

- **Subjects (37):** 13 languages (101–113), 23 domain subjects (301–326; 310, 311 and 317 do not exist) and the General Aptitude Test (501).
- **Pattern (bulletin §2.3, §12.1):**
  - 50 questions, all compulsory, 60 minutes.
  - +5 correct, −1 wrong, 0 unanswered.
  - Up to 5 subjects, languages and GAT included.
- **2027:** NTA had not published a 2027 syllabus or bulletin when this was checked on 2026-12-05. Every syllabus is stored as `CUET-UG-2026` with `target_year 2027`, so `is_provisional = true`. The site says "Based on the official CUET UG 2026 syllabus…", and admin shows a Provisional badge.
- **Caveats recorded in the JSON notes:**
  - Biology lists only Class XII units VI–X.
  - History lists themes without sub-topics.
  - Sanskrit topic transliteration is loose: check diacritics before relying on it.
  - The NTA list says "Information Practices"; the PDF says "Informatics Practices".
  - The GAT syllabus PDF adds "General Science and Environment Literacy", which the bulletin's summary omits.

**When NTA publishes the 2027 syllabus**, do one of the following:
- Import it per subject in admin (CUET → Syllabus import, label `CUET-UG-2027`, `official_year = target_year = 2027`).
- Or update the JSON, set `OFFICIAL_YEAR`/`TARGET_YEAR` in `build-migration.mjs`, regenerate, and ship a new migration.

Units missing from a new syllabus are set inactive, never deleted.

## 2. Content status

`content_status` is **computed by the API** from published questions. It is never stored or set by hand.

| Status | Rule |
|---|---|
| `NOT_STARTED` | 0 published |
| `IN_PROGRESS` | some published |
| `READY` | ≥ 150 published (3 × the 50-question pattern) **and** ≥ 1 published mock |

Today every subject is `NOT_STARTED`: there are **no CUET questions and no mocks**. The public pages say "Syllabus only" rather than implying a question bank.

## 3. Content workflow (admin → verified → live)

1. **Import** (ADMIN): `POST /admin/cuet/questions/import`, or the admin UI at `/admin/cuet/`.
   - Run with `dry_run: true` first.
   - Each item names a unit (and an optional topic) by segment, plus difficulty, stem, 2–5 options, the correct letter, explanation steps and origin.
   - Marks are copied from the test pattern (+5 / 1).
   - Duplicates (same stem and options within CUET) are skipped.
2. **What an import creates:** a `DRAFT` question with `verification_status = HUMAN_REVIEW_REQUIRED` and a `PENDING` solution version.
   - `AI_GENERATED` items keep `origin = AI_GENERATED` and solution provenance `AI_GENERATED`.
   - `PYQ` items need a year and a source that is `reuse_permitted` and approved; otherwise the import is refused. CUET PYQ labels are never invented. NTA's own past papers do not come through this import: they come through the ingestion pipeline (section 3a).
3. **Verify and publish** in the Review tab of `/admin/cuet/` (`?tab=review&subject=<segment>`), which calls the existing review endpoints:
   - Approve the solution version, which sets `HUMAN_VERIFIED`.
   - Then publish (ADMIN). The DB publication guard (0014) re-checks the key, solution, taxonomy and verification.
   - To fix a wrong key or explanation, create a corrected solution version and approve that one: approval copies its answer into the question's key.
4. **Mocks** (ADMIN): `POST /admin/cuet/mocks` creates a draft.
   - It auto-picks 50 published questions spread across units, or takes explicit ids.
   - A shorter mock keeps the pattern's pace (60 min / 50 questions, at least 5 minutes): a 10-question mock gets 12 minutes. Its stored instructions describe that mock, not the full paper.
   - A FREE mock takes FREE questions only.
   - Publishing needs every question published. Unpublishing any of its questions automatically takes the mock down.

## 3a. Past papers (NTA's own, ingested like JEE's)

NTA does not publish CUET question papers. Mirrors re-host candidates' NTA response sheets, each page a picture with no text layer. We use only unchanged NTA documents (source `NTA_MIRROR`, owner-approved 2026-11-18, `docs/CONTENT_SOURCES.md` section 3.1). Answers come only from NTA's official final keys (source `NTA`), matched by NTA question id. No personal data is kept: the extractor reads only the question metadata and NTA's question pictures, so any candidate details on a page are never read or stored.

1. **Extraction** (`workers/src/pxw/extraction/nta_cbt_scan.py`, layout `nta_cbt_scan`):
   - Strips the mirror's logo and watermark.
   - OCRs only the printed metadata lines (Question Number, Question Id, option ids, COMPREHENSION headers), with the question pictures masked out.
   - Crops NTA's own question picture (stem plus printed options) as the question content; options are "(1)" to "(4)" carrying NTA's option ids.
   - Keeps one language version per question id (English by OCR, else flagged `LANGUAGE_NOT_CONFIRMED`).
   - Shows a comprehension passage above each of its sub-questions.
2. **Keys** (`workers/src/pxw/answer_keys/cuet_final.py`, format `cuet_final` in `workers/manifests/answer-keys.manifest.json`): the 2024 CBT, 2025 and 2026 final keys. A key cell is an option id (2026) or a position 1 to 4 (2024, 2025). "Drop" or anything unreadable is `DROPPED`, never guessed. In 2024, rows that disagree across media are treated as dropped.
3. **Which papers** (`workers/scripts/cuet/survey.py`, then `build_manifest.py`): a downloaded paper is listed only when NTA's key identifies it: at least 90% of the question ids read from it belong to one key paper. A full survey also requires 90% of that key paper's questions to be read. A sampled survey (`SURVEY_PAGES=2`, a few ids per paper; the full OCR pass is too slow on a laptop) leaves completeness to step 6. Date, shift and subject come from the key, never from the mirror's file name. Each manifest entry carries `subject` (the `subjects.code`, used for `section_hint`) and `expected_questions` (the key paper's question count).
4. **2024 is left out.** Most 2024 papers let candidates attempt 40 of 50 questions in 45 minutes. Sessions follow the 2025+ pattern (50 questions, 60 minutes), so 2024 papers would be practised wrongly. Add them once that rule is modelled.
5. **Publishing:** the `pyq-official` job with `PYQ_EXAM=cuet-ug PYQ_PAPER_ONLY=true` publishes answer-only questions into each subject's hidden "Not yet tagged" chapter (migration 0036). Paper questions take the exam pattern's marks on insert (+5 / -1, `exam_test_configs`). Paper-only questions are left out of CUET subject counts, the difficulty mix and mock pools (`LISTED_Q` in `apps/api/src/cuet/service.ts`); they are served only as full papers.
6. **Completeness:** `exam_papers.expected_questions` (0036) holds NTA's count. `GET /public/papers` lists a paper only when every keyed question is published, at least 90% of its own questions are, and (when recorded) at least 90% of `expected_questions`. A copy that lost pages, or a paper identified wrongly (its questions would not take NTA's keys), is never offered as complete.
7. **Web:** a listed paper shows on `/cuet/past-papers/`, on its subject page and on `/exams/`, and runs as a timed `PYQ_PAPER` session at `/cbt/cuet/?paper=<slug>`.

A pilot draft file (30 AI-generated Physics questions, unverified) is at `research/cuet/pilot/physics-pilot.json`. It is shaped as an import request with `dry_run: true`. Nothing from it is in the database.

## 4. API (contracts: `packages/contracts/src/dto/cuet.ts`; code: `apps/api/src/cuet/`)

| Route | Access | Purpose |
|---|---|---|
| `GET /cuet` | public, cacheable | Pattern plus all subjects with syllabus ref, counts and status |
| `GET /cuet/subjects/{segment}` | optional | Units, topics, per-unit counts, mocks, difficulty counts |
| `GET /cuet/mocks?subject=` | optional | Published mocks (`locked` for premium without Plus) |
| `GET /me/cuet` | user | Dashboard: selected subjects and stats, recent sessions, weak units, one recommendation |
| `PUT /me/cuet/subjects` | user, RL_WRITE | Replace selection (max = pattern `max_subjects`, 5) |
| `POST /cuet/mocks/{slug}/sessions` | user, RL_WRITE | Start a mock. A test-mode practice session with the server-set time limit. Idempotent on `client_request_id`. 403 `PREMIUM_REQUIRED` |
| `GET /cuet/sessions/{id}/analysis` | user (own sessions) | CUET-marked score, correct/wrong/unanswered, by unit |
| `GET /admin/cuet`, `GET /admin/cuet/mocks` | reviewer | Metrics, completeness, per-subject status, mocks |
| `POST /admin/cuet/subjects`, `PATCH /admin/cuet/subjects/{segment}`, `POST …/syllabus`, `POST /admin/cuet/questions/import`, `POST /admin/cuet/mocks`, `POST /admin/cuet/mocks/{slug}/publish\|unpublish` | admin | Management. Every write goes to `audit_log` |

Practice uses the shared endpoints:
- `POST /practice/sessions` with `exam: "cuet-ug"`, `subject: "cuet-ug-<segment>"`, chapter/topic slugs, or mode `MISTAKES`/`BOOKMARKS`.
- `POST /practice/attempts` and `POST /practice/sessions/{id}/complete`.

The existing attempt triggers grade and score CUET answers from each question's `marks` / `negative_marks`.

## 5. Entitlements

- `product_family` separates the student pass from future professional products.
  - **Tabby Plus = the STUDENT family pass**, covering JEE, NEET and CUET.
  - `plus_until()`, `billing.plusUntil()`, pass stacking and refunds only count passes of the same family.
  - A future CAT/professional pass (`PROFESSIONAL`) can never unlock CUET, and the reverse. This is tested in `cuet.sql.test.ts`.
- **Prices are unchanged.** No CUET-specific plan was added: CUET premium (PREMIUM questions and mocks) is part of the existing Plus. If the owners want a CUET-only plan, it is a new `billing_plans` row in the STUDENT family. That would currently also unlock JEE/NEET Plus features, because entitlements are per family, not per exam. **This is an owner decision.**

## 6. Web

| Route | What it is |
|---|---|
| `/cuet/` | Landing: pattern, categories and subject explorer, progress island, CTA |
| `/cuet/{subject}/` | Syllabus units and topics, source, provisional note, mocks, practice CTA |
| `/cuet/syllabus/` | All syllabi with versions and NTA links |
| `/cuet/mock-tests/` | Published mocks (`noindex` while empty) |
| `/cuet/past-papers/` | NTA past papers by subject and year (`noindex` while empty) |
| `/dashboard/cuet/` | Student dashboard, subject selection (max 5), review of mistakes and bookmarks |
| `/practice/session/cuet/` | Learning-mode player (immediate feedback, solutions, bookmarks, shortcuts) |
| `/cbt/cuet/?mock=` | Timed mock in the exam shell. No mascot, no ads, no hints |
| `/cbt/cuet/?paper=` | Timed past paper (a `PYQ_PAPER` session) in the same shell. Full-paper allowances apply |
| `/results/cuet/?session=` | Score, CUET marking, by-unit analysis, review, retry as a new attempt |
| `/admin/cuet/` | Overview, subjects, syllabus import, question import, review (approve, fix key, publish), mocks |

**Indexing:** `/cuet/` and `/cuet/syllabus/` are indexed. A subject page is indexed once it has published questions or at least 4 syllabus units (`cuetSubjectIndexable` in `src/components/cuet/meta.ts`, also used by the sitemap). The 13 language pages share one 2-unit NTA syllabus, so they stay `noindex` until they have questions. `/cuet/mock-tests/` is indexed only once a mock is published. Private CUET routes are `noindex`.

The CUET player and mock are separate components (`src/components/cuet/`). The JEE `PracticePlayer`, `CbtExam` and session store are typed to JEE/NEET subjects and were not changed. CUET's Physics, Chemistry, Mathematics and Biology use the same subject segments as JEE/NEET, so the shared session store (`src/lib/session/store.ts`) now drops bookmarks, mistakes and recent sessions whose chapter belongs to an exam the JEE/NEET catalog does not serve (`examOfChapterSlug` in `src/lib/api/adapters/ids.ts`). Before this, CUET mistakes showed in the JEE Notebook filed under Physics. CUET mistakes and bookmarks are reviewed from the CUET dashboard.

## 7. Deploy (not done; needs the owners)

1. **Migration numbers:** check `origin/ownerBkamain` and open PRs for `0034`/`0035`/`0036` (main already has Owner B's `0033_paper_counted_blocks`). Another developer is working on NEET in parallel. Renumber before merging if needed; both files are self-contained.
2. Apply to prod with `supabase db push --dry-run`, then `--yes` (see the memory note on prod DB access). **Never** use the repo migrator against prod.
3. Deploy the API first, then the web (check Cloud Build tags and serving revisions first: parallel deploys happen).
4. Smoke checks:
   - `GET /api/v1/cuet` returns 37 subjects.
   - `/cuet/`, `/cuet/physics/` and `/cuet/syllabus/` render.
   - `/dashboard/cuet/` selection saves.
   - `/admin/cuet/` loads for an admin.
5. Search Console: submit the sitemap again after deploy.

## 8. Known gaps

- **No CUET questions or mocks yet.** This is the main gap, and a content and verification task, not a code one. The past-paper pipeline (section 3a) is built and tested locally; no paper has been ingested into production.
- **Mock timing is client-enforced.** The server sets and records the time limit, but answers are posted at submit, as in the JEE CBT. Server-held draft answers and deadline enforcement (see `docs/multi-exam-expansion/05-technical-architecture.md` §3.4) are needed before any ranked or percentile mock.
- **Per-exam API monitoring does not exist.** Use the System & API tab on `/admin/` and Cloud Run logs.
- **No CUET onboarding step.** Students reach CUET from `/cuet/`, the avatar menu or the Practice page.
- **Not reused for CUET:** JEE Main PYQs (different exam, Class XI content, much harder). Mapping selected Class XII questions would need a reviewed, per-question decision and must never relabel them as CUET questions.
