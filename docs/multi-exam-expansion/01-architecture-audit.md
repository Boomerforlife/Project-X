# 01: Existing architecture audit (as it relates to multi-exam and CAT)

Read-only audit of `main` at `88fac5d` (2026-12-05). File references are `path:line` from the audit reads. Nothing was changed.

## 1. System shape (unchanged facts)

```
Browser ─▶ tabbyprep.in (Firebase Hosting) ─▶ Cloud Run "projectx-web" (Next.js 16 App Router, src/)
        └─ Bearer JWT ─▶ Cloud Run "projectx-api" (Hono + @hono/zod-openapi, apps/api) ─▶ Supabase Postgres (Mumbai)
Operator CLIs (never in request path): packages/ai (Gemini/Claude prompts), workers/ (Python OCR, answer keys)
Shared wire contracts: packages/contracts (Zod) → committed openapi.json → src/lib/api/schemas.ts re-exports
```

The platform has one API deployable and one web deployable. It has no microservices, no Redis and no queue service: the job queue is a Postgres table. **This shape is right for a multi-exam platform at our scale and should not change.**

## 2. What is already exam-aware (good news)

| Area | Evidence | Verdict |
|---|---|---|
| Exams are rows, not an enum | `exams` table (`supabase/migrations/0003_taxonomy.sql:2-14`); seeds `JEE_MAIN` (active), `JEE_ADVANCED`, `NEET_UG` (inactive) | Reusable: add a `CAT` row |
| Subjects/chapters/topics hang off an exam | `subjects.exam_id`, `chapters`, `topics` (0003) | Reusable: VARC/DILR/QA become "subjects" |
| Questions carry `exam_id` | `questions` (0005:3-52) | Reusable |
| Papers carry `exam_id` | `exam_papers` (0004:21-36) | Reusable, but no duration/sections |
| Sessions and attempts carry `exam_id` | `practice_sessions` (0010:5-8); `attempts` filled by trigger | Reusable |
| One user, many exam targets | `user_exam_preferences` with one `is_primary` (0009:23-32) | Reusable: exactly the multi-exam account we want |
| Study plans per exam | unique active plan per `(user_id, exam_id)` (0024:24) | Reusable |
| Web routing by track | `(site)/[track]/…` gated by `isTrack()` / `TRACKS` (`src/lib/exams.ts:20-76`) | Reusable for student exams; CAT should **not** go through it (see 03) |
| Onboarding exam picker | data-driven from active exams (`src/components/app/Onboarding.tsx`, `src/lib/session/exams.ts`) | Reusable; class-level step is JEE/NEET-only |
| Design tokens are CSS variables | `src/app/globals.css:11` `:root`, Tailwind v4 `@theme inline` (`:88`) | A scoped `[data-brand="pro"]` token block is possible without touching JEE |
| Exam shell is mascot-free and ad-free | `src/app/(exam)/layout.tsx`, `ExamAdGuard` | Reusable guarantee |

## 3. What is single-exam or single-product today (the real work)

### 3.1 Billing and entitlements are global (critical)
- `billing_entitlements` has **no product column** (`0018_billing.sql`). `app_private.plus_until(user)` = `max(ends_at)` across all of the user's passes. `billing.service.plusUntil()` (`apps/api/src/billing/service.ts:147`) uses the same query.
- `grant()` (`service.ts:509`) stacks every new pass after the user's current access, whatever was bought. `revoke()` (`service.ts:530`) shifts *all* later passes earlier.
- `entitlements/policy.ts` has one `Tier = 'FREE' | 'PLUS'` and `PLUS = ALL_FEATURES`.
- Premium content is enforced by `viewerPlus()` → `billing.isPlus()` (`apps/api/src/problems/access.ts:12-19`), and by `access_tier='FREE'` SQL filters in `repositories/sql/store.ts:83,131,138,206`, `problems/service.ts:66,86,146,175` and `plans/service.ts:85,96,265,275`.
- **Consequence:** if a CAT plan were simply added to `billing_plans`, buying it would make the user JEE Plus. Buying JEE Plus would also unlock any CAT premium question. This must be fixed before any CAT product is sold. See 05 §4.
- Payments are **prepaid passes on one-time Razorpay Orders**, not recurring subscriptions. The signed, idempotent webhook is the only grant path; amounts are checked against the server price; promos and refunds are handled. This is sound and should be **extended, not replaced**.

### 3.2 Question model has no shared passage or set
- There is no passage, comprehension, group or set concept in migrations, API, contracts or web (both audits grepped). `question_families` (0022) groups template *variants*, not linked questions.
- Embedding a passage in each question's `structured_content` would duplicate it 4–6 times. It would also trip the dedupe trigram index, the `content_hash` and the family signature matching (similarity > 0.8 within a chapter, 0022), so siblings would be merged or flagged as duplicates.
- **CAT RC passages and DILR sets need a first-class `question_groups` table.**

