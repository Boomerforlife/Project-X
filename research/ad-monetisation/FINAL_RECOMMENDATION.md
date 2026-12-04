# Final recommendation: ad monetisation partner for Tabby Prep

Date: 2026-12-05. Status: **research only, awaiting owner review.** Nothing in this file has been implemented. No accounts were created, no terms accepted, no ad code added.

## The decision

**Keep Google AdSense as Tabby Prep's only ad network.** Do not add a second network now.

AdSense is the only provider that meets all of these together:
- it passes the brand-safety review (conditionally);
- it accepts a new, low-traffic Indian site;
- it pays an Indian sole proprietor reliably.

The application is already in. On 2026-12-05 the console showed tabbyprep.in as **"Getting ready"** (day 16 of a review Google says can take 2–4 weeks), with ads.txt "Authorized". It is waiting, not rejected.

Ads are a secondary revenue line. At current traffic they will earn very little whichever network is used. One annual Plus sale (₹499 seed price) is worth about the same as **7,000 pageviews** of ad revenue at the moderate RPM (₹120 per 1,000 ad-eligible pageviews, 60% of pageviews ad-eligible). The bigger levers are search recovery and Plus conversion.

### Addendum E: does any provider deliver all three?

| Requirement | AdSense | Every other option |
|---|---|---|
| Clean, student-safe ads | **Yes, if configured.** It has self-serve category, advertiser-URL and per-ad blocking. Google's India policy still allows some gambling-adjacent ads (Rummy), so we have to block them ourselves. | Pop/push networks: vetoed. MGID, Infolinks, Vdo.ai, Colombia: no documented controls. |
| Decent monetisation of Indian educational traffic | **Not yet.** Estimated RPM is ₹40–300 (moderate ₹120) per 1,000 ad-eligible pageviews, and non-personalised ads for minors pull it down. This is a traffic problem, not a network problem. | No network has better *evidenced* Indian RPM. Adsterra's own India figure is $0.21 CPM. |
| Reliable payment to an Indian publisher | **Yes.** Pays monthly (21st–26th) from Google Asia Pacific, Singapore. | Pop networks: low minimums only via PayPal, WebMoney or crypto, plus ban-before-payout complaints. Premium partners: out of reach. |

**No provider fully meets all three today.** AdSense meets two and is the only one that can meet the third as traffic grows. It is the safest compromise, and the best available option outright.

## Answers to the ten questions

1. **Which provider to apply to first?** Google AdSense. It is already applied, so do not resubmit or delete and re-add the site; Google says that can delay review. If it still shows "Getting ready" on **2026-12-17** (4 weeks), check the Policy centre and contact AdSense support.

2. **Which two backups?** Neither is reachable at today's traffic, and that is the honest answer.
   - **Backup 1:** Google Ad Manager through a Google-certified MCM partner. AdPushup is India-based. Consider it from about **1M pageviews a month**, and only with written confirmation that Google's category blocks carry over to all demand. Reported minimums are far above current traffic, and MCM means giving up direct AdSense control.
   - **Backup 2:** Media.net (contextual display). Consider it only after written confirmation of advertiser category controls and India demand. Its demand leans towards US, UK and Canada traffic, and no official India terms were found.
   - **Non-network supplement, possible sooner:** direct sponsorship from **book and stationery publishers only**, sold as a fixed-fee placement, hand-vetted, with no rank or selection claims. Coaching institutes are excluded. Their outcome promises clash with product principle 4 (no fake performance promises), they compete with Plus, and an exam-prep site carrying them takes on ASCI misleading-claims risk.

3. **Best balance of fast approval and revenue?** AdSense: no traffic minimum, and the only network with any credible India revenue evidence. Adsterra approves faster but is vetoed, and its own India CPM is lower.

4. **Best for Indian educational traffic?** AdSense. It is the only network with documented controls that let a site full of minors keep out gambling, dating, loan-app, crypto and supplement ads. Google Ads is also where Indian edtech and book advertisers spend. The claim that this lifts publisher RPM is not proven.

