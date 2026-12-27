# 06: Roadmap, validation gates, effort, costs, risks and regression prevention

Calendar assumes today is 2026-12-05. CAT 2027 is expected in late November 2027 (not yet announced). The team is two developers who also run JEE, so effort is in **developer-weeks (dw)** of focused work. At ~50% allocation, 1 dw ≈ 2 calendar weeks for one person.

## 1. Sequencing principle

**Validate willingness to pay before building expensive features.** Monetisation (Phase 5) therefore moves ahead of deep analytics (Phase 4). The order is:

`0 → 1 → (2 ∥ landing/waitlist) → 3 → 5 → [gate] → 4 → 6 → 7`

Phase 1 is required first: nothing CAT-related can be sold safely while entitlements are global. Phase 1's foundations also help NEET/CUET later, so they are not wasted if CAT is stopped.

## 2. Validation gates

| Gate | When | Pass criteria | If it fails |
|---|---|---|---|
| **G0: legal and pain** | End Dec 2026 | (a) A written view from a lawyer, or from the convening IIM, on using CAT questions; until then, original content only. (b) ≥ 10 aspirant interviews (03 §9) show the analysis/experience pain is real. (c) 3 freelancer content quotes received | Re-scope or stop before Phase 2 content spend |
| **G1: interest** | End Mar 2027 | Waitlist ≥ 1,000 (strong: 2,000; kill below 300). Free sectional: ≥ 40% of invitees start it, ≥ 50% of starters finish | Pause CAT content; keep the foundations |
| **G2: willingness to pay** | Apr 2027 | Early-bird season pass (₹1,199) bought by ≥ 3% of the waitlist (≥ 30 buyers at 1,000) within 3 weeks | Stop or rethink price and positioning; refund per policy if the mock calendar won't be delivered |
| **G3: retention** | Jul 2027 | ≥ 50% of paying users take ≥ 2 mocks; refund rate < 5% | Fix product before the All-India mock push |

These thresholds are judgement calls (02 §6), not benchmarks. Tune them against the JEE funnel's own conversion data from `/admin/`.

## 3. Phases

### Phase 0: Audit, research, decisions (Dec 2026, ≈ 0.5 dw + owner time)
- **Objectives:** approve this proposal; resolve owner decisions (README §6); legal question on CAT papers; interviews; content quotes; Keyword Planner and Trends check for target queries.
- **Database, frontend and backend changes:** none.
- **Acceptance:** G0 passed.

### Phase 1: Multi-exam foundation (Jan 2027, ≈ 3 dw)

**Objectives:** make the platform able to host a second product family with zero JEE change, and put a CAT landing page with a waitlist live.

**Database** (05 §3, §4, §9). Additive, constant defaults, `NOT VALID` then `VALIDATE`:
- `billing_products`, `billing_product_exams`, `product_code` on plans and entitlements, `fixed_ends_at`
- relax `subjects.code`; CAT exam row (inactive) + VARC/DILR/QA subjects + topic chapters
- `user_role_scopes`, `waitlist_signups`, `profiles.signup_family`
- indexes (§3.5) in a separate non-transactional migration

**Backend:**
- `resolveExamAccess`; product-scoped `grant`/`revoke`/stacking/launch eligibility; promo cross-family rule
- `/entitlements?exam=` (no-param unchanged)
- exam filter on MISTAKES/BOOKMARKS selection; replace hard-coded `jee-main` defaults with the user's primary exam (fallback still `jee-main`)
- `assertExamScope`; admin `family`/`exam` filters
- `POST /waitlist`; `ExamConfig` in contracts

**Frontend:**
- `(pro)/cat/layout.tsx` + `pro-tokens.css` + nested fonts
- CAT landing page with waitlist (double opt-in)
- ad policy excludes `/cat`; admin overview family and exam filter

**Dependencies:** Phase 0 decisions; migration numbering coordinated with the other owner.

**Security:** entitlement leak tests (05 §4.4); RLS on new tables; scope guard on admin writes.

**Acceptance:**
- every existing API test, the web tests and the 25/25 local E2E journeys pass unchanged
- `/entitlements` (no param) snapshot-equal before and after
- Playwright screenshots of 10 key JEE pages pixel-equal
- JEE sitemap byte-equal
- JEE route bundle sizes unchanged (±1%)
- a test purchase of a `cat_pro` test plan in Razorpay test mode does not change `plus_until`
- `/cat/` live and indexable; waitlist working

**Regression risks:** billing stacking/refund maths (highest); exhaustive `Record` types in web contracts; admin queries.