### 3.3 Papers have no sections, durations or section locks
- `exam_papers` has no duration. Duration is a hard-coded map in `apps/api/src/services/catalog.ts:34`, defaulting to 180 min. Sections are *derived* from `questions.subject_id` counts (`catalog.ts:52-56`).
- Sessions have one global `time_limit_sec` (0015) and no server-side deadline enforcement in `services/practice.ts`.
- The web CBT (`src/components/cbt/CbtExam.tsx`, 640 lines) has one global countdown (`:235`) and free section tabs (`:414-432`).
- **CAT's 3 × 40-minute locked sections are a new build, and they must be enforced on the server** or mock percentiles are meaningless.

### 3.4 Hard-coded JEE defaults
- API: `plans/routes.ts:18`, `problems/routes.ts:20`, `plans/service.ts:370`, `jobs/pyq-official.ts:33`, `jobs/classify-chapters.ts:31,72`.
- Contracts: `dto/plans.ts:27`, `dto/problems.ts:45`. `subjects.code` CHECK is limited to PHYSICS…ZOOLOGY (`0003:20`), mirrored in `packages/contracts/src/enums.ts:114`.
- Web: `nav.ts`, `routes.ts:30,40`, `OnwardLinks.tsx:8-9`, `pricingNext.ts:14`, `PracticePlayer.tsx:59`, `NavLinks.tsx:28`, `QuestionList.tsx:20`, `site.ts:13-15`, `llms.txt/route.ts`, `ads/policy.ts:50-54`, `mascot/cameo-lines.ts:78`.
- Web contracts: `src/contracts/index.ts:15-18` has `ExamId = jee-main|jee-advanced|neet` and `SubjectId` limited to PCMB. `SUBJECT_STYLE` and `EXAMS` are exhaustive `Record<…>` types, so adding an id fails to compile until every map is filled. That is good, because it is a forcing function.
- AI pipeline: every prompt names JEE/NEET (`packages/ai/.../classify.v1.ts:13,16`, `solve.v1.ts:18`, …). Difficulty is calibrated "relative to JEE Main". `content/chapter-keywords.ts` is a JEE keyword classifier. The Python worker types sections as PHYSICS/CHEMISTRY/MATHEMATICS (`workers/src/pxw/common/models.py:14`).

### 3.5 Global per-user state
`daily_activity`, `streaks`, `goals` and `profiles.daily_goal_attempts` are per user, not per exam. `bookmarks` and `mistakes` have no `exam_id` and filter through a join to the question (`store.ts:417`). For CAT this is acceptable *if* CAT screens always filter by exam. CAT should not reuse the student streak/XP surface at all (see 03).

### 3.6 Admin and analytics
- `app_role` is `ADMIN | REVIEWER`, global (`0002`; `middleware/guards.ts:26-50`). No exam scoping.
- Admin metrics have some `by_exam` breakdowns (`admin-metrics/routes.ts:116-199`, `insights.ts:369-459`); traffic, ads, search and limits are global. The web admin (`src/components/admin/AdminSections.tsx`) has no exam filter.
- `analytics_daily` (0019) is keyed `(day, event, dim)` with one free `dim`, and has no exam/family dimension.

### 3.7 Performance hot spots for an exam filter
- `questions` has **no index leading with `exam_id`**: hot indexes lead with `chapter_id`, `subject_id` or `publication_status`.
- `attempts` has `exam_id` but no index on it. `practice_sessions` is indexed only `(user_id, started_at desc)`.
- At ~5,250 questions this does not matter. At CAT + JEE + NEET scale, public lists filtered by exam will need `(exam_id, publication_status, …)`.

## 4. Reuse map

| Component | Reuse as-is | Parameterise | New build for CAT |
|---|---|---|---|
| Auth (Supabase JWT, Google, email) | ✔ | brand-aware login screen | |
| Profiles, `user_exam_preferences` | ✔ | onboarding questions per family | |
| API framework, guards, rate limits, OpenAPI | ✔ | | |
| Razorpay order/webhook/refund/promo engine | ✔ (engine) | **product scope on plans + entitlements** | CAT products and plans |
| `/entitlements` | | exam/product-scoped response | |
| Taxonomy tables | ✔ | relax `subjects.code` CHECK | CAT topic tree seed |
| `questions`, grading (`packages/shared/src/answers.ts`) | ✔ (MCQ, NUMERICAL = TITA numeric) | | `question_groups` (passage/set) |
| Papers | | `duration_min`, `paper_kind` | `exam_paper_sections`, session section state, server deadlines |
| Practice sessions, attempts, idempotency | ✔ | exam filters on MISTAKES/BOOKMARKS modes | |
| Learning/Test practice player | ✔ for QA standalone | | split-pane passage/set renderer |
| CBT shell `(exam)/cbt` | layout and guarantees ✔ | | sectional-locked CBT component (composition, not edits to `CbtExam.tsx` core) |
| Results/analytics | basic score ✔ | | CAT mock analysis engine, percentile bands |
| SEO helpers (`lib/seo.ts`, `JsonLd`, `Breadcrumbs`) | ✔ | sitemap/llms/site copy per family | CAT landing and content templates |
| Design tokens/fonts | | | `[data-brand="pro"]` token set and fonts in a nested layout |
| Mascot, cameo, pixel font | ✔ (student only) | must be **absent** under `/cat` | |
| Ads (AdSense, ExamAdGuard) | ✔ (student only) | ad policy must exclude `/cat` | |
| Admin overview | ✔ shell | exam/family filter | scoped roles, CAT content tools |
| AI pipeline (jobs, ledger, verification) | ✔ engine | per-exam prompt variants (`.v2` or `cat.v1`) | CAT classify/difficulty prompts; no SymPy for VARC |
| Python workers | | | CAT extractor only if licensed source PDFs exist |

