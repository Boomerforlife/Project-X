# 02: CAT market research and competitor comparison

Researched 2026-12-05 (after CAT 2026, held 29 Nov 2026). Every figure below has a source and the date seen. **Verified** means read on the source page. **Reported** means it came from a secondary or search-summary source. **Estimate / unverified** is labelled as such. Competitor prices change constantly and sale pricing is aggressive. Re-check before any pricing decision.

Known evidence gaps:
- Reddit and Google Play blocked automated reading, so complaint evidence is thinner than wanted.
- No keyword-volume or Google Trends data was obtained.
- The copyright position on CAT question papers is **unresolved**.

## 1. The exam

| Item | Finding | Status / source |
|---|---|---|
| CAT 2026 | 29 Nov 2026, 3 slots, convened by IIM Indore. Fee ₹2,700 (₹1,350 reserved). Result expected first week of Jan 2027; one portal says ~21 Dec | Reported: [Careers360](https://www.careers360.com/mba/articles/cat-2026-notification-out-what-changed-and-what-stayed-exactly-the-same-this-year) (updated 15 Sep 2026); [Masai](https://www.masaischool.com/resources/mba-entrance-exam-dates-2026-27). Confirm on iimcat.ac.in |
| Structure | 3 sections, VARC, DILR, QA; **40 min each, no switching**, 120 min total | Reported, Careers360 (same page). Pattern unchanged from 2025 |
| Questions | ~68 (VARC 24, DILR 22, QA 22) = 204 marks. PW says 66 (DILR 20), so sources conflict | [Careers360](https://bschool.careers360.com/articles/cat-exam-pattern), [PW](https://www.pw.live/mba/exams/cat-exam-pattern-2025) |
| Marking | +3 correct; −1 wrong MCQ; **0 negative for TITA** (type-in-the-answer) | Reported, Careers360 |
| TITA share | CAT 2025 slot 1: ~23 TITA per IMS vs ~18–20 per Testbook | [IMS](https://www.imsindia.com/cat-2025-slot-1-analysis/), [Testbook](https://testbook.com/news/cat-exam-analysis-2025-slot-wise/) |
| RC passages / DILR sets | Typically 4 RC passages; DILR in sets of several questions. **Exact per-set counts unverified** | Unverified. Must be confirmed from official mock/response sheets before building the mock template |
| Normalisation | Scores normalised across slots; official method text not found | Unverified |
| Registrations | CAT 2025 ≈ 2.95 lakh registered, ≈ 2.58 lakh appeared (86%). CAT 2024 ≈ 3.29 lakh registered, ≈ 2.93 lakh appeared | Reported: [Careers360](https://news.careers360.com/cat-2025-recorded-86-pc-attendance-around-258-lakh-candidates-appeared-iim-mba-exam-answer-key-result-iimcat-ac-in), [PW](https://www.pw.live/mba/exams/how-many-candidates-registered-for-cat-2025-check-competition) |
| Past papers | IIMs do **not** publish open question papers. Candidates see their own paper via the response sheet during that cycle. Public "PYQ" PDFs are memory-based or third-party | Reported: [Collegedunia](https://collegedunia.com/articles/e-242-official-cat-previous-year-papers-iim-website-download), [MSM Unify](https://msmunify.com/in/exams/cat/question-papers) |
| Copyright | **Not found.** No source on IIM terms for reproducing questions | **Legal question for the owners.** See risk R1 in 06 |

**Product implications**
1. CAT is a **3-section, 40-minute-lock, mixed MCQ/TITA** exam. Server-enforced section timing is table stakes, not a premium feature.
2. TITA answers in QA and DILR are numeric. VARC TITA (para-jumble order such as "2413", odd-sentence-out number) is also digit strings. The existing `NUMERICAL` type with `negative_marks = 0` covers TITA (`packages/shared/src/answers.ts:62-75`). Non-numeric TITA is not needed for the MVP.
3. Unlike JEE Main, **there is no clean, official, reproducible PYQ corpus**. The JEE playbook (official PYQs + official keys + worked solutions + SEO question pages) does not transfer directly. CAT content will be mostly **original** mocks and practice, written or verified by high-percentile humans. This is the single biggest cost and risk of the vertical.

## 2. Audience

| Signal | Finding | Source |
|---|---|---|
| Pool size | ~2.9–3.3 lakh registrants/year, declining 2024 → 2025 | as above |
| Gender | ~37% women registered (CAT 2025) | [Cracku](https://cracku.in/cat-2025-toppers-analysis/) (reported) |
| Engineers | ~42% of 2024 registrants (estimate; no official number). Among CAT 2025 discipline toppers, 23 of 64 were engineers | [Collegedunia](https://collegedunia.com/news/e-242-check-cat-registration-trends-over-the-years) (estimate), [Careers360](https://bschool.careers360.com/articles/cat-2025-result-state-wise-toppers-delhi-leads-engineers-25-percent-vs-non-engineers-75-percent-male-vs-female) |
| IIM intakes | Diversifying. IIM-B engineers 78% → 71% and women 28% → 37% across 2021–2025 batches; IIM-Indore 2026–28 batch 54% women; work-experience share 70%+ at IIM-A/Trichy, ~34% at IIM-Indore | [Careers360](https://news.careers360.com/cat-2025-exam-iim-calcutta-mumbai-indore-bangalore-sambalpur-lucknow-mba-admission-female-enrolment-rise-engineer-work-experience), [Business Today](https://www.businesstoday.in/education/story/54-women-from-non-engineering-backgrounds-iim-indores-2026-28-batch-is-its-most-gender-diverse-yet-539900-2026-06-30) |

The audience is final-year students plus 1–3-year working professionals, often non-engineers, mobile-heavy for practice and laptop-first for mocks. **Working professionals are time-poor.** This supports the "focused, low-clutter, high-signal analysis" positioning.

## 3. Competitor comparison

| Provider | Model | Headline prices (INR) | Mocks | Free tier | Notable | Source / date |
|---|---|---|---|---|---|---|
| **Cracku** | Mocks, daily practice, courses | Mock series ₹1,199 *(sale, to 10 Jan 2027; earlier ₹2,499–2,999)*; Self Study ₹4,999; live ₹9,999 (list ₹49,999); Complete ₹14,999; 3-mock ₹99, 5-mock ₹199 | 25 full | 3 free mocks, 100+ free topic tests | All-India percentile, video solutions, 22.5k-question bank | Verified [cracku.in/cat/upgrade](https://cracku.in/cat/upgrade) 2026-12-05; [Masai](https://www.masaischool.com/resources/cat-mock-tests-free-and-paid-compared) |
| **2IIM** | Course + mocks | Mock pack ₹2,699 (list ₹3,199), 30 mocks; full test series ₹1,499 (list ₹1,999); course ₹20–30k | 30 | 3 free mocks, free All-India mock | Percentile insights, YouTube solutions | Verified [2iim.com/mockcat](https://2iim.com/mockcat) 2026-12-05 |
| **IMS** | Test series, self-learning, live | SimCAT Core ₹7,450 / Plus ₹8,750 / Ultimate ₹10,750 (+18% GST); CATapult ₹26,950–35,950; waivers 30–40% | up to 40 SimCAT + 30 sectionals | not read | "AI insights", adaptive practice; SimCAT praised as close to real difficulty | Verified [imsindia.com/cat-programs](https://www.imsindia.com/cat-programs/) |
| **T.I.M.E.** | AIMCAT series, courses | AIMCAT Elite ₹1,750, Turbo ₹3,750, Ultra ₹4,450, Superior ₹7,250 (incl. GST); course ~₹34,950 | 30–135 | not found | Large benchmarking pool; often called tougher than CAT | Reported [AcademyCheck](https://academycheck.com/blog/best-cat-mock-test-series-in-india-fees-features-complete-comparison) 14 Jul 2026 |
| **Career Launcher** | Test series, courses, in-centre mocks | Standard price not found; ₹999 for premium-college students; online course ~₹16,000; in-centre "Open CDC" mock ₹149–449 + GST | 30+ full, 40+ sectional | 5 free mocks | Exam-realistic centre mocks, self-reported "97.7%" predictor accuracy | [CL](https://www.careerlauncher.com/cat-mba/testseries/), [Careers360](https://www.careers360.com/mba/articles/cat-coaching-fees) |
| **Unacademy** | Batches, test series | Starter 16 mocks ₹149 (est.); Plus from ~₹3,542/month (est.); course ₹22,550 | 30 CAT + 25 OMET | free all-India mock | Proctored CBT series | [Unacademy](https://unacademy.com/content/cat/unacademy-mock-test-for-cat-2026/) |
| **iQuanta** | Course + mocks | Bundles ₹55–60k (mocks ₹5–6k); course ₹27,899; crash ₹13,499 | 35 full + 45 sectional | free daily target, call predictor, ~200k WhatsApp group | Video solution per question | Reported (search summary of iquanta.in) |
| **Rodha** | Hinglish courses | CAT 2027 batch ₹28,999; Booster ₹7,999 | unresolved | free CAT 2027 course on YouTube | Strong free YouTube | [press release](https://easternherald.com/press-release/rodha-opens-cat-2027-r1-hinglish-comprehensive-batch-with-xat-snap-and-nmat-preparation-included/) 30 Oct 2026 |
| Others | Elites Grid ₹28–35k; Hitbullseye crash ₹14,999; PW MBA Wallah ₹10–15k; Testbook Superpack ₹7,999 / pass ₹499; CATKing ₹10–25k | | | | | [MBAUniverse](https://drupal.mbauniverse.com/node/1390), [Careers360](https://www.careers360.com/mba/articles/cat-coaching-fees) |

### Price bands for mock-only products (the band we compete in)

| Band | Examples |
|---|---|
| < ₹500 | Cracku 3–5-mock packs ₹99–199; Unacademy starter ₹149; CL centre mock ₹149–449; Testbook pass ₹499 |
| ₹1,000–3,000 | **2IIM ₹1,499 / ₹2,699; Cracku ₹1,199 (sale); T.I.M.E. Elite ₹1,750**; IMS 15-mock ₹2,950 + GST |
| ₹3,500–6,000 | T.I.M.E. Turbo/Ultra; IMS 30-mock ₹5,950 + GST |
| ₹7,000–13,000 | IMS SimCAT Core–Ultimate (₹8.8–12.7k incl. GST); T.I.M.E. Superior |
| Courses | ₹14k–35k (live/video); bundles to ₹60k |

**Reading the market**
- The mass mock market sits at **₹1,200–2,700 per season**. Premium institutional mock series (IMS, T.I.M.E.) charge **₹4k–13k**, and the premium is justified by *benchmark pool size* and *calibration*, not by UX.
- Nobody competes on *experience quality*. A product that looks and feels premium, with honest calibration, could price at the top of the mass band without needing the IMS-size pool.

## 4. What aspirants complain about and pay for

| # | Observation | Evidence quality |
|---|---|---|
| 1 | **Difficulty mismatch:** AIMCAT seen as "trap-style"/tougher than CAT; T.I.M.E. "too difficult" | Competitor blog [CATMock](https://www.catmock.com/blog/aimcat-vs-simcat-vs-catmock/) (5 Sep 2026); old Careers360 Q&A. **Weak** (rival-authored) |
| 2 | **Calibration is what is praised:** SimCAT "closely calibrated to actual CAT difficulty" | Same source. **Weak** |
| 3 | Cracku/iQuanta mocks positioned as "additional exposure", not calibrated | Competitor claim, [CATKing](https://catking.in/blog/best-cat-mock-series-2026). **Weak** |
| 4 | **Refund friction** (Career Launcher: unrefunded, 40% deductions) | [ConsumerComplaints](https://www.consumercomplaints.in/bycompany/career-launcher-a106321.html), 39 listings, 2016–2023. **Medium, but old** |
| 5 | **Unreachable support** after a ₹1,299 mock purchase | same, 2019 |
| 6 | **Spam/marketing messages** continuing after complaints | same, 2020 |
| 7 | **Low perceived value** ("test series only… from any book shop") | same, 2019 |
| 8 | **Broken website/feedback** | same, 2020 |
| 9 | **Percentile predictors are unreliable**; Careers360 says none is accurate. Vendor accuracy claims are self-reported | [CL](https://www.careerlauncher.com/blogs/cat-mba/cat-percentile-predictor/); Careers360 |
| 10 | Score→percentile mapping varies a lot by year | Careers360 commenter (search summary) |

**What people pay for, per vendor marketing:**
- exam-realistic interface (CL markets the 40-minute lock and admit-card checks)
- per-question video solutions (iQuanta, IMS)
- benchmark pool size (T.I.M.E.)

**Validation still needed:** these observations do **not** yet meet the brief's bar of "validated through user reviews and community discussions". Before Phase 3, run 10–15 short interviews with aspirants (recruit via r/CATpreparation, ~100k members) and read 100 recent Play Store reviews of Cracku, 2IIM, IMS myIMS and T.I.M.E. by hand. The interview script is in 03 §9.

## 5. Percentile estimation in the market

- Vendors map score → percentile from **their own mock-taker pool**, sometimes adjusted with prior-year CAT score/percentile tables. Career Launcher claims slot normalisation.
- Public score-vs-percentile tables exist (Collegedunia, BMU) but are third-party and were not verified.
- The official scorecard is the only ground truth, and the IIMs do not publish a score→percentile curve.
- **Implication for us (CLAUDE.md principle 4):**
  - show a **range** with a stated method, pool size and confidence, never a point percentile;
  - show no percentile at all until the pool for that mock is large enough;
  - never claim accuracy we have not measured against real results.

## 6. Go-to-market research summary

| Topic | Finding | Source |
|---|---|---|
| Prep calendar | Vendor advice: start the full test series around August, sectionals 6+ months out, 8–10 full mocks in the final month. No purchase-timing survey found | [CL](https://www.careerlauncher.com/blogs/cat-mba/ideal-time-for-cat-mock-tests/), [Careers360](https://www.careers360.com/mba/articles/cat-mock-test-calendar-2026) |
| Season shape (inference) | Jul–Oct surge; Nov exam spike; Dec–Jan OMET season (XAT 3 Jan 2027, SNAP Dec, NMAT window to 20 Dec); **Jan–Mar early-starter/dropper planning window**; Apr–Jun pre-season | Dates reported by [Masai](https://www.masaischool.com/resources/mba-entrance-exam-dates-2026-27); shape is inference |
| Communities | r/CATpreparation ~100k members ([InsideIIM, 22 May 2025](https://insideiim.com/community-spotlight-how-r-catpreparation-is-helping-aspirants)); its Discord ~1.7k; incumbents run WhatsApp groups (iQuanta ~200k claimed) and free YouTube | as cited |
| Acquisition tactics | Free All-India mock with rank (2IIM, iQuanta, Unacademy); 3–5 free mocks (Cracku, 2IIM, CL); steep premium-college discounts (CL ₹999); percentile predictors (crowded: 10+ sites) | as cited in §3 |
| SEO | "CAT percentile predictor" and "free CAT mock" head terms are crowded. Long-tail **topic practice with worked solutions** (RC, DILR sets, QA chapters) is less contested and matches our existing question-page strength | inference; check volumes in Keyword Planner and Google Trends |
| Adjacent exams | CAT/XAT/SNAP/NMAT/CMAT share most quant, verbal, LR and DI. XAT adds Decision Making, CMAT adds Innovation. "70–80% overlap" is a coaching claim with no method. GMAT Focus overlaps less (adaptive format) | [Careers360](https://www.careers360.com/mba/articles/cat-vs-xat-vs-snap-vs-cmat-important-topics-2027-mba-entrance-exams), [CATKing](https://catking.in/public/blog/which-mba-exam-to-attempt-2026) |

## 7. Differentiation opportunities (evidence-led)

1. **Exam-faithful CBT with a server-enforced 40-minute lock**, at mass-market price. CL sells realism for ₹149–449 *per centre mock*.
2. **Honest percentile:** a range plus method plus pool size, instead of a confident fake number. This turns a known weakness of every competitor into trust.
3. **Analysis that tells you what to do next:** selection quality, time sinks, set choice, negative-mark cost. Today's analysis upsells are mostly per-question videos.
4. **Measured difficulty labels** on every mock and set from real accuracy data, against the most repeated complaint (mismatched difficulty).
5. **Trust as a feature:** a plain refund policy, no sales calls, no spam, transparent prices. The CAT market's complaint record is about exactly these things.

## 8. Payments reference

Razorpay, verified [razorpay.com/pricing](https://razorpay.com/pricing) 2026-12-05:
- Standard fee on domestic cards, UPI, netbanking and wallets: **2% + 18% GST on the fee (≈ 2.36%)**.
- Subscriptions on cards: 0.9% + platform fee (one Razorpay blog says 0.99%; unresolved). UPI and e-mandate subscriptions: priced on request.
- No setup, AMC or refund fees.
