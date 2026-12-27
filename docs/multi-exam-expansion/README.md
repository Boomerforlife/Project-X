# Tabby Prep multi-exam expansion: CAT vertical proposal

**Status:** proposal for owner approval. Research and planning only. No application code, database, pricing, auth, payment or deployment was changed to produce it.
**Date:** 2026-12-05 · **Basis:** `main` at `88fac5d` + web research dated in each file.

| File | Contents |
|---|---|
| [01-architecture-audit.md](01-architecture-audit.md) | Existing system audit, reuse map, dependency map, scalability critique, **do-not-change list** |
| [02-cat-market-research.md](02-cat-market-research.md) | CAT exam facts, audience, competitor comparison and prices, complaints, percentile practice, GTM research, sources |
| [03-product-brand-ux.md](03-product-brand-ux.md) | Two-family strategy, brand architecture, URL and navigation, CAT design system, UX comparison, user journey, desktop/mobile specs, mock analysis engine, feature prioritisation |
| [04-pricing-monetization.md](04-pricing-monetization.md) | Pricing strategies A/B/C, plan catalogue, bundling, unit economics, revenue scenarios for both families |
| [05-technical-architecture.md](05-technical-architecture.md) | Exam config layer, proposed schema, entitlement resolution, Razorpay implications, API, web architecture, content pipeline, security, admin segmentation |
| [06-roadmap-costs-risks.md](06-roadmap-costs-risks.md) | Validation gates, phased roadmap, complexity, costs, risks, regression prevention, **first milestone** |

## 1. Executive summary

**Recommendation:** build CAT as an **endorsed product family ("Tabby Prep CAT")** inside the **same Next.js app, API and database**, at **`tabbyprep.in/cat/`**, with its own route group, design tokens, fonts, navigation and pricing. It has no mascot, no ads and no gamification. Gate the content spend behind a waitlist and a paid pre-sale.

**What the codebase audit found:**
- The data model is already multi-exam friendly: exams are rows, the taxonomy hangs off them, and sessions, attempts, plans and user exam preferences carry `exam_id`.
- **The structural blocker is billing.** Tabby Plus entitlements are global. `plus_until()` is the latest end date across *all* passes, and stacking and refunds are user-wide. Selling a CAT plan today would make CAT buyers JEE Plus, and the reverse. Product-scoped entitlements must ship first.
- **CAT needs three things the platform lacks:**
  - shared passages and DILR sets (`question_groups`)
  - papers with **server-enforced 40-minute locked sections**
  - server-side draft answers. The current CBT keeps answers client-side until the final submit, which is fine for JEE practice but not for timed, ranked CAT mocks.
- JEE assumptions are hard-coded in about 20 places (default exam constants, `subjects.code` CHECK, prompts, nav/ads/cameo route lists). They are all routable-around without touching JEE pages.

**What the market research found:**
- The mass CAT mock market is **₹1,199–2,699 per season** (Cracku, 2IIM, T.I.M.E. Elite). Institutional premium mock series cost ₹4k–13k (IMS, T.I.M.E.), and courses ₹14k–35k.
- Competitors differentiate on pool size and calibration, **not on experience**.
- Recurring complaints are difficulty mismatch, unreliable percentile predictors, refund and support friction, and spam. The evidence is thinner than wanted because Reddit and Play reviews couldn't be fetched, so it must be confirmed with interviews.
- **IIMs do not publish open past papers, and reuse rights are unknown.** CAT content must be original, which makes content the main cost.

**Pricing (recommended hybrid):**
- CAT Free: 1 full mock + 3 sectionals + basic analysis.
- **CAT Pro: ₹299 / 30 days · ₹799 / 90 days · ₹1,799 season pass** (until the CAT 2027 result). Founding early-bird is ₹1,199 for the waitlist.
- CAT Complete: ₹2,999 later.
- The proposed ₹999 quarterly price is **inverted**: it costs more per month than the monthly plan. Use ₹749–799.
- Student pricing is untouched. Families have independent products. There are no cross-family bundles, and Professional All Access waits until there are two professional exams with overlap.

