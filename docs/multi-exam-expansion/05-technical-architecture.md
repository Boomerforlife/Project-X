# 05: Multi-exam technical architecture, schema, entitlements, API, admin and security

**Design rule:** one API, one web app, one database. Everything is additive. Every existing JEE request path returns byte-identical results after Phase 1. No microservices.

DDL below is a **proposal for review**, not a migration to run. Numbering assumes the next free migration is `0033`; check with the other owner first, as 0016/0017 were coordinated.

## 1. Architecture overview

```
                         ┌──────────────── packages/contracts ────────────────┐
                         │ exams/<code>.ts  ExamConfig (typed, reviewed in PR) │
                         │ products.ts      ProductCode → exams, FeatureKeys   │
                         └───────┬────────────────────────────────┬───────────┘
 web (one Next.js app)           │                                │         apps/api (one Hono service)
 (site)/[track]/…  Student brand │                                │  access/resolve.ts  resolveExamAccess(user, exam)
 (pro)/cat/…       Pro brand ────┼── GET /entitlements?exam=cat ──▶  billing/* (product-scoped grant/revoke/stack)
 (exam)/cbt        neutral shell │   sessions/{id}/responses      ▶  sessions/sections (deadlines, finalisation)
                                  │                                │  admin/* + scope guard (exam-scoped roles)
                                  ▼                                ▼
                     Postgres: exams ─ subjects(VARC/DILR/QA) ─ chapters ─ topics
                               question_groups ─< questions          exam_papers(kind, duration) ─< exam_paper_sections
                               practice_sessions ─< session_sections, session_responses ─▶ attempts (existing triggers)
                               billing_products ─< billing_product_exams;  billing_plans.product_code;
                               billing_entitlements.product_code;  user_role_scopes
```

## 2. Exam configuration layer: config in code, registry in the DB

**Recommendation:** keep exam *rules* as typed config in `packages/contracts/src/exams/`. Keep exam *identity* and *content* in the DB (`exams` row, taxonomy, papers, per-paper overrides).

Why not a DB-driven configuration engine:
- With two developers and a handful of exams, rules change about once a year and must be reviewed, tested and shared with the web (TypeScript types).
- A DB config needs an editor UI, runtime validation and migration of live sessions. That is premature abstraction.
- Papers already carry per-paper overrides (0029 marking rules), and §3 extends that.

```ts
// packages/contracts/src/exams/types.ts (proposal)
export interface ExamConfig {
  code: 'JEE_MAIN' | 'NEET_UG' | 'CAT' /* | … */;
  family: 'STUDENT' | 'PROFESSIONAL';
  brand: 'student' | 'pro';                 // web token set + layout
  sections: { subjectCode: string; label: string; minutes: number | null }[];
  sectionPolicy: 'FREE_NAVIGATION' | 'LOCKED_SEQUENTIAL';
  questionTypes: QuestionType[];
  marking: Partial<Record<QuestionType, { correct: number; wrong: number; unanswered: 0 }>>;
  calculator: 'NONE' | 'BASIC' | 'SCIENTIFIC';
  practice: { learningMode: boolean; aiHints: boolean };
  analytics: { percentileMinPool: number | null; layers: ('scorecard'|'decisions'|'trends'|'plan')[] };
  products: ProductCode[];                   // which products can unlock this exam
}
// exams/cat.ts
export const CAT: ExamConfig = {
  code: 'CAT', family: 'PROFESSIONAL', brand: 'pro',
  sections: [{ subjectCode: 'VARC', label: 'Verbal Ability & Reading Comprehension', minutes: 40 },
             { subjectCode: 'DILR', label: 'Data Interpretation & Logical Reasoning', minutes: 40 },
             { subjectCode: 'QA',   label: 'Quantitative Ability', minutes: 40 }],
  sectionPolicy: 'LOCKED_SEQUENTIAL',
  questionTypes: ['SINGLE_MCQ', 'NUMERICAL'],          // NUMERICAL = TITA
  marking: { SINGLE_MCQ: { correct: 3, wrong: -1, unanswered: 0 }, NUMERICAL: { correct: 3, wrong: 0, unanswered: 0 } },
  calculator: 'BASIC',
  practice: { learningMode: true, aiHints: false },
  analytics: { percentileMinPool: 200, layers: ['scorecard', 'decisions', 'trends'] },
  products: ['cat_pro', 'cat_complete', 'pro_all_access'],
};
```