5. **Which to avoid?** **Monetag/PropellerAds and Adsterra**, followed by HilltopAds, Adcash, Bidvertiser and MGID.
   - Their core formats (popunder, push, smartlink) are banned by the owner's rules.
   - Google does not allow AdSense on sites that trigger pop-unders.
   - A fake-CAPTCHA infostealer campaign ran through Monetag/PropellerAds. Infoblox and Guardio reported it in Dec 2024, at up to 1M impressions a day across 3,000+ sites.
   - Adsterra has been linked to the Master134 malvertising campaign.
   - Approval is easy, but the risk is to students' devices and to Tabby's reputation.

6. **Best payment reliability for an Indian publisher?** AdSense (8/10). Before relying on it, confirm in Payments → Settings which payment method India gets and the INR threshold. Sources conflict on whether India is wire-only.

7. **Can we run alternative ads and keep AdSense?** In principle, yes: Google allows other ad code on the same pages. It does not allow pop-unders, unwanted redirects or malware, so any pop/push/smartlink network ends the AdSense option. During review, run **no** other ad code. Tabby runs none today, so keep it that way.

8. **Minimum traffic where monetisation becomes worthwhile?** All figures are assumptions (moderate case, 60% of pageviews ad-eligible).
   - About **15k pageviews a month** earns about ₹1,000 a month.
   - About **140k pageviews a month** earns about ₹10,000 a month.
   - Below about 100k pageviews a month, ads are cosmetic: keep AdSense running passively and add nothing.
   - Header bidding or MCM is worth evaluating from about 1M pageviews a month.

9. **One network or several?** One. Several networks add script weight, CLS and policy surface for no evidenced gain at this scale. The point to reconsider is about 1M pageviews a month, through one MCM/header-bidding partner, not by stacking networks.

10. **First 30 days:** see the plan below.

## WHAT WE SHOULD ACTUALLY DO NEXT

Ordered by priority. Items marked **(code)** need the owner's approval before anyone implements them. Items marked **(console)** are owner actions in the AdSense dashboard.

### P0: this week (before ads ever serve)

1. **(code) Close the exam-adjacent leaks the audit found.** Treat this as a launch gate.
   - Show the in-practice ad in **Learning mode only**. Today it shows in any untimed attempt, including Test mode (`src/components/practice/PracticePlayer.tsx:177,392`).
   - No display ad on `/results/` after a CBT or test (`src/lib/ads/policy.ts:103`, `ResultsView.tsx:455`).
   - Block `/plan/` and the diagnostic, as the policy header already promises (`policy.ts:68-73` vs `:110-128`; update `policy.test.ts`). Decide on `/leaderboard/`.
   - Enter `/cbt/` with a full page load so no ad script or Funding Choices overlay carries over from client-side navigation (`src/app/layout.tsx:57-63`, `PaperActions.tsx:59`, `ResultsView.tsx:169`).
2. **(code) Make the privacy page match the code.** It says there are no ads in practice sessions (`src/app/(site)/privacy/page.tsx:95-97`). Either the fix above makes that true, or the text changes. Update `docs/MONETIZATION_HANDOVER.md`, which says Auto ads are off.
3. **(console) Turn Auto ads off** and rely on the manual display, in-feed and multiplex units. Anchor and side-rail units appear wherever Google decides. Google is extending collapsible anchors to desktop, and they work against "manual units on content pages only". Auto ads being off does not affect review.
4. **(console) Brand safety → Blocking controls.**
   - Block every available sensitive and general category matching the prohibited list: gambling and betting (including rummy and fantasy), dating, alcohol, tobacco, drugs, sexual content, get-rich-quick, cryptocurrency and trading, consumer loans and payday lending, weight loss and supplements, astrology and esoteric, politics.
   - Add URL blocks for known Indian real-money-gaming, colour-prediction and instant-loan advertisers.
   - Keep rewarded ads off (`REWARDED_ADS_ENABLED`).
5. **(console) Do not resubmit.** Recheck on 2026-12-17.

### P1: within 30 days