**Economics:**
- In the base case (15k sign-ups, 4% paid, ≈ ₹1,180 average revenue per paying user), year one grosses about ₹7 lakh.
- Original content for a 10-mock season costs about ₹6 lakh at assumed rates.
- **CAT is viable only if content spend is phased behind proof of demand**: 3 mocks first (about ₹2 lakh), the rest after the pre-sale.

**First milestone (M1, about 3 developer-weeks, January 2027):**
- product-scoped entitlements, with backward-compatibility snapshots
- exam-scoping fixes
- CAT taxonomy seeded inactive
- the `(pro)/cat` brand layout plus a **CAT landing page with waitlist**
- exam-scoped admin roles and filters

It removes the blocker, proves brand isolation with zero JEE change, starts the demand signal, and is useful even if CAT is stopped.

## 2. Deliverables index (original brief §14 and addendum §8)

| # | Deliverable | Where |
|---|---|---|
| 1 | Executive summary | README §1 |
| 2 | Existing architecture audit | 01 |
| 3 | CAT market research report | 02 §1, §2, §6 |
| 4 | Competitor comparison | 02 §3–§5 |
| 5 | Proposed CAT product identity | 03 §2, §4 |
| 6 | Pricing and monetisation strategy | 04 |
| 7 | Recommended multi-exam architecture | 05 §1–§2 |
| 8 | Proposed database schema | 05 §3–§4, §9.1 |
| 9 | API architecture | 05 §5 |
| 10 | CAT-specific feature specification | 03 §8, §10 |
| 11 | Admin dashboard changes | 05 §9 |
| 12 | Content ingestion strategy | 05 §7 |
| 13 | Security and access-control requirements | 05 §4.4, §8 |
| 14 | Go-to-market strategy | 02 §6, 06 §2 and Phase 6 |
| 15 | Phased implementation roadmap | 06 §3 |
| 16 | Development complexity estimates | 06 §3–§4 |
| 17 | Cost estimates | 06 §5, 04 §6 |
| 18 | Technical risks and mitigations | 06 §6 |
| 19 | Components that must NOT be changed | 01 §7 |
| 20 | Recommended first implementation milestone | 06 §8 |
| A1 | Two-family product strategy | 03 §1 |
| A2 | Brand architecture | 03 §2 |
| A3 | Student vs professional UX comparison | 03 §5 |
| A4 | URL and navigation architecture | 03 §3 |
| A5 | Subscription product catalogue | 04 §4 |
| A6 | Entitlement resolution architecture | 05 §4 |
| A7 | Proposed database schema changes | 05 §3–§4 |
| A8 | Razorpay integration implications | 05 §4.3 |
| A9 | Backend authorisation model | 05 §4.4, §8, §9.1 |
| A10 | Admin product segmentation | 05 §9 |
| A11 | Revenue projections for both families | 04 §6 |
| A12 | Cross-product bundling strategy | 04 §5 |
| A13 | Regression prevention plan | 06 §7 |
| A14 | Subagent allocation and cost-efficiency report | README §5 |
| A15 | Recommended implementation sequence | 06 §1, §3, §8 |
| Premium directive | Complaints, willingness to pay, design system, full journey, analysis engine, free/premium split, desktop/mobile specs, phased MVP | 02 §4; 03 §4–§8; 04 §4, §7; 06 §2 |

## 3. Key recommendations at a glance

| Question | Recommendation |
|---|---|
| Separate app, subdomain, section, or shared app with separate design system? | **Shared app, own route group and tokens at `/cat/`.** A subdomain would break shared sign-in (supabase-js session storage is per-origin) and split SEO authority |
| Own brand or endorsed? | **Endorsed** "Tabby Prep CAT"; A/B test the endorsement on the landing page; a standalone brand only on evidence |
| Exam configuration layer? | **Yes, typed config in `packages/contracts`**, with the DB as registry and per-paper overrides. No DB-driven rules engine |
| Entitlements | **Product-scoped** (`billing_products` → exams; `product_code` on plans and entitlements); one server-side resolver; `examId` always from the content row |
| Subscriptions | **Independent per family**, prepaid passes (no recurring mandates); all-access later and conditional |
| Microservices? | **No.** One API, one DB, additive schema |
| PYQs for CAT? | **Not until rights are clear.** Original CAT-pattern content |
| Build order | Foundation → content infra → mock experience → **sell (gate)** → analytics → launch |