- **The config describes; the DB enforces.** Marking is written onto each question (`marks`, `negative_marks`), as today. Section timing is written onto `exam_paper_sections` when a paper is created. Grading (`gradeAttempt`) is untouched.
- `PAPER_MINUTES` in `apps/api/src/services/catalog.ts:34` remains for JEE. CAT papers carry `exam_papers.duration_min`, and the catalogue prefers it when non-null.

## 3. Proposed schema changes (additive)

### 3.1 Taxonomy

```sql
-- relax the PCMB-only CHECK on subjects.code (0003:20) without rewriting rows
alter table public.subjects drop constraint subjects_code_check;          -- confirm actual constraint name first
alter table public.subjects add constraint subjects_code_format check (code ~ '^[A-Z][A-Z0-9_]{1,15}$') not valid;
alter table public.subjects validate constraint subjects_code_format;
-- seeds (inactive until launch): exams CAT (slug 'cat', is_active=false); subjects VARC, DILR, QA;
-- chapters = topic areas (RC, Para-jumbles, Para-summary, Odd sentence, Arithmetic, Algebra, Geometry & Mensuration,
-- Number System, Modern Maths, DI-Tables/Charts, LR-Arrangements, Games & Tournaments, Venn/Sets, …), class_level null.
```

- Mirror the change in `packages/contracts/src/enums.ts:114`: `SubjectCode` becomes a string validated per exam config, or the enum is extended.
- Web: `src/contracts/index.ts` `ExamId` and `SubjectId` gain `cat`, `varc`, `dilr`, `qa`. Every exhaustive `Record` (`EXAMS`, `SUBJECT_STYLE`, `EXAM_TO_API`) must be filled, and the compiler enforces it.

### 3.2 Passages and sets

```sql
create type public.question_group_kind as enum ('RC_PASSAGE', 'DILR_SET', 'DATA_SET', 'CASELET');

create table public.question_groups (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams,
  subject_id uuid not null references public.subjects,
  chapter_id uuid references public.chapters,
  kind public.question_group_kind not null,
  title text,
  structured_content jsonb not null,            -- ContentBlock[]: same renderer as question stems (tables, images, KaTeX)
  word_count integer,
  difficulty public.difficulty,
  measured_difficulty numeric(4,3),              -- pool accuracy across the set; filled by analytics job
  origin public.question_origin not null,
  source_id uuid,                                -- provenance (same pattern as questions; FK to the existing sources table)
  content_hash text not null,
  version integer not null default 1,
  publication_status public.publication_status not null default 'DRAFT',
  access_tier public.access_tier not null default 'PREMIUM',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index question_groups_exam_pub_idx on public.question_groups (exam_id, subject_id, publication_status);

alter table public.questions
  add column group_id uuid references public.question_groups on delete restrict,
  add column group_position smallint check (group_position between 1 and 12);
create unique index questions_group_pos_uidx on public.questions (group_id, group_position) where group_id is not null;
```

New triggers only; no existing function is edited:
- `question_groups_consistency`: a grouped question's exam and subject must equal the group's.
- `question_groups_publication`: a group can be published only if it has at least 2 publishable children. A child can be published only if its group is published.
- **Family trap:** `questions_assign_family` (0022:80-90) auto-assigns a family by stem similarity when `family_id` is null. Generic RC stems ("The author's primary purpose is…") would merge questions from *different passages*. **The CAT ingestion path must set `family_id` explicitly** (one family per group, so the problem list shows a passage/set as one "problem"). The trigger then skips, and 0022 stays untouched.
- **Dedupe:** for grouped questions, compute `content_hash` over `group.content_hash || stem || options`, so siblings never collide.
- **Versioning:** `question_groups.version` and `questions` edits are already audited by the editorial review actions (`review_action EDIT_CONTENT`). An edit to a published group bumps the version. Attempts store the question id, and analysis stores the group version it was computed against.

### 3.3 Papers, mocks and sections

