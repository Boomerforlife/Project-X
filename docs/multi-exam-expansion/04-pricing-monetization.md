# 04: Pricing, packaging, bundling and revenue scenarios

All prices are INR, **GST-inclusive** for the customer, sold as **prepaid passes**: the existing one-time Razorpay Orders model. This proposal does not change student pricing.

## 1. Constraints and anchors

- **Student family stays exactly as is:** Plus ₹59 / 30 days, ₹149 / 90 days, ₹499 / 365 days, Launch ₹29. That covers the free full-paper quota, rewarded ads and AdSense. Nothing in this document raises a student price or narrows the student free tier.
- **Competitor anchors** (02 §3):
  - mass mock series ₹1,199–2,699 per season (Cracku sale, 2IIM, T.I.M.E. Elite ₹1,750)
  - institutional premium mock series ₹4k–13k (T.I.M.E. Turbo+, IMS SimCAT)
  - courses ₹14k–35k
- **What we sell at launch:** mocks, practice and analysis, with no videos, live classes or mentoring. We therefore compete against mock series, not courses.
- **Our edge:** experience quality, honest calibration and analysis. **Our weakness:** a new brand with a small benchmark pool. The price should sit in the upper half of the mass band, not in the institutional band.

## 2. The owner's hypotheses, evaluated

| Hypothesis | Assessment |
|---|---|
| ₹299 monthly | ✔ Good entry price; low commitment for "try a month before the season". |
| ₹999 quarterly | ✗ **Inverted ladder.** ₹999 / 3 = ₹333 per month, which is *more* than monthly ₹299. Nobody would choose it rationally, and it makes the ladder look careless. Use ₹749–799. |
| ₹1,799 annual | ✔ Right number, wrong unit. CAT is a once-a-year exam, so a "365 days" pass bought in June expires mid-way through the next cycle. Sell a **Season pass** valid until the CAT 2027 result (e.g. 15 Jan 2028). Schema note: needs a fixed end date on plans (05 §3). |

## 3. Three strategies

| | A. Affordable entry | B. Premium competitive | **C. Hybrid freemium + premium (recommended)** |
|---|---|---|---|
| Free | 2 full mocks + sectionals, generous drills | 1 sectional only | 1 full mock + 3 sectionals + free drill subset + layer-1 analysis, forever |
| Pro monthly | ₹149 | ₹499 | **₹299 / 30 days** |
| Pro 3-month | ₹399 | ₹1,299 | **₹799 / 90 days** |
| Pro season | ₹999 | ₹2,999 | **₹1,799** (founding early-bird **₹1,199**, first 300 buyers, waitlist only) |
| Complete season | n/a | ₹4,999 | **₹2,999**, introduced only when its features exist (v1.2) |
| Positioning | "Cheapest decent CAT mocks" | "IMS quality at T.I.M.E. price" | "Premium CAT preparation, without premium coaching prices" |
| Risk | Signals low quality; ARPPU too low to fund original content (§6); Cracku's sale price undercuts anyway | No brand or benchmark pool to justify it; slow trust building; high refund risk | Needs a real free tier that proves quality; content costs must be phased |
| Fit with our evidence | Weak | Weak for year 1 | Strong |

**Why C:**
- The free tier lets the product's quality (UX, analysis) do the selling. Market evidence says buyers judge *mocks and analysis*, which they can only judge by using them.
- ₹1,799 sits inside the mass band, below 2IIM's ₹2,699 pack and level with T.I.M.E. Elite. That is defensible for a better experience and not defensible above ₹2,999 until our pool and calibration are proven.
- The early-bird ₹1,199 matches Cracku's current sale price and is offered only to waitlist members, as the willingness-to-pay test (06 §2).
- The per-month ladder is monotonic: ₹299 → ₹266 → ~₹150.

## 4. Plan catalogue (strategy C)

| Plan | Price / duration | Mocks | Practice | Analysis | Other |
|---|---|---|---|---|---|
| **CAT Free** | ₹0, no expiry | 1 full + 1 sectional per section | Free drill subset (~25% of bank) + all public practice sets | Layer 1 (scorecard, solutions) | Mistake log for the last 30 days; weekly email opt-in |
| **CAT Pro** | ₹299 / 30 d · ₹799 / 90 d · ₹1,799 season | **All mocks released in the season**, published on a public release calendar (target ≥ 10 full + 15 sectionals by Oct 2027; never promise more than is scheduled) | Full bank; unlimited re-attempts | Layers 1–3: decisions, trends, percentile *range* when the pool qualifies | Full mistake log + spaced re-attempts; mock comparison |
| **CAT Complete** *(v1.2)* | ₹2,999 season | Pro + OMET packs (XAT Decision Making, SNAP speed sets) as they are released | Adaptive drills | Layer 4: adaptive weekly plan | Early access to each new mock (48 h); data export |

- **AI assistance:** none in any CAT tier at launch (03 §10). If added later, Complete gets it with a monthly cap, since it is a variable-cost feature.
- **Upgrade incentives (honest ones):**
  - After the free full mock, layer 2 shows **one** real decision insight in full ("you spent 9 min on 2 questions that 70% of test-takers skipped"), with the rest summarised as counts.
  - The season pass shows its per-month equivalent.
  - No countdown timers or fake scarcity. The early-bird cap is a real count shown from the server.
- **Refund policy (a trust feature):**
  - full refund within 7 days if fewer than 2 mocks have been started;
  - pro-rata refund on request if the published mock calendar slips by more than 30 days.
  - The existing refund webhook flow handles this; the scoping changes are in 05 §4.