### Phase 2: CAT content infrastructure (Jan to Feb 2027, ≈ 3 dw + content lead time)

**Objectives:** be able to author, import, review, verify and publish passages, sets and mocks.

**Database:** `question_groups` + `questions.group_id/group_position` + consistency/publication triggers (new triggers only); `paper_kind`, `duration_min`, `access_tier`, `release_at` on `exam_papers`; `exam_paper_sections`; `practice_mode` value `MOCK`.

**Backend:**
- import command for the authoring template (Zod-validated); explicit `family_id` per group (avoids the 0022 auto-family trap)
- CAT AI prompts (`cat.classify.v1`, blind-solve verification)
- admin endpoints for groups, papers and sections

**Frontend:** admin group editor/preview (passage + questions side by side), paper builder (ordered sections and groups).

**Content:** commission **3 full mocks + ~300 drill questions** (≈ ₹2 lakh, 04 §6). Do not commission more before G1/G2.

**Acceptance:**
- a full CAT mock (3 sections, ~68 Q, RC passages, DILR sets) can be imported, previewed, verified and published by a scoped CAT reviewer who cannot edit JEE rows
- the JEE ingestion and worked-solutions jobs run unchanged

**Regression risks:** publication guard interactions; family assignment; dedupe on shared passages.

### Phase 3: CAT practice and mock experience (Feb to Mar 2027, ≈ 4 dw)

**Objectives:** an exam-faithful sectional and full mock experience, practice with passages, and the basic analysis layer.

**Database:** `session_sections`, `session_responses`.

**Backend:** mock session start, section start/submit, `PATCH /responses` with deadline enforcement, lazy finalisation into `attempts` (existing triggers), `GET /sessions/{id}` resume with server clock, `GET /analysis` layer 1, CAT free-tier limits.

**Frontend:**
- `SectionalCbt` (composition; `CbtExam.tsx` untouched)
- `GroupedQuestionView` split pane, desktop and mobile (03 §7)
- CAT home, practice, review log, analysis layer 1
- CAT onboarding; brand-aware login/signup

**Validation:** invite the waitlist to the free VARC sectional (G1 metric).

**Acceptance:**
- the section auto-closes at 40:00 by the server clock even with the tab closed
- answers survive offline, refresh and device switch (resume)
- a late answer after grace is rejected with a clear message
- results equal a hand-computed score for 3 test scripts
- mobile passage/set usable at 360 px with no clipped tables
- axe accessibility checks clean on mock and analysis

**Regression risks:** shared primitives (`QuestionBody`, calculator) used by JEE; session store.

### Phase 5: CAT subscriptions and monetisation (Mar to Apr 2027, ≈ 1.5 dw)

**Objectives:** sell `cat_pro` (30 d, 90 d, season) and the early-bird pre-sale.

**Database:** seed `cat_pro` product + plans (inactive until launch); CAT promo codes with explicit `plan_codes`.

**Backend:** plans filtered by family; product in order notes; feature gates for analysis layers.

**Frontend:** `/cat/pricing/`, pro checkout and success screens, paywall moments (03 §6), refund policy page section (owner-approved wording).

**Security:** amount and product only from the server; webhook remains the sole grant path; refund isolation tests.

**Acceptance:**
- live ₹1,199 early-bird purchase and refund on a test account grants and revokes only `cat_pro`
- the student pricing page is unchanged
- **G2 measured**

### Phase 4: Analytics and performance intelligence (Apr to Jun 2027, ≈ 4 dw; only after G2)

**Objectives:** layers 2–3 (03 §8): decisions, time sinks, set choice, trends, weak topics, mock comparison, percentile range.

**Database:** `mock_score_distributions`; `measured_difficulty` job.

**Backend:** analysis computations (SQL + TypeScript, operator-run distribution job); evidence thresholds.

**Frontend:** analysis tabs, comparison view, trend charts (tabular, accessible; follow the dataviz rules).

**Acceptance:**
- every insight shows its evidence count
- percentile range hidden below the minimum pool
- analysis renders in under 1.5 s for a completed mock

**Regression risks:** low (new tables and routes).

### Phase 6: Public launch and acquisition (May to Aug 2027, ≈ 2 dw + ongoing content)

**Objectives:** mock release calendar; SEO practice-set pages (indexable worked passages and sets, only when complete: CLAUDE.md §15 thin-content rules apply); All-India free mock in Jul/Aug; community presence (r/CATpreparation as useful contributors, not ads); college-society promo codes; weekly practice email.