```sql
create type public.paper_kind as enum ('PYQ', 'MOCK', 'SECTIONAL', 'PRACTICE_SET');
alter table public.exam_papers
  add column kind public.paper_kind not null default 'PYQ',     -- constant default: metadata-only, existing rows = PYQ
  add column duration_min smallint check (duration_min between 1 and 360),
  add column access_tier public.access_tier not null default 'FREE',
  add column release_at timestamptz;                          -- mock release calendar

create table public.exam_paper_sections (
  paper_id uuid not null references public.exam_papers on delete cascade,
  position smallint not null check (position between 1 and 10),
  subject_id uuid not null references public.subjects,
  duration_sec integer not null check (duration_sec between 60 and 14400),
  locked boolean not null default true,
  primary key (paper_id, position)
);
alter type public.practice_mode add value if not exists 'MOCK';   -- keeps CAT mocks out of the PYQ_PAPER free quota
```

### 3.4 Server-authoritative mock sessions

The current CBT keeps answers in client state and posts them as attempts only at final submit (`src/lib/session/store.ts:919` `setResponse`, `:1065` `submitAttempt`). For CAT mocks, three requirements make that insufficient:
- percentiles and section locks need the server to own the clock;
- CLAUDE.md §13 says local storage must not be authoritative;
- the analysis engine needs answer changes and visit times.

```sql
create table public.session_sections (
  session_id uuid not null references public.practice_sessions on delete cascade,
  position smallint not null,
  subject_id uuid not null references public.subjects,
  started_at timestamptz,
  deadline_at timestamptz,          -- started_at + duration_sec, set by the server when the section opens
  submitted_at timestamptz,         -- set on explicit submit or lazily once now() > deadline_at + grace
  primary key (session_id, position)
);

create table public.session_responses (            -- mutable draft answers during a mock, one row per question
  session_id uuid not null references public.practice_sessions on delete cascade,
  question_id uuid not null references public.questions,
  answer jsonb,                                     -- same AnswerResponse shape the attempts endpoint accepts
  marked_for_review boolean not null default false,
  visits smallint not null default 0,
  time_ms integer not null default 0,
  answer_changes smallint not null default 0,
  first_answered_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (session_id, question_id)
);
```

- `PATCH /sessions/{id}/responses`: an idempotent upsert, rejected with `SECTION_CLOSED` when the question's section is past `deadline_at + 120 s grace`, or is not the open section.
- **Finalisation:** when a section closes (explicit submit, or lazily on the next request or result read after the deadline), the server turns that section's answered drafts into `attempts` rows through the **existing** insert path. The existing triggers grade, score and update stats unchanged. No cron is needed.
- The client keeps its local queue for offline resilience, but the server copy is authoritative and the UI shows "Saved" from server acknowledgements.
- RLS on, no client grants, API service role only (0012 pattern).

### 3.5 Indexes

```sql
create index concurrently questions_exam_pub_subject_idx on public.questions (exam_id, publication_status, subject_id);
create index concurrently attempts_user_exam_idx on public.attempts (user_id, exam_id, submitted_at desc);
create index concurrently practice_sessions_user_exam_idx on public.practice_sessions (user_id, exam_id, started_at desc);
```

`concurrently` cannot run inside a transaction. Ship these as their own migration and check the repo migrator's behaviour (memory notes: apply with `supabase db push`).

### 3.6 Percentile reference data

```sql
create table public.mock_score_distributions (      -- recomputed by an operator job (no cron needed initially)
  paper_id uuid not null references public.exam_papers,
  computed_at timestamptz not null,
  pool_size integer not null,                       -- first attempts only, completed, not abandoned
  section_code text,                                -- null = total
  score_quantiles jsonb not null,                   -- {"p50":…, "p90":…, …}
  primary key (paper_id, computed_at, section_code)
);
```

**Rule:** show a percentile *range* only when `pool_size ≥ ExamConfig.analytics.percentileMinPool`. Label it "among Tabby Prep test-takers on this mock". Never present it as a CAT percentile prediction unless it has been back-tested against real results volunteered by users (later, opt-in).