## 5. Architecture dependency map

```
                         ┌───────────── packages/contracts (Zod, OpenAPI) ─────────────┐
                         │  enums (ExamCode, SubjectCode, QuestionType, FeatureKey)    │
                         │  DTOs (Question, Paper, Session, Entitlements, Billing)      │
                         └──────┬───────────────────────────────┬─────────────────────┘
                                │                               │
        web (src/)              ▼                               ▼          apps/api
 ┌─────────────────────────────────────┐        ┌──────────────────────────────────────────┐
 │ lib/exams.ts TRACKS ─▶ (site)/[track]│        │ routes/define + guards (user/admin/rev.) │
 │ lib/api/* adapters ◀─ schemas.ts     │  HTTP  │ entitlements/policy ◀─ billing/service   │◀─ Razorpay webhook
 │ AdsProvider.useEntitlements() ───────┼───────▶│ problems/access.viewerPlus ─▶ isPlus     │
 │ PracticePlayer / CbtExam / Results   │        │ services/practice, catalog (PAPER_MINUTES)│
 │ globals.css tokens, mascot, ads      │        │ admin-metrics, analytics                 │
 └─────────────────────────────────────┘        └───────────────┬──────────────────────────┘
                                                                 ▼
                       Supabase Postgres: exams ─▶ subjects ─▶ chapters ─▶ topics
                                          questions(exam_id, access_tier, paper_id) ─▶ question_options/assets/solutions
                                          exam_papers ─▶ (derived sections)   practice_sessions ─▶ attempts (triggers score)
                                          billing_plans ─▶ billing_orders ─▶ billing_entitlements (GLOBAL) ─▶ plus_until()
                                          profiles, user_exam_preferences, streaks/goals (GLOBAL), analytics_daily
```

**Single points of coupling that CAT must route around:** `plus_until()` / `isPlus()`, `PAPER_MINUTES`, `subjects.code` CHECK, the JEE default exam constants, `TRACKS`, and `globals.css :root`.

## 6. Critical evaluation: is it scalable?

- **Data model: mostly yes.** Exam as a row with FK-scoped taxonomy is the correct normal form. Gaps are additive: groups, paper sections, product scope.
- **Entitlements: no.** A single global pass is fine for one product, but it is the main structural blocker for two product families.
- **Content pipeline: partly.** The job/ledger/verification engine is generic, but prompts, keyword classifiers and extractors are JEE-tuned. Each new exam needs its own prompt set and calibration; that is unavoidable and should be per-exam config, not branching code.
- **Web: yes, with discipline.** Route groups and CSS variables let a second brand live in the same app. The risk is leakage through global CSS, `TRACKS` and the root layout. Keep CAT in its own route group and nested layout.
- **Ops: watch connections.** CAT all-India mocks create synchronized load: hundreds of sessions starting at the same minute and autosaving every answer. Cloud Run scales. The Supabase transaction pooler and plan connection limits are the likely bottleneck. Load-test before the first scheduled mock.

## 7. Components that must NOT be changed for the CAT work

- Attempt triggers: `attempts_before_insert`, `attempts_after_insert`, `attempts_block_update`, `attempts_zz_paper_score` (0010, 0029). Add new triggers; do not edit these.
- `questions_before_write` taxonomy checks (0005) and the publication guard functions (0013, 0014).
- `gradeAttempt` in `packages/shared/src/answers.ts`. Extend only through new optional parameters.
- The RLS and grants model in 0012. New tables follow it: RLS on, no client grants, API service role only.
- Existing JEE slugs, `questions.slug` immutability, 0028 hidden "not-yet-tagged" chapters, `question_families` and its signature functions (0022).
- The idempotency mechanism (`client_attempt_id` + request hash).
- Razorpay webhook verification, amount check and "webhook is the only grant path" rule (`billing/service.ts` `handleWebhook` / `markPaid`).
- Student prices and plans (`plus_monthly` ₹59, `plus_quarterly` ₹149, `plus_annual` ₹499, `plus_launch` ₹29), the free full-paper quota, and rewarded-ad credits.
- Web: `globals.css` base layers and `:root` tokens, `layout.tsx` theme script, `components/theme/*`, mascot internals, `lib/api/http.ts`, `lib/session/store.ts`, `CbtExam.tsx` and `PracticePlayer.tsx` core logic, `(exam)/layout.tsx`, existing `[track]` pages, `lib/billing/*`, `AdsProvider` entitlement logic, and all existing tests and fixtures.