6. **(code) Age-aware ad requests.**
   - Ads are already non-personalised by default (`src/lib/ads/loaders.ts:300`). Keep that for everyone.
   - For signed-in users whose onboarding class or target year implies under 18, add Google's age-treatment signal (TFAT).
   - This is the main defence under DPDP Act s.9(3), which bars tracking and targeted advertising directed at children.
7. **(owner) Legal and tax questions** for a lawyer or CA (list in ADSENSE_COMPATIBILITY.md and PAYMENT_RELIABILITY.md):
   - DPDP status for an exam-prep site;
   - publisher liability under the Online Gaming Act 2025 if a gaming ad slips through;
   - GST/LUT on foreign ad income, eFIRA, and the equalisation levy.
8. **(owner) Before any affiliate work, read the amazon.in Associates agreement.** It treats sites "directed toward children" (under 13 or the applicable local age) as unsuitable. If India's applicable age is 18, Tabby may not qualify.
9. **Keep the main levers first.** Search recovery: about 3,066 pages crawled but not indexed, and impressions down to single digits a day since 2026-11-25. Plus conversion. Ad revenue scales only with traffic.

### P2: only when triggered

10. **Second provider:** build the provider interface from TECHNICAL_INTEGRATION_AUDIT.md §8 only when a second provider is actually approved. Don't build it speculatively.
11. **Direct sponsor rate card:** for books and stationery only, once monthly pageviews are high enough to quote.

## 30-day plan (2026-12-05 → 2027-01-04)

| When | Do | Done when |
|---|---|---|
| Week 1 (to 12-12) | P0 items 1–4: leak fixes PR (with tests), privacy text, Auto ads off, category and URL blocking | PR merged and deployed; console settings saved; screenshot of blocking controls kept |
| Week 2 (to 12-19) | 12-17 review check. If approved: confirm manual units render only on allowed routes (spot-check `/cbt/`, `/practice/session/`, `/results/`), open the Ad review centre, record baseline pageviews | Status recorded; no ad seen on exam routes |
| Week 3 (to 12-26) | Age-treatment tag (P1-6); send legal and tax questions; read the Amazon agreement | PR merged; questions sent |
| Week 4 (to 01-04) | Compare the first earnings with INDIA_REVENUE_MODEL; weekly Ad review centre sweep. **If AdSense rejected:** fix the cited reason (likely low-value or templated content: keep ads and indexing on worked-solution and guide pages only) and reapply. Do **not** fall back to a tier-3 network | Decision logged |

JEE Main 2027 Session 1 (late January) will be the first traffic peak. The exam-route protections in P0 must be live before then.

## How the recommendation was challenged

The red-team analyst challenged the draft (RED_TEAM_REVIEW.md, Phase 5). The following changes resulted:
- "Limit Auto ads" became **"turn Auto ads off"**.
- Non-personalised ads for minors became an **engineering task** (age-treatment signal), not just a default.
- **Coaching sponsorships were dropped.** Only book and stationery sponsors remain, with no outcome claims.
- **Amazon Associates was downgraded** because of its child-directed-site clause (coordinator search, unresolved for India).
- **Backup 2 was moved to about 1M pageviews a month.** AdPushup's reported floor is far above 100k pageviews.
- **The leak fixes became a launch gate.**

The red team's wider objection stands: ads are not the main lever at this traffic level.

**What would change this recommendation:**
- AdSense rejects the site twice for reasons we cannot fix.
- A network documents category blocking that applies to all its demand and has verified Indian RPM above AdSense's.
- Traffic passes about 1M pageviews a month, which makes an MCM or header-bidding partner worth testing.

## Evidence quality caveats

- No approval rates exist anywhere; none were invented.
- No verified Indian publisher earnings were found for any network. The RPM ranges are estimates, labelled as such in INDIA_REVENUE_MODEL.md.
- Several vendor pages returned 403 errors. Those controls are marked UNKNOWN and treated as failing under the veto rule, not as passing.
- Full source list: SOURCES_AND_EVIDENCE.md. Scores: NETWORK_COMPARISON.md and provider_comparison.csv.