### 3.7 Per-user state
- Keep `streaks`, `goals` and `daily_activity` as they are; they are student surfaces. CAT does not render them.
- Bookmarks and mistakes keep filtering through the question's `exam_id` join. Add an `exam_id` filter to the MISTAKES/BOOKMARKS practice-mode selection queries so a mixed-exam user never gets a mixed session. **That is a real bug to fix in Phase 1**, harmless today only because only JEE is live.
- Optional `profiles.signup_family text check (signup_family in ('STUDENT','PROFESSIONAL'))`, set once at onboarding from the entry path, for registration-by-family metrics.

## 4. Entitlement architecture (product-scoped)

### 4.1 Model

```sql
create table public.billing_products (
  code text primary key check (code ~ '^[a-z][a-z0-9_]*$'),   -- student_plus, cat_pro, cat_complete, pro_all_access
  family text not null check (family in ('STUDENT', 'PROFESSIONAL')),
  name text not null,
  rank smallint not null default 0,          -- within an exam, a higher rank includes the lower one's features
  active boolean not null default true
);
create table public.billing_product_exams (
  product_code text not null references public.billing_products,
  exam_id uuid not null references public.exams,
  primary key (product_code, exam_id)
);
insert into public.billing_products values ('student_plus', 'STUDENT', 'Tabby Plus', 10, true);
-- student_plus → JEE_MAIN, JEE_ADVANCED, NEET_UG (today's behaviour: Plus unlocks every student exam)

alter table public.billing_plans
  add column product_code text not null default 'student_plus' references public.billing_products,
  add column fixed_ends_at timestamptz;                -- season passes; null = duration_days
alter table public.billing_entitlements
  add column product_code text not null default 'student_plus' references public.billing_products;
create index billing_entitlements_user_product_idx
  on public.billing_entitlements (user_id, product_code, ends_at desc) where revoked_at is null;
```

All existing rows become `student_plus` through the constant default, so every current pass, promo and refund behaves identically. Create the `billing_products` row in the same migration before adding the FKs.

**Feature membership stays in code**, as `entitlements/policy.ts` intends ("feature membership changes here, in one place"):

```ts
// apps/api/src/entitlements/policy.ts (proposal)
const PRODUCT_FEATURES: Record<ProductCode, readonly FeatureKey[]> = {
  student_plus:   ['ad_free','cbt_unlimited','premium_problems','unlimited_variants','solution_extras',
                   'study_plan','study_plan_full','diagnostic_full_report'],           // = today's ALL_FEATURES
  cat_pro:        ['cat_mocks_all','cat_drills_full','cat_analysis_decisions','cat_analysis_trends','cat_review_full'],
  cat_complete:   [/* cat_pro + */ 'cat_adaptive_plan','cat_omet_packs','cat_early_access'],
  pro_all_access: [/* union of every professional product's features */],
};
```

### 4.2 Resolution (one function, server-side, used everywhere)

```
resolveExamAccess(tx, userId, examId, now):
  products   = select product_code from billing_product_exams where exam_id = $examId
  active     = { p ∈ products : accessUntil(tx, userId, p) > now }
  accessUntil(p) = max(ends_at) where user_id=$u and product_code=p and revoked_at is null   ← today's plus_until, per product
  features   = ⋃ PRODUCT_FEATURES[p] for p ∈ active
  tier       = highest-rank p ∈ active, else 'FREE'
  return { exam, tier, features, until: {p: accessUntil(p)}, limits: limitsFor(exam, tier), ads: exam family = STUDENT && tier = FREE }
```

| User | Entitlement rows (active) | `resolve(JEE_MAIN)` | `resolve(CAT)` |
|---|---|---|---|
| A | student_plus | PLUS: student features | FREE |
| B | cat_pro | FREE (ads, quotas as today) | cat_pro features |
| C | pro_all_access | FREE | pro_all_access (covers CAT and future GMAT) |
| D | student_plus + cat_complete | PLUS | cat_complete |

**Backward compatibility:**
- `billing.plusUntil(tx, user)` becomes `accessUntil(tx, user, 'student_plus')`. `isPlus()` becomes "student_plus active".
- `GET /entitlements` **without** `?exam` returns exactly today's shape and values, resolved for the student family. Pin this with a snapshot test.
- `GET /entitlements?exam=cat` returns the same envelope with exam-scoped `tier`/`features`/`limits` (new optional fields in `EntitlementsSchema`).
- Unused `app_private.plus_until()` SQL function: leave it as is, or add a product-filtered sibling. Don't edit it.