**Acceptance:** load test passes for 1,000 concurrent mock-takers; G3 measured.

### Phase 7: Expansion (from Jan 2028, after the season review)
- **Professional:** OMET packs (XAT Decision Making, SNAP speed sets) → CAT Complete. GMAT/GRE only if CAT economics are positive and demand is shown (waitlist on `/gmat/`).
- **Student:** NEET (already seeded and gated) and CUET through the existing `[track]` system; they need no Professional work.
- **Professional All Access:** only per the 04 §5 rule.

### Independence matrix

| Can start in parallel | Must wait |
|---|---|
| Phase 1 web landing ∥ Phase 1 entitlements | Phase 2 import needs Phase 1 taxonomy |
| Phase 2 content commissioning ∥ Phase 1 code | Phase 3 needs Phase 2 schema |
| Phase 4 design work ∥ Phase 3 build | Phase 5 needs Phase 1 entitlements + Phase 3 product |
| Interviews and SEO research any time | Phase 4/6 spend needs G2 |

**Total build ≈ 18 dw** (Phases 1–6), roughly **4–5 months** at half-time for two people, Jan to May 2027. The JEE roadmap slows in that window; the owners should decide that trade-off explicitly.

## 4. Complexity summary

| Phase | Complexity | Main reason |
|---|---|---|
| 1 Foundation | **M** (high care) | Billing maths and backward compatibility |
| 2 Content infra | M | New grouped content model, authoring UX |
| 3 Mock experience | **L** | Server-authoritative timing, offline, split-pane responsive UI |
| 5 Monetisation | S | Reuses the billing engine |
| 4 Analytics | M–L | Correct, evidence-based insights |
| 6 Launch | S (code) / L (content and marketing) | |

## 5. Cost estimates

All INR. *Assumption* means to be replaced with a quote or measured value.

### One-time (to G2, about Apr 2027)

| Item | Estimate | Basis |
|---|---|---|
| Development (≈ 12 dw for Phases 1, 2, 3, 5) | Internal time | two owners |
| Content: 3 full mocks + ~300 drill questions | ≈ ₹2.0 L | *assumption* (04 §6.1); get 3 quotes |
| Legal opinion on CAT question use + refund/T&C wording | one consult | *assumption*; price unknown |
| Fonts (Source Serif 4 / Newsreader, Inter, Plex) | ₹0 | open licences (OFL) |
| AI classify/verify for ~1,000 CAT questions | low thousands of ₹ | measure from the existing AI run ledger's cost per question on the JEE pipeline, then multiply; VARC needs two models |
| **Total cash before the pay/no-pay decision** | **≈ ₹2–2.5 L + legal** | |

### After G2 (season build-out, Apr to Oct 2027)

| Item | Estimate |
|---|---|
| Content: +7 full mocks + ~12 sectionals + drills to reach the public calendar (≥ 10 full + 15 sectional) | ≈ ₹4–5 L (*assumption*) |
| Development, Phases 4 and 6 (≈ 6 dw) | internal |

### Recurring (monthly)

| Item | Estimate | Notes |
|---|---|---|
| Cloud Run (web + API) | ~₹0 to low hundreds | current free-tier usage; min-instances = 1 on mock days adds a little |
| Supabase | current plan | CAT adds negligible storage. Mock-day connection limits may force a plan upgrade: check current Supabase pricing and pooler limits before the All-India mock |
| Email (waitlist, weekly practice) | ₹0–2k | existing setup (`docs/MARKETING_AUTOMATION.md`) or a free tier; verify the sending volume limits |
| Razorpay | 2% + GST ≈ 2.36% of revenue | 02 §8 |
| GST (if registered) | 18% inside the inclusive price | ask a CA whether registration is required |
| Ongoing content in season | ≈ ₹80k/month (2 mocks) | *assumption* |
| AI spend | low | operator-run; no per-request AI in CAT |
| Support | owner time | the plain refund policy reduces load |

**Lean posture:** no new infrastructure, vendors or services. The only material spend is content, and it is gated.

