# Ad monetisation research — tracker

Coordinator: main agent. Started 2026-12-05. Research only: no ad code, no sign-ups, no production changes.

## Known facts going in (from the repo and project notes)
- AdSense publisher account exists (`ca-pub-2970121715798701`); site review requested 2026-11-19. **Checked in the AdSense console 2026-12-05: tabbyprep.in is still "Getting ready" (16 days), ads.txt "Authorized", status last updated 19 Nov 2026.** No ads are serving.
- AdSense script already loads site-wide except policy-blocked routes (CBT, practice session, auth, checkout, account, admin, legal) and Plus users (`src/components/ads/SiteAdScript.tsx`, `src/lib/ads/policy.ts`).
- Auto ads ON (anchor + side rail; vignette OFF), page exclusions for /cbt/ /practice/session/ /login/ /signup/ /onboarding/ /pricing/ /pay/ /billing/ /account/ /admin/.
- Analytics: cookieless first-party daily counters (`src/lib/analytics.ts`); Search Console 2026-12-05: 540 pages indexed, impressions fell to single digits/day after 2026-11-25. Traffic is very low and not yet measured in pageviews per month.
- Operator: unregistered sole proprietorship ("First In First Out Studio"), India.

## Workstreams
| # | Agent | Output file | Status |
|---|---|---|---|
| 1 | Eligibility & approval | APPROVAL_RESEARCH.md | done |
| 2 | India revenue & RPM | INDIA_REVENUE_MODEL.md | done |
| 3 | Brand safety & ad quality (veto) | AD_QUALITY_AND_POLICY.md | done |
| 4 | Payments | PAYMENT_RELIABILITY.md | done |
| 5 | AdSense compatibility & compliance | ADSENSE_COMPATIBILITY.md | done |
| 6 | Technical audit (read-only) | TECHNICAL_INTEGRATION_AUDIT.md | done |
| 7 | Red team | RED_TEAM_REVIEW.md | done (incl. Phase 5) |
| — | Coordinator | EXECUTIVE_SUMMARY, NETWORK_COMPARISON, SOURCES_AND_EVIDENCE, FINAL_RECOMMENDATION, provider_comparison.csv | done |