### 4.3 Billing engine changes (inside `apps/api/src/billing/service.ts`)

| Function | Change |
|---|---|
| `grant()` (`:509`) | Takes `productCode` from the plan. Stacks after `accessUntil(user, product)` only. Season plans: `ends_at = plan.fixed_ends_at`; refuse a purchase that would add no time. |
| `revoke()` (`:530`) | The "shift later passes earlier" update gets `and product_code = $product`. Without this, refunding a CAT pass would shorten a student's JEE pass. |
| `markPaid()` | Unchanged flow. Product comes from the plan row (still server-side; the client never names a product). |
| `createOrder()` | Unchanged. Validates plan active. Optional: refuse student plans when the account context is professional only (UX, not security). |
| `launchEligible()` / `hasPaidBefore()` | Scope to the product family. A CAT purchase must not cancel a student's launch-pass eligibility, or the reverse. |
| Promo codes | **Cross-family leak:** a promo with `plan_codes IS NULL` applies to *every* plan today. Rule: null means "all plans of the `student_plus` product" (today's effective meaning). CAT promos must list CAT plan codes explicitly. Enforce in `priceOrder()` (`:293`). |
| Full-paper quota (`assertFullPaperAllowed`) | Student only (PYQ_PAPER mode). CAT free limits come from `limitsFor(CAT, FREE)` counted on `MOCK` sessions of exam CAT. |
| Rewarded ads | Student family only. No ads exist in CAT. |
| Admin grant/revoke | Requires `product_code` (default `student_plus` for the existing UI). |
| Upgrades (v1.2) | Pro → Complete: server computes credit = Pro amount paid × unused fraction, stored as `billing_orders.credit_paise`. On `markPaid`, revoke the Pro entitlement (no shift, different product) and grant Complete in the same transaction. No mid-pass downgrades; choose at next purchase. |

**Razorpay implications:** none at the gateway. The integration stays one-time Orders, a signed webhook, amount verification and refund webhooks. Order `notes` gain `product_code` for dashboard reconciliation. Revenue by product is a SQL join (orders → plans → products). Recurring Subscriptions are not adopted (04 §5).

### 4.4 Enforcement points (never trust the client)

| Surface | Today | Proposal |
|---|---|---|
| Premium question content | `viewerPlus()` + `access_tier='FREE'` filters (store.ts, problems, plans) | `viewerAccess(c, userId, examId)`. **`examId` always comes from the question, group or paper row loaded server-side**, never from a request parameter. List endpoints that accept `?exam=` also filter `q.exam_id = $exam`, so the check and the data are the same exam |
| Grading a premium question | `assertQuestionAccessible` | Same, exam-scoped |
| Mock start | n/a | `POST /papers/{id}/sessions` checks `paper.access_tier`, the free-mock count and `release_at` server-side |
| Analysis layers | n/a | `GET /analysis/{sessionId}` returns layer-2/3 payloads only when the feature is active. Locked layers return counts, not data, so nothing is hidden only by CSS |
| Group (passage) content | n/a | Served only with an accessible child question; `access_tier` on the group is checked the same way |

**Required tests:**
- a student_plus user is refused CAT premium content (403 `PREMIUM_REQUIRED`), and a cat_pro user is refused JEE premium content;
- a refund of a CAT pass leaves student passes untouched;
- stacking is per product;
- `/entitlements` without `?exam` is snapshot-equal to the pre-change output.

## 5. API architecture (new and changed routes)

All routes sit under `/api/v1`, defined with `defineRoute` + Zod in `packages/contracts`, and appear in the committed OpenAPI file.

| Method and path | Access | Purpose |
|---|---|---|
| `GET /entitlements?exam=` | optional | Exam-scoped access (no param = today's response) |
| `GET /billing/plans?family=` | public | Plans filtered by family (no param = student plans only, today's list) |
| `GET /exams/{code}/config` | public | Public subset of `ExamConfig` (sections, timing, marking) for rendering |
| `GET /papers?exam=cat&kind=MOCK` | optional | Mock catalogue with `locked`, `release_at` |
| `POST /papers/{id}/sessions` | user | Start a mock: creates the session + `session_sections`; idempotent on `client_request_id` |
| `POST /sessions/{id}/sections/{pos}/start` | user | Opens the next locked section (server sets `deadline_at`) |
| `PATCH /sessions/{id}/responses` | user | Batched draft upserts (answer, mark, visits, time, changes). `SECTION_CLOSED` after deadline + grace |
| `POST /sessions/{id}/sections/{pos}/submit` | user | Close the section early; finalise drafts into attempts |
| `GET /sessions/{id}` | user | Resume state, including server clock and remaining time per section |
| `GET /analysis/{sessionId}` | user | Layered analysis, gated by features |
| `GET /cat/practice-sets/{slug}` | public | Indexable worked passage/set pages (free tier) |
| `POST /waitlist` | public, RL_WRITE | Validation phase: email + family + source; double opt-in |
| Admin: `/admin/groups`, `/admin/papers/{id}/sections`, `/admin/metrics?family=&exam=` | admin/reviewer + scope | Content and metrics |

Errors use the existing `ApiError` envelope. New codes: `SECTION_CLOSED`, `SECTION_NOT_OPEN`, `MOCK_NOT_RELEASED`, `FREE_MOCK_LIMIT`.

## 6. Web architecture for CAT

- Route group `src/app/(pro)/cat/…` with its own `layout.tsx`:
  - sets `data-brand="pro"` on a wrapper and imports `pro-tokens.css`;
  - loads its fonts with `next/font`, so they are bundled only for `/cat`;
  - renders `ProHeader`/`ProFooter`;
  - **does not mount `CatCameo`, ad slots or `AdsProvider` placements**.
- `src/lib/ads/policy.ts`: CAT routes are not ad-eligible (default deny; the allow-list is `/jee/`, `/neet/`), and `ExamAdGuard` already protects `(exam)`.
- `TRACKS` and `isTrack()` are unchanged. CAT gets a separate `PRO_EXAMS` registry and its own sitemap section.
- **Sectional CBT:** a new `SectionalCbt` component composes the existing primitives (question body, palette, calculator, dialogs) with a server-clock section controller and the `PATCH /responses` autosave. **`CbtExam.tsx` core is not modified**, so JEE CBT and its resume logic cannot regress. Unify later, only after both are stable.
- **Passage/set player:** a new `GroupedQuestionView` (split pane) used by both practice and the sectional CBT. `QuestionBody` is reused for the right pane.
- Brand-aware shared pages (`/login`, `/signup`, `/account`, `/billing/*`): read `family` from the `next` path. The pro variant renders with pro tokens; the student variant renders exactly as today.

## 7. Content pipeline for CAT

| Stage | Approach | Human step |
|---|---|---|
| Sourcing | **Original authoring** by contracted CAT 99+ percentilers or IIM students, under work-for-hire terms (we own the copyright). No memory-based PYQs presented as official. CAT-pattern sets only | Contract + style guide |
| Authoring format | Structured JSON/Markdown template per group (passage → questions → options → key → solution), validated by a Zod schema from `packages/contracts`, imported by a new `pxw`/API import command, not OCR | Writer fills template |
| AI assist (drafting) | Optional: AI drafts QA variants and DILR set skeletons from writer briefs. The writer rewrites; nothing AI-only is published | Writer owns output |
| AI classify | New `cat.classify.v1` prompt (section, topic, difficulty **relative to CAT**, TITA vs MCQ). The JEE `classify.v1` and `chapter-keywords.ts` are never run on CAT | Reviewer confirms topic |
| AI verify | Independent blind solve vs author key (the same pattern as the JEE worked-solutions pipeline). QA: SymPy numeric check where applicable. VARC: two-model agreement + human, since inference questions are disputable | **Mandatory second human** on any disagreement; VARC always human-reviewed |
| Duplicate detection | Trigram on passage text (group level) + stem/options within the exam; existing GIN infrastructure | Reviewer resolves |
| Difficulty | Author's estimate at publish; replaced by **measured difficulty** (pool accuracy and median time) once ≥ 100 attempts | Automatic |
| Verification status | Reuse `verification_status`: `HUMAN_VERIFIED` only when a second human checked it. The web shows the same vocabulary (CLAUDE.md §12) | |
| Images and charts | DILR charts authored as tables where possible (accessible, crisp, searchable); otherwise SVG/PNG with alt text in `PUBLIC_ASSETS` | |

**Prompt hygiene:** per-exam prompt files (`packages/ai/src/prompts/cat/*.v1.ts`) and an `exam` field on AI jobs. JEE prompts stay `.v1` and untouched.

## 8. Security and access-control requirements

1. Entitlements resolved only server-side (§4.4). The web's `useEntitlements()` is display-only.
2. `examId` for every access decision comes from the content row, never the request.
3. New tables: RLS enabled, no anon/authenticated grants, API service role only (0012 pattern). Add them to the RLS coverage test, if one exists, or create one.
4. Section deadlines enforced in SQL or service code using server time. The client clock is advisory.
5. Mock integrity: one *ranked* first attempt per user per mock (later attempts are practice and excluded from distributions). Rate-limit `PATCH /responses` per session (e.g. 2/s burst).
6. Exam-scoped admin roles (§9). Every content-mutating admin route asserts scope from the target row's `exam_id`.
7. Payments: the product is derived from the plan server-side; the webhook remains the only grant path; promo cross-family rule (§4.3).
8. Privacy: no student data in CAT pages or the reverse. The exam switcher shows only the user's own targets. CAT analytics do not use minors' data; CAT has no ads, so there is no ad-tech data sharing.
9. Waitlist: double opt-in, unsubscribe link, store only email + source + timestamp; covered by the privacy policy update (a legal-page change the owners must approve).

## 9. Admin and business operations

### 9.1 Exam-scoped roles

```sql
create table public.user_role_scopes (
  user_id uuid not null references auth.users on delete cascade,
  role public.app_role not null,
  exam_id uuid not null references public.exams,
  primary key (user_id, role, exam_id)
);
```

- **Semantics:** a role with **no** scope rows is global (today's admins stay global). A role with scope rows applies only to those exams.
- Guard helper: `assertExamScope(c, examId)`, called by every content write (review actions, publish/unpublish, classify, group/paper edits).
- Billing admin (refund, grant, promos) stays global-ADMIN-only.

### 9.2 Metrics segmentation (add `family` and `exam` filters to `/admin/metrics` and the overview UI)

| Metric | Source |
|---|---|
| Registrations by family and exam | `profiles.signup_family`, `user_exam_preferences.created_at` |
| DAU/MAU by exam | `attempts` / `practice_sessions` grouped by `exam_id` (new indexes §3.5) |
| Free vs paying by product | `billing_entitlements` active per product |
| Revenue by product and family | `billing_orders` (PAID − refunded_paise) → plans → products |
| Free → paid conversion | first paid order per product ÷ sign-ups in that family, by cohort month |
| Active / expired passes, "churn" | Passes don't auto-renew: churn = no new pass within 14 days of expiry, per product |
| Mock participation | `MOCK` sessions started/completed per paper; section abandonment |
| Question engagement and content quality | attempts per group/question, measured difficulty, report rate, disputed count per exam |
| Content inventory | `by_exam_subject` (exists) + groups by kind and status |
| API usage and infrastructure | existing db-meter, traffic and limits metrics, tagged with exam family where the route knows it |
| Ops cost per family | Manual monthly entry (content invoices, AI spend from the AI run ledger by exam) |

`analytics_daily` (0019) has a single `dim`. Add `exam_code text not null default ''` and replace the PK with `(day, event, dim, exam_code)` in one small migration (the table is small). Alternatively prefix `dim` (`cat_…`) if touching the PK is judged too risky.

## 10. Scalability notes

- At 5k–50k questions and tens of thousands of users, one Postgres with the indexes in §3.5 is ample. No sharding, read replicas or separate CAT database. Isolation comes from `exam_id` filters plus scoped access checks, not separate schemas.
- **Synchronised mock load** is the one real scaling event. 1,000 users × 68 questions × a few draft upserts each over 2 hours ≈ a few hundred writes/minute: trivial for Postgres, but watch Supabase pooler connection limits. Batch `PATCH /responses` client-side (every 10 s or on navigation) and load-test with k6 before the first All-India mock.
- Cloud Run min-instances = 0 is fine for browsing. Consider min-instances = 1 on the API during scheduled mock windows to avoid cold starts at 10:00:00.