## 5. Subscriptions: independent, unified or bundles?

| Model | Verdict |
|---|---|
| **Independent per product family** | ✔ **Recommended.** CAT Pro and Student Plus are separate products; buying one never grants the other. Different buyers, different value, different price points. |
| Unified Tabby Prep subscription | ✗ Either over-charges students or under-charges CAT, and it breaks the "never raise student prices" principle. |
| Cross-family bundle (JEE + CAT) | ✗ The audiences are about 4 years apart in age. There is no evidence of joint demand, and it would mean marketing a premium adult product to minors. |
| **Professional All Access** | ⏸ Only when at least two professional exams are live *and* data shows ≥ 10% of paying Professional users target two or more of them. Price at ~1.4–1.6× the most expensive single season pass. The entitlement model (05 §4) supports it with no schema change: a product that grants several exams. |
| OMET packs (XAT/SNAP/NMAT) | Inside CAT Complete, not separate products. Same audience, same season, and shared question bank and taxonomy. |

**Coupons:** reuse `billing_promo_codes`. `plan_codes` already restricts a code to CAT plans. Use cases:
- college-society codes for premium-college students (CL's ₹999 tactic, 02 §6)
- creator codes, with attribution through `promo_code` on the order

**Trials:** no time-based trial at launch; the free tier is the trial. If needed later, issue a 7-day `PROMO` entitlement scoped to `cat_pro` with the existing grant path.

**Recurring billing:** stay on prepaid passes. The market is UPI-heavy, Razorpay's UPI/e-mandate subscription pricing is "on request" (02 §8), and passes give us "renewal = buy again" with no mandate failures to handle. Revisit only if monthly-pass repurchase rates show real churn caused by the friction of paying again.

## 6. Unit economics and revenue scenarios

### 6.1 Assumptions (labelled; replace with real data as it arrives)
- **Net factor per ₹ of list price:**
  - if GST-registered (18% inclusive): × 1/1.18; Razorpay ≈ 2.36%; refunds ≈ 3%. **Net ≈ 0.80**
  - if not GST-registered: **≈ 0.95**
  - Whether registration is needed (aggregate-turnover thresholds) is a question for the owners' CA.
- **CAT paid mix:** 50% season (blended ₹1,700 incl. early-birds), 30% 3-month ₹799, 20% monthly (avg 1.5 purchases ≈ ₹449). **ARPPU ≈ ₹1,180.**
- **Content cost per full original mock** (68 Q: ~4 RC passages, ~8 VA, ~5 DILR sets, ~22 QA, with solutions and a second-person review). These are **planning assumptions, not quotes**:
  - ~₹300 per QA question
  - ~₹2,500 per RC passage with questions
  - ~₹200 per VA question
  - ~₹3,000 per DILR set
  - +25% review
  - **≈ ₹40,000 per full mock.** A sectional is ≈ ⅓ of that. AI-assisted drafting (05 §7) could plausibly cut writing cost 30–50%, but not review. Get 3 freelancer quotes (CAT 99+ percentilers or IIM students) before committing.

### 6.2 CAT, first season (Jan 2027 → Jan 2028)

| Scenario | Sign-ups | Paid conv. | Payers | Gross | Net (×0.80) |
|---|---|---|---|---|---|
| Conservative | 3,000 | 3% | 90 | ₹1.06 L | ₹0.85 L |
| Base | 15,000 (~5% of registrants) | 4% | 600 | ₹7.08 L | ₹5.66 L |
| Upside | 40,000 | 5% | 2,000 | ₹23.6 L | ₹18.9 L |

**Content budget against revenue:**
- 10 full + 15 sectionals ≈ (10 + 5) × ₹40k ≈ **₹6 L** at assumed rates, plus a drill bank.
- **The base case only roughly breaks even on content in year 1.**
- Content is a reusable asset: year-1 mocks become year-2 practice and seed a calibrated pool. But this is the reason the roadmap gates content spend behind a pre-sale (06 §2): commission **3 mocks** first, and the rest only when pre-sales and waitlist thresholds are met.

### 6.3 Student family (unchanged pricing)
The student model is volume + ads: ARPPU ≈ ₹100–250 across ₹29–499 passes, plus AdSense on free browsing. The same formula applies:

`net = sign-ups × paid conversion × ARPPU × net factor + ad revenue`

**Use the live numbers from `/admin/`** (registrations, paid orders, AdSense earnings) rather than assumptions. This document does not invent them.

The point for planning: **CAT's revenue per payer is ~5–10× a student payer's**, while CAT's content cost per question is far higher (no official PYQ corpus). The families need separate P&L lines in admin (05 §9).

## 7. Feature gating summary

| Capability | Free | Pro | Complete |
|---|---|---|---|
| Public practice sets, topic hubs | ✔ | ✔ | ✔ |
| Full mocks | 1 | all in season | all + early access |
| Sectional mocks | 1 per section | all | all |
| Drill bank | ~25% | 100% | 100% + adaptive |
| Analysis layer 1 (scorecard, solutions) | ✔ | ✔ | ✔ |
| Layer 2 (decisions) | 1 insight preview | ✔ | ✔ |
| Layer 3 (trends, weak topics, percentile range) | – | ✔ | ✔ |
| Layer 4 (adaptive plan) | – | – | ✔ |
| Mistake log + spaced re-attempts | 30 days | ✔ | ✔ |
| OMET packs | – | – | ✔ |
| Ads | **none** | none | none |

These features map to server-side `FeatureKey`s scoped by product (05 §4). The web only renders what `/entitlements?exam=cat` returns.