## 6. Technical and business risks

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R1 | **Copyright on CAT papers**: IIMs don't publish open papers and the terms are unknown | High / High | Original content only; no "official PYQ" claims; legal view at G0 |
| R2 | Mock quality or calibration (the most repeated market complaint) | Medium / High | 99+ percentile writers, second-human review, measured difficulty, public difficulty labels |
| R3 | **JEE regression** (billing, UI, SEO) | Medium / High | Additive schema, snapshot and visual tests, no edits to core files (01 §7), feature flags (`exams.is_active`, plan `active`) |
| R4 | Entitlement leakage between families | Medium / High | Single resolver, `examId` from rows, cross-family tests, promo rule |
| R5 | Team bandwidth starves JEE growth | High / Medium | Gates; Phase 1 benefits NEET/CUET too; explicit owner trade-off |
| R6 | Brand confusion (kitty brand vs adult product) | Medium / Medium | Endorsed brand, no mascot under `/cat`, A/B the endorsement at the landing test |
| R7 | Percentile credibility | Medium / High | Ranges + method + pool size, minimum pool, no CAT-percentile prediction claims |
| R8 | All-India mock load spike | Low–Medium / High | Batched autosave, k6 load test, pooler limits checked, min-instances on mock days |
| R9 | Seasonality and cash timing (revenue peaks Jul–Oct; content spend earlier) | High / Medium | Pre-sale, phased commissioning |
| R10 | CAT pattern change (question count, TITA share) | Medium / Medium | Config in `ExamConfig` + per-paper sections; no hard-coding |
| R11 | GST, consumer law and refund obligations | Medium / Medium | CA + lawyer at G0; plain policy |
| R12 | AI errors in VARC solutions | High if unreviewed / High | VARC always human-reviewed; AI is assistive only |
| R13 | Dependence on 1–2 writers | Medium / Medium | Template + style guide, 3+ writers, work-for-hire ownership |
| R14 | CLAUDE.md describes one global visual identity and mascot policy | Certain / Low | On approval, add a family-scoped section to CLAUDE.md (§10–11 apply to the Student family; the Professional design system lives in its own doc). This proposal does not edit CLAUDE.md |

## 7. Regression prevention plan

1. **Additive-only migrations:** new tables and columns, constant defaults, `NOT VALID` → `VALIDATE`, separate `CONCURRENTLY` index migration, a documented rollback per migration (the 0026 pattern). No edits to listed functions or triggers (01 §7).
2. **Golden snapshots, taken before Phase 1 starts:**
   - `GET /entitlements` and `GET /billing/plans` responses for free and Plus test accounts
   - JEE `sitemap.xml`
   - `llms.txt`
   - the OpenAPI diff, which must be additive only
3. **Billing property tests:** random sequences of purchase/refund/grant across two products, asserting student `accessUntil` equals the single-product model's result.
4. **Visual regression:** Playwright screenshots of landing, `/jee/`, a chapter page, a question page, practice player, CBT, results, pricing, dashboard and admin, compared at 1440 px and 390 px.
5. **Bundle budget:** `next build` route sizes for JEE routes compared before and after (CAT fonts and CSS only on `/cat`).
6. **E2E:** the existing 25-journey local suite, plus CAT journeys: waitlist, free sectional, buy/refund `cat_pro`, section lock, resume.
7. **Feature flags:** `exams.is_active=false` for CAT and `billing_plans.active=false` for CAT plans until each gate; the `/cat` app routes are behind a config flag until Phase 3 ships.
8. **Deploy discipline** (memory: deploy collisions): fetch `main`, check the other owner's recent revisions, copy all substitutions; deploy API before web for contract changes.
9. **Rollback:** each phase is reversible by flag. Migrations have written down-scripts; billing changes ship with a one-line revert to `student_plus`-only resolution.

## 8. Recommended first implementation milestone

**M1: "Isolation-proof foundation + CAT waitlist"** (Phase 1, ≈ 3 dw, January 2027)

**Scope:**
1. Product-scoped entitlements (`billing_products`, `product_code` on plans and entitlements, resolver, scoped grant/revoke/stacking/promo/launch rules), with the backward-compatibility snapshot tests.
2. Exam-scoping fixes: MISTAKES/BOOKMARKS filters, primary-exam defaults.
3. CAT taxonomy seeded **inactive**; `subjects.code` relaxed; `ExamConfig` in contracts.
4. `(pro)/cat` layout, pro tokens and fonts, the CAT landing page with waitlist (double opt-in), ad-policy exclusion.
5. Exam-scoped admin roles and the admin family/exam filter, including waitlist counts.

**Why this first:**
- It removes the one structural blocker (global Plus).
- It proves brand isolation in production with zero JEE change.
- It starts the demand signal (waitlist) immediately, during the post-exam Jan–Mar window.
- It is useful even if CAT is stopped: NEET/CUET and any future product benefit.

**Done when:** every check in Phase 1's acceptance list passes, and `/cat/` is collecting waitlist sign-ups.