## 4. Corrections to the brief's assumptions

- **"₹999 quarterly"** is more expensive per month than ₹299 monthly. Fix the ladder (04 §2).
- **"Annual"** is the wrong unit for a once-a-year exam; use a **season pass** to the result date (04 §2).
- **"Previous-year CAT examinations"** cannot be treated like JEE PYQs. There is no open official corpus and the rights are unclear (02 §1).
- **Competitor complaints** are not yet validated to the brief's standard (user reviews and community threads couldn't be fetched). Interviews are built into gate G0.
- **"Do not rely on a single isPremium boolean"** is right, and today's code *does* rely on one (`isPlus`). Fixing that is M1.

## 5. Subagent allocation and cost-efficiency report

The brief proposed 6–7 agents. **4 were used**, because several proposed scopes overlapped:

| Agent | Scope | Model | Output used in | Approx. tokens |
|---|---|---|---|---|
| Web audit (read-only Explore) | `src/` only: routes, exam assumptions, tokens, CBT/player, paywall, admin UI, SEO, onboarding | Sonnet | 01, 03, 05 §6 | ~66k |
| Backend audit (read-only Explore) | `apps/api`, `packages/*`, migrations, workers. **Excluded billing/entitlements**, which the lead read | Sonnet | 01, 05 | ~91k |
| CAT exam + competitors + pricing + complaints | Web research with citations | Sonnet | 02, 04 | ~127k |
| Go-to-market | Demographics, calendar, SEO, channels, tactics, adjacent exams, validation plan | Sonnet | 02 §6, 06 §2 | ~86k |
| Lead (this session) | Read billing/entitlement code directly; checked auth storage, CBT save path, family trigger; architecture, entitlements, pricing, design, synthesis | Opus | all | — |

**Merged or dropped, and why:**
- **Pricing research** was folded into competitor research, because both read the same pages.
- **Subscription architecture** was done by the lead, because it hinged on 4 billing files where precision mattered more than breadth.
- **UX/product design** is synthesis from the audits and market evidence, not separate research.
- **The database/backend agent** was merged with the existing-system audit on the backend side, to avoid two agents reading the same migrations.

**Where the lead overruled or corrected agent input:**
- The backend agent proposed `practice_sessions.section_state` jsonb. The lead chose `session_sections` + `session_responses` tables after verifying that the CBT posts answers only at final submit.
- The lead added the `questions_assign_family` trap (0022), the promo cross-family leak and the subdomain auth constraint, none of which the agents raised.
- The go-to-market agent's validation thresholds were kept but labelled as judgement calls.

**Known research gaps:**
- Reddit and Google Play were not machine-readable.
- No keyword-volume data.
- CAT copyright position unresolved.
- RC/DILR per-set counts unverified.
- Some prices are search summaries.
- All of these are marked in 02.

## 6. Decisions needed from the owners

1. Approve the **shared-app `/cat/` + endorsed brand** direction.
2. Approve **strategy C pricing** (or adjust) and the **₹1,199 early-bird pre-sale** as the willingness-to-pay test.
3. Accept that **JEE roadmap velocity drops** for about 4–5 months at half-time if all gates pass.
4. Commission the **legal opinion** on CAT question use, and ask a CA about GST registration and inclusive pricing.
5. Approve **content budget phase 1** (about ₹2 lakh, 3 mocks + drills) after G0.
6. Approve adding a **family-scoped section to CLAUDE.md** (the current §10–11 describe a single global identity and mascot policy).
7. Confirm **migration numbering** and who owns which Phase 1 pieces between the two developers.
