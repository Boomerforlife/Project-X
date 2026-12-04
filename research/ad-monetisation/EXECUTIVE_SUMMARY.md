# Executive summary: ad monetisation for Tabby Prep

2026-12-05 · Research only (no code, sign-ups or production changes) · Awaiting owner review

## Recommendation

**Keep Google AdSense as the only ad network. Fix the exam-adjacent ad leaks before ads start serving. Add nothing else until traffic is about 1M pageviews a month.**

- **AdSense status:** the application is already in. On 2026-12-05 the console showed tabbyprep.in "Getting ready" (day 16 of Google's stated 2–4 weeks), with ads.txt Authorized.
- **Why AdSense:** it is the only provider that clears all three:
  - documented advertiser controls we can set ourselves (needed for a site full of minors);
  - no traffic minimum for an Indian sole proprietor;
  - reliable monthly payment.
- **Avoid:** Adsterra, Monetag/PropellerAds, HilltopAds, Adcash, Bidvertiser and MGID.
  - Their formats (popunder, push, smartlink, clickbait native) break the owner's rules.
  - Pop-unders would also disqualify the site from AdSense.
  - Monetag/PropellerAds and Adsterra have documented malvertising incidents.
- **Out of reach today:** Ezoic, Publift, Setupad, Raptive, Mediavine, Taboola, Outbrain, AdPushup. Their thresholds are far above current traffic, or they require Western traffic.

## The uncomfortable part

**No provider fully meets "clean + decent Indian revenue + reliable payment" today.** The weak link is revenue, and it comes from traffic, not from the network.

| Monthly pageviews (assumption) | Conservative | Moderate | Optimistic |
|---|---|---|---|
| 10k | ₹240 | ₹720 | ₹1,800 |
| 100k | ₹2,400 | ₹7,200 | ₹18,000 |
| 1M | ₹24,000 | ₹72,000 | ₹1,80,000 |

These figures assume:
- RPM of ₹40 / ₹120 / ₹300 per 1,000 ad-eligible pageviews (non-personalised, mobile-heavy, Indian);
- 60% of pageviews ad-eligible.

They are estimates. No verified Indian publisher earnings were found for any network.

**Comparison with Plus:** one ₹499 annual Plus sale is worth about 7,000 pageviews of ads. Search recovery and Plus conversion matter more than the choice of ad network.

## Things found in the code that need fixing before ads serve

From TECHNICAL_INTEGRATION_AUDIT.md and the red-team review, with file references in FINAL_RECOMMENDATION.md P0-1:
- **Untimed Test-mode attempts show an ad.** The in-practice ad shows whenever there is no timer, not only in Learning mode.
- **`/results/` shows an ad straight after a CBT.**
- **`/plan/` and the diagnostic allow ads,** contrary to the policy's own header comment.
- **Ad scripts persist into `/cbt/` on client-side navigation.** Only anchors and side rails are hidden.
- **The privacy page says practice sessions have no ads,** which is not true today.

## Weighted comparison (top of table)

| Provider | Weighted (1–10) | Evidence coverage | Safety verdict |
|---|---|---|---|
| Direct sponsorship (books/stationery) | 7.50 | 80% (revenue unknown) | Conditional |
| **Google AdSense** | **7.30** | **100%** | **Conditional** |
| Amazon Associates India | 6.35 | 100% | Pass, but the child-directed-site clause needs checking |
| Media.net | 5.38 | 80% | Conditional (unverified) |
| Ad Manager via MCM partner | 5.31 | 80% | Conditional |
| Adsterra | 4.35 | 100% | **VETO** |
| Monetag / PropellerAds | 4.50 | 80% | **VETO** |

Full table: NETWORK_COMPARISON.md and provider_comparison.csv.

## Files

| File | What it holds |
|---|---|
| FINAL_RECOMMENDATION.md | Decision, ten answers, **WHAT WE SHOULD ACTUALLY DO NEXT**, 30-day plan |
| NETWORK_COMPARISON.md / provider_comparison.csv | Weighted matrix, vetoes, disqualifications |
| APPROVAL_RESEARCH.md | Eligibility and onboarding (agent 1) |
| INDIA_REVENUE_MODEL.md | RPM evidence and scenarios (agent 2) |
| AD_QUALITY_AND_POLICY.md | Brand safety, formats, veto verdicts (agent 3) |
| PAYMENT_RELIABILITY.md | Payouts for an Indian sole proprietor (agent 4) |
| ADSENSE_COMPATIBILITY.md | Coexistence matrix, Google policy, India regulation (agent 5) |
| TECHNICAL_INTEGRATION_AUDIT.md | Read-only code audit and network-agnostic design (agent 6) |
| RED_TEAM_REVIEW.md | Case against, including the Phase 5 challenge of this recommendation (agent 7) |
| SOURCES_AND_EVIDENCE.md | All source URLs with labels, and the coordinator's resolved contradictions |
| RESEARCH_TRACKER.md | Method and workstream status |
