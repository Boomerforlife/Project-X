# Sources and evidence

Compiled 2026-12-05 by the coordinator from the seven specialist reports. All sources were accessed on 2026-12-05 unless a row says otherwise. Each specialist labelled its claims:

| Label | Meaning |
|---|---|
| CONFIRMED-OFFICIAL | Stated on the provider's own documentation, terms or policy page |
| PUBLISHER-REPORTED | A publisher's own account (forum, Reddit, case study); anecdotal |
| ESTIMATE | An analyst's or blogger's estimate, or our own model |
| MARKETING-CLAIM | The provider's sales material, or an affiliate listicle |
| UNKNOWN | No usable source found |

## Coordinator-verified facts

| Fact | How it was verified | Date |
|---|---|---|
| tabbyprep.in is "Getting ready" in AdSense, ads.txt "Authorized", last updated 19 Nov 2026 | AdSense console, Sites page (publisher pub-2970121715798701), read-only | 2026-12-05 |
| The question-bottom ad shows in any practice attempt without a duration, including untimed Test mode | `src/components/practice/PracticePlayer.tsx:177` (`remaining = a.durationSec ? … : null`) and `:392` (`remaining === null && <AdSlot …>`) | 2026-12-05 |
| Seeded Plus prices: ₹59 / 30 days, ₹149 / 90 days, ₹499 / 365 days, ₹29 launch pass (live prices may differ) | `supabase/migrations/0018_billing.sql:155-159` | 2026-12-05 |
| Amazon Associates treats sites directed at children (under 13 or the applicable local age) as unsuitable; the India threshold is unresolved | Coordinator web search: [Amazon.in operating agreement](https://affiliate-program.amazon.in/gp/associates/agreement), [oneTag policy](https://affiliate-program.amazon.com/help/node/topic/G5H3YSXJ42HGRU3G), [ConductAtlas clause summary](https://conductatlas.com/platform/amazon-associates/amazon-associates-program-policies/provision/CA-P-064468/prohibition-on-sites-directed-toward-children-under-13/) (secondary). UNVERIFIED for India: read the full amazon.in agreement | 2026-12-05 |
| Console Auto ads config: anchor + side rail ON, vignette OFF, Auto-optimise OFF, page exclusions for exam/auth/payment routes | Project notes from the 2026-11-20 configuration session (not re-checked in the console today) | 2026-11-20 |

## Key contradictions the coordinator resolved

| Topic | Sources disagree on | Resolution |
|---|---|---|
| Ezoic traffic minimum | ppc.land (Jan 2026) says none; Ezoic's own page says 250k+ MAU for sites added after 2026-02-19 | Official page wins: Ezoic is out of reach |
| Monetag "AdSense-compatible" | Monetag marketing vs AdSense pop-under policy | Google policy wins: pop-unders disqualify the site from AdSense |
| Monetag vs PropellerAds relationship | "Rebrand" (user reports) vs "affiliated but independent" (RichAds); Infoblox/Guardio/Confiant link them through shared infrastructure | Treated as one risk family; both vetoed either way |
| AdSense payment methods for India | A search snippet says wire only; Google's table does not list by country | Check Payments > Settings in the console before relying on either |
| Indian ad-block rate | eyeo measured ~25%; DoubleVerify self-reported ~48% | Both reported; the revenue model uses ad-eligible pageviews without a separate block discount, so it may be optimistic |
| Media.net minimum traffic | 10k PV / none / not public (all third-party) | UNKNOWN; no official page found |
| Auto ads ON or OFF | `docs/MONETIZATION_HANDOVER.md` says OFF; 2026-11-20 console session turned anchor + side rail ON | Console is the truth; docs are stale (see technical audit) |

---

## From APPROVAL_RESEARCH.md


Official / CONFIRMED-OFFICIAL
- https://support.google.com/adsense/answer/9128461 (undated) CONFIRMED-OFFICIAL, AdSense review timing, Getting ready, do not re-add site
- https://support.google.com/adsense/answer/9061852 (undated) CONFIRMED-OFFICIAL, site review checklist, resubmission
- https://support.google.com/adsense/answer/9724 (undated) CONFIRMED-OFFICIAL, age 18, original content, no traffic minimum stated
- https://support.google.com/adsense/answer/3248194 (undated) CONFIRMED-OFFICIAL, child-directed treatment
- https://support.google.com/adspolicy/answer/12205906 (teen protections, Aug 2022) CONFIRMED-OFFICIAL
- https://support.google.com/adsense/answer/10015918 (undated) CONFIRMED-OFFICIAL, inventory value / low-value content
- https://support.google.com/admanager/answer/9728004 (undated) CONFIRMED-OFFICIAL, MCM Manage Account child onboarding
- https://support.google.com/admanager/answer/9611105 (undated) CONFIRMED-OFFICIAL, MCM manage inventory (via search summary only)
- https://support.google.com/adsense/answer/1322037 (undated) CONFIRMED-OFFICIAL, account type cannot change (via search summary)
- https://adsterra.com/publishers/ (undated) CONFIRMED-OFFICIAL/MARKETING-CLAIM, no minimum, 10-min approval
- https://adsterra.com/publishers-terms-managed/ (last updated 29.06.2026) CONFIRMED-OFFICIAL
- https://help.mgid.com/requirements-to-publishers (undated) CONFIRMED-OFFICIAL
- https://support.ezoic.com/kb/article/getting-started-ezoics-requirements ("last updated over a month ago", references 2026-02-19) CONFIRMED-OFFICIAL
- https://support.ezoic.com/kb/article/ezoic-site-requirements-for-monetization (undated) CONFIRMED-OFFICIAL
- https://www.mediavine.com/?p=19304 (undated, (c) 2026) CONFIRMED-OFFICIAL
- https://freestar.com/publisher-quality-requirements/ (page stamp 2026-08-19, originally June 2024) CONFIRMED-OFFICIAL, possibly stale
- https://docs.clickio.com/books/clickio-entry-standards/page/clickio-entry-standards (undated) CONFIRMED-OFFICIAL
- https://setupad.com/setupad-self-serve/ (undated) CONFIRMED-OFFICIAL
- https://www.infolinks.com/publishers/ (undated) CONFIRMED-OFFICIAL (only sign-up info)
- https://affiliate-program.amazon.in/help/node/topic/G7MJTPEP9NC3YKMG and /help/operating/policies (undated) CONFIRMED-OFFICIAL (180 days/3 sales via search result summary; operating policies fetched)

Trade press / secondary, PUBLISHER-REPORTED or ESTIMATE
- https://www.searchenginejournal.com/raptive-drops-traffic-requirement-by-75-to-25000-views/558780/ (2025-10-20) PUBLISHER-REPORTED, Raptive 25K PV, 50%/40% geo
- https://ppc.land/is-your-site-finally-ready-the-new-math-behind-premium-ad-network-approvals/ (2026-01-03) PUBLISHER-REPORTED; superseded by Ezoic official on Ezoic threshold
- https://www.adexchanger.com/publishers/heads-up-publishers-google-is-overhauling-its-channel-partner-program-on-sept-30/ (2021-06-21) PUBLISHER-REPORTED, dated
- https://www.stateofdigitalpublishing.com/digital-platform-tools/setupad-review (2025-12-01) PUBLISHER-REPORTED, Setupad >100K visitors
- https://setupad.com/blog/best-ad-networks-for-publishers/ (undated) MARKETING-CLAIM, Setupad 100K visits/750K impressions (via search summary)
- https://www.playwire.com/blog/eligibility-requirements-for-working-with-the-top-ad-monetization-platforms (2023-12-11) MARKETING-CLAIM (competitor)
- https://www.playwire.com/ad-tech-ecosystem/media.net (undated) MARKETING-CLAIM, Media.net English only/no minimum
- https://bloggingguide.com/display-ad-traffic-requirements/ (undated) MARKETING-CLAIM, Media.net 10K PV
- https://www.playwire.com/blog/amazon-publisher-services-aps-explained-tam-uam-and-eligibility (undated) MARKETING-CLAIM, APS no published criteria
- https://www.kadam.net/blog/?p=1156 (2025-12-11) MARKETING-CLAIM, Kadam 50 uniques/day
- https://www.xpay.sh/publishers/compare/adpushup-vs-setupad/ (undated) ESTIMATE, AdPushup $5,000/month
- Publift blog pages (publift.com/blog/...) via search results (undated) MARKETING-CLAIM, $2,000/mo or 500K PV; requirements page 404
- https://www.affiliatebooster.com/best-fast-approval-ad-networks/ (2026-10-27) affiliate listicle, MARKETING-CLAIM (Monetag <24h, self-hosted domain; HilltopAds manual up to 24h)
- https://monetizepros.com/ad-network-reviews/ (Infolinks, MGID, Taboola, Outbrain pages) (undated) MARKETING-CLAIM
- https://www.productiveblogging.com/everything-you-need-to-know-about-journey-by-mediavine/ (2026) MARKETING-CLAIM, Journey 1,000 sessions
- https://www.adpushup.com/blog/ (Infolinks, Media.net, Outbrain factsheets) (undated) MARKETING-CLAIM, competitor
- https://aitoolsguidebook.com/en/articles/adsense-site-needs-review/ (undated) PUBLISHER-REPORTED, AdSense stuck thresholds; conflicts with Google
- https://aitoolsguidebook.com/en/articles/adsense-low-value-content-rejection/ and techmessy.com, sidehustlesindia.com, adstimate.com low-value-content guides (2026) PUBLISHER-REPORTED, SEO blogs
- https://www.monetizemore.com/blog/how-deal-with-valuable-inventory-templated-page-violation-adsense (undated) PUBLISHER-REPORTED
- https://knowledgebase.bison.co.in/view_article.php?id=2509 (undated) PUBLISHER-REPORTED, Indian sole proprietor AdSense tax case
- https://www.blackhatworld.com/posts/15961030/ (undated) PUBLISHER-REPORTED anecdote, Monetag official thread (only snippet seen)
- https://uk.trustpilot.com/review/publishers.monetag.com, https://dk.trustpilot.com/review/hilltopads.com, https://ca.trustpilot.com/review/adsterra.com (undated) PUBLISHER-REPORTED anecdote (snippets only)
- https://richads.com/blog/monetag-alternatives/ (2025) MARKETING-CLAIM (competitor), Monetag/PropellerAds relationship
- https://prnewswire.com/news-releases/propellerads-announces-the-next-step-in-technological-and-brand-development-301699276.html (2022-12) CONFIRMED-OFFICIAL (press release, no mention of Monetag)
- https://www.medianews4u.com/?p=2339296 (2025-12-05) trade press, MGID India strategic market

Not retrievable (403/404/406): adsterra.com/blog/set-up-publishers-dashboard, hilltopads.com/publishers, monetag.com/faq, publift.com/publift-requirements, raptive.com/blog/applying-to-join-adthive, outbrain.com/help/?p=2442, cheksite.com (retired). Reddit, WebmasterWorld, warriorforum threads not surfaced by search.

## From INDIA_REVENUE_MODEL.md


- https://upgrowth.in/how-to-calculate-google-adsense-earnings-india/ (published 2026-02-05; modified Dec 2026; estimates dated Sept 2026)
- https://www.ranktracker.com/blog/how-much-does-adsense-pay-for-1-000-views-in-india (undated)
- https://money-make.pages.dev/blog/how-much-does-adsense-pay-in-india-per-1000-views (2025)
- https://medium.com/bloggers-india/how-much-google-adsense-pays-per-1-000-page-views-in-india-c0c94b93ef0c (2018; search snippet only)
- https://adsterra.com/blog/how-much-adsterra-pays (undated)
- https://workandearn25.blogspot.com/2025/09/Adsterra%20CPM%20Rates.html (Sept 2025)
- https://www.adspyglass.com/blog/?p=748 (undated)
- https://www.affiliatebooster.com/?p=603006 (Oct 2026)
- https://community.ezoic.com/d/28986/3 ; https://snigel.com/blog/how-much-does-ezoic-pay
- https://eyeo.com/wp-content/uploads/2026/05/eyeo_2026-ad-blocking-report.pdf (May 2026)
- https://www.medianews4u.com/48-of-indian-consumers-use-ad-blockers-slightly-above-global-average-doubleverify/
- https://ppc.land/ads-without-cookies-represent-52-less-revenue-for-the-publishers-google-finds/ ; https://services.google.com/fh/files/misc/disabling_third-party_cookies_publisher_revenue.pdf ; https://support.google.com/adsense/answer/9007336 ; https://support.google.com/adsense/answer/190515
- https://sensortower.com/blog/india-state-of-digital-advertising-2025 ; https://www.exchange4media.com/festive-season-news/festive-rush-d2c-brands-double-spends-on-regional-markets-cpms-up-30-across-platforms-148281.html ; https://www.exchange4media.com/advertising-news/from-seasonal-bursts-to-always-on-why-education-brands-are-doubling-down-on-digital-152258.html
- https://smartads.in/services/digital/education-website-advertising ; https://codingclave.com/guides/digital-marketing-for-coaching-institutes-india-2026
- https://www.monetizemore.com/blog/best-ad-networks-in-india (May 2025; list only)
- https://www.ofx.com/en-us/exchange-rates/inr/ (FX, 2026-10-21)

## From AD_QUALITY_AND_POLICY.md


- https://support.google.com/adsense/answer/180609 (undated; fetched 2026-12-05)
- https://support.google.com/adsense/answer/164131 and /186376 (undated; via search)
- https://support.google.com/admob/answer/3150953 (undated; via search)
- https://support.google.com/admanager/answer/2541069, /2913554, /6083154 (undated; via search)
- https://support.google.com/adspolicy/answer/15416897 (undated; fetched)
- https://support.google.com/adspolicy/answer/12205906 and /14170968 (via search)
- https://support.google.com/adsense/answer/12290846 (tfcd; via search)
- https://support.google.com/adspolicy/answer/16532050 (India gambling update, Jan 2026; via search)
- https://support.google.com/publisherpolicies/answer/48182 (AdSense Program policies; via search)
- https://blog.google/products/adsense/clarification-around-pop-unders/ (via search)
- https://developers.google.com/search/docs/advanced/security/social-engineering (via search)
- https://ppc.land/googles-new-tfat-signal-kills-tfcd-and-tfua-and-finally-adds-a-teen-tier/ (May 2026; secondary)
- https://support.ezoic.com/kb/article/understanding-ad-categories (fetched); https://support.ezoic.com/kb/article/advertiser-blocker-app
- https://www.techtarget.com/cybersecurity/news/252473229/Adsterra-still-connected-to-malvertising-campaign-despite-denials (2019-10-31; fetched)
- https://adsterra.com/blog/official-statement-no-tolerance-for-illegal-traffic-sources (vendor statement; via search)
- https://helpnetsecurity.com/?p=319766 (2024-12-17; fetched)
- https://help.monetag.com/en/articles/6726292-website-content-main-rules-for-publishers (fetched); https://docs.monetag.com/docs/introduction/moderation-process/ (fetched, covers Telegram Mini Apps only)
- https://pubhelp.taboola.com/hc/en-us/articles/360003181094-Blocking-Sponsored-Content (403; snippet only)
- https://www.outbrain.com/help/publishers-dashboard/how-to-block-a-content/ ; https://martech.org/outbrain-adds-ias-integration-to-proactively-shield-for-brand-safety (via search)
- https://www.helpnetsecurity.com/2026/03/05/the-media-trust-ad-malware-risks-report/ (2026-03-05; via search)
- https://www.taxmann.com/post/blog/childrens-data-verifiable-parental-consent-dpdp ; https://www.dsci.in/files/content/knowledge-centre/2025/Insight-Brief-on-DPDP-Rules.pdf ; https://www.livelaw.in/articles/dpdp-child-data-rules-demand-edtech-platforms-555317 ; https://dpdpa.com/dpdpa2023/chapter-2/section9.html (secondary/legal commentary; via search)

## From PAYMENT_RELIABILITY.md


- https://support.google.com/adsense/answer/1709858 (CONFIRMED-OFFICIAL)
- https://support.google.com/adsense/answer/1709871 (CONFIRMED-OFFICIAL)
- https://support.google.com/adsense/answer/3025029 (CONFIRMED-OFFICIAL)
- https://support.google.com/paymentscenter/answer/7398224 (search result only)
- https://taxguru.in/?p=621540 ; https://caclubindia.com/articles/gst-implication-of-income-earned-through-google-from-youtube-35247.asp (PUBLISHER-REPORTED commentary)
- https://discover.taboola.com/publishers-payments-india (CONFIRMED-OFFICIAL)
- https://help.mgid.com/payouts (CONFIRMED-OFFICIAL)
- https://support.ezoic.com/kb/article/ezoic-payments ; https://support.ezoic.com/kb/article/net-306090-payment-terms (CONFIRMED-OFFICIAL via snippets)
- https://adsterra.com/blog/adsterra-minimum-payout-for-publishers/ (MARKETING-CLAIM); blogspot posts (low quality)
- https://adsgram.ai/blog/adsgram/adsgram-vs-monetag-which-platform-is-better-for-telegram-mini-app-monetization (competitor MARKETING-CLAIM)
- https://www.payoneer.com/ (PropellerAds partner pages: blog.payoneer.com/propellerads, www1.payoneer.com/solutions/marketplaces-networks/propellerads/)
- https://uk.trustpilot.com/review/publishers.monetag.com ; ca.trustpilot.com/review/monetag.com (PUBLISHER-REPORTED, brigading possible)
- https://ca.trustpilot.com/review/vdo.ai (PUBLISHER-REPORTED)
- https://monetizepros.com/ad-network-reviews/media-net ; https://www.dreamgrow.com/media-net-review/ ; https://www.monetizemore.com/blog/ad-network-review-media-net
- https://monetizepros.com/ad-network-reviews/adpushup ; https://www.adpushup.com/?p=26043 ; xpay.sh comparison pages (competitor)
- https://www.paypal.com/in/cshelp/article/what-is-the-purpose-code-help978 ; https://www.paypal.com/in/business/firc-certificate ; https://wise.com/in/blog/firc-from-paypal ; https://payoneer.custhelp.com/app/answers/detail/a_id/34549
- https://affiliate-program.amazon.in/help/node/topic/GP8Z3AZ27ZFHTEUL ; https://affiliate-program.amazon.in/help/topic/t3 ; https://www.skydo.com/receive-international-payments-in-india/from-amazon-affiliates

## From ADSENSE_COMPATIBILITY.md

- AdSense ad placement policies: https://support.google.com/adsense/answer/1346295 (no on-page date)
- AdSense Program policies (Google Publisher Policies): https://support.google.com/publisherpolicies/answer/48182 (last updated Aug 4 2026); https://support.google.com/adsense/answer/48182 (Aug 4 2026)
- Inventory value / screens without publisher-content: https://support.google.com/adsense/answer/9335564 (no date)
- Malware or unwanted software: https://support.google.com/publisherpolicies/answer/10437483 (no date)
- Pop-under clarification: https://blog.google/products/adsense/clarification-around-pop-unders/ (2017); https://www.seroundtable.com/google-adsense-bans-pop-up-ads-24129.html
- Google Search spam policies: https://developers.google.com/search/docs/essentials/spam-policies
- EEA/UK/CH consent: https://support.google.com/adsense/answer/13554116; https://support.google.com/adsense/answer/10502938
- Age treatment tags: https://support.google.com/adsense/answer/9009582; https://support.google.com/adsense/answer/17042704
- MCM/Ad Manager: https://support.google.com/admanager/answer/2796370; https://support.google.com/admanager/answer/9059370; https://support.google.com/admanager/answer/11121390; https://support.google.com/admanager/answer/11130475
- Better Ads: https://support.google.com/webtools/answer/7129127; https://support.google.com/webtools/answer/7073774; https://ppc.land/coalition-for-better-ads/
- Ezoic partner pages (MARKETING-CLAIM): https://ezoic.com/google-adsense-partner-2
- Monetag plugin listing (MARKETING-CLAIM): https://wordpress.org/plugins/monetag-official/
- Malvertising: https://www.infostealers.com/?p=4497; https://www.helpnetsecurity.com/2024/12/17/deceptionads-malvertising-fake-captchas-lumma-infostealer/; https://www.infoblox.com/blog/threat-intelligence/deniability-by-design-dns-driven-insights-into-a-malicious-ad-network/; https://www.techtarget.com/cybersecurity/feature/Inside-Master134-Propeller-Ads-connected-to-malvertising-campaign; https://afflift.com/f/posts/167870 (anecdotal)
- Vendor blogs (MARKETING-CLAIM): https://www.monetizemore.com/blog/publishers-guide-adsense-rejection ; https://adsterra.com/blog/adsense-alternatives
- India: https://www.indiacode.nic.in/bitstream/123456789/22148/1/a2025-32.pdf; https://prsindia.org/billtrack/prs-products/prs-bill-summary-1755751535; https://www.mondaq.com/india/social-media/1785870/the-promotion-and-regulation-of-online-gaming-act-2025-and-the-promotion-and-regulation-of-online-gaming-rules-2026; https://www.storyboard18.com/digital/dpdp-rules-carve-out-key-exemptions-for-healthcare-providers-schools-and-childcare-services-processing-childrens-data-84208.htm; https://www.dsci.in/files/content/documents/2025/FAQs-on-Children-and-PwD-personal-data.pdf; https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf
- ASCI: https://en.vikaspedia.in/viewcontent/social-welfare/social-awareness/consumer-education/asci-guidelines-for-advertising-of-educational-institutions-programmes-and-platforms

## From RED_TEAM_REVIEW.md


All accessed 2026-12-05.

| # | Source | Date | Label |
|---|---|---|---|
| S1 | Infoblox, "Deniability by design: DNS-driven insights into a malicious ad network" — https://www.infoblox.com/blog/threat-intelligence/deniability-by-design-dns-driven-insights-into-a-malicious-ad-network/ | 2025-09-16 | PUBLISHER-REPORTED (security research) |
| S2 | The Hacker News, "Vane Viper generates 1 trillion DNS…" (includes PropellerAds response) — https://thehackernews.com/2025/09/vane-viper-generates-1-trillion-dns.html | 2025-09 | PUBLISHER-REPORTED |
| S3 | TechTarget, "Inside 'Master134': Adsterra's history shows red flags, abuses" — https://www.techtarget.com/cybersecurity/feature/Inside-Master134-Adsterras-history-shows-red-flags-abuses | 2019 | PUBLISHER-REPORTED |
| S4 | TechTarget, "Inside 'Master134': Propeller Ads connected to malvertising campaign" — https://www.techtarget.com/searchsecurity/feature/Inside-Master134-Propeller-Ads-connected-to-malvertising-campaign | 2019 | PUBLISHER-REPORTED |
| S5 | Adsterra, "Official statement: no tolerance for illegal traffic sources" — https://adsterra.com/blog/official-statement-no-tolerance-for-illegal-traffic-sources | undated | MARKETING-CLAIM |
| S6 | Ezoic Support, "Getting started: Ezoic's requirements" — https://support.ezoic.com/kb/article/getting-started-ezoics-requirements | current (cutoff 2026-02-19) | CONFIRMED-OFFICIAL |
| S7 | Ezoic Incubator — https://www.ezoic.com/incubator and https://support.ezoic.com/kb/article/ezoic-incubator-program | 2026 | CONFIRMED-OFFICIAL |
| S8 | Trustpilot, AdPushup reviews (relays the $5k a month target) — https://ca.trustpilot.com/review/www.adpushup.com ; xpay.sh comparison — https://www.xpay.sh/publishers/compare/adpushup-vs-publift/ | undated | UNKNOWN / MARKETING-CLAIM |
| S9 | MonetizeMore, "Ad network review: Media.net" — https://www.monetizemore.com/blog/ad-network-review-media-net | updated 2021 | PUBLISHER-REPORTED (competitor) |
| S10 | Google Search Central, "March 2024 core update and new spam policies" — https://developers.google.com/search/blog/2024/03/core-update-spam-policies | 2024-03 | CONFIRMED-OFFICIAL |
| S11 | Google AdSense Help, low-value / replicated content policy — https://support.google.com/adsense/answer/10015918 ; community guide — https://support.google.com/adsense/community-guide/241032356/ | current | CONFIRMED-OFFICIAL / PUBLISHER-REPORTED |
| S12 | upGrowth, "How to calculate Google AdSense earnings India" — https://upgrowth.in/how-to-calculate-google-adsense-earnings-india/ ; Ranktracker — https://www.ranktracker.com/blog/how-much-does-adsense-pay-for-1-000-views-in-india | 2025–26 | ESTIMATE |
| S13 | BloggingJoy, "How much can you earn from AdSense with 1000 views" — https://bloggingjoy.com/how-much-can-you-earn-from-google-adsense-with-1000-views | 2025 | ESTIMATE |
| S14 | Google Ad Traffic Quality, resources for publishers — https://www.google.co.in/ads/adtrafficquality/publishers ; AdSense Help, invalid activity — https://support.google.com/adsense/answer/57153 ; Google blog on suspensions — https://blog.google/products/ads-commerce/understanding-account-suspensions-due/ | current | CONFIRMED-OFFICIAL |
| S15 | WebmasterWorld, collapsible anchor CLS thread — https://www.webmasterworld.com/google_adsense/5115770.htm (2024-12, anecdotal); AdSense Help, anchor/collapsible notice — https://support.google.com/adsense/answer/15484692 (2026-05-21) | 2024-12 / 2026-05 | PUBLISHER-REPORTED / CONFIRMED-OFFICIAL |
| S16 | Google Ads policy, "Ad-serving protections for teens" — https://support.google.com/adspolicy/answer/12205906 | current | CONFIRMED-OFFICIAL |
| S17 | Google Ads policy, "Ad protections for children and teens" — https://support.google.com/adspolicy/answer/15416897 | current | CONFIRMED-OFFICIAL |
| S18 | Bar & Bench, "MeitY notifies final DPDP Rules 2025" — https://www.barandbench.com/law-firms/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025 ; LiveLaw — https://www.livelaw.in/top-stories/digital-personal-data-protection-rules-2025-notified-309928 | 2025-11-13/14 | PUBLISHER-REPORTED (legal analysis; verify against the Gazette) |
| S19 | India Code, Promotion and Regulation of Online Gaming Act 2025 (Act 32 of 2025) — https://www.indiacode.nic.in/bitstream/123456789/22148/1/a2025-32.pdf (fetch blocked; section list via search snippet) | 2025-08-22 | CONFIRMED-OFFICIAL |
| S20 | SCC Online, "Promotion and Regulation of Online Gaming Act 2025: scope, rules and penalties" — https://www.scconline.com/blog/post/2025/08/24/promotion-regulation-online-gaming-act-2025-legal-reform/ ; Mondaq on the 2026 Rules — https://www.mondaq.com/india/social-media/1785870/ | 2025-08-24 / 2026 | PUBLISHER-REPORTED |
| S21 | Google, gambling and games policy (India not permitted) — https://support.google.com/authorizedbuyers/answer/7450776 ; RichAds, "How to promote gambling ads in India" — https://richads.com/blog/gambling-ads-india/ | current | CONFIRMED-OFFICIAL / MARKETING-CLAIM |
| S22 | WordPress.org, Monetag Official plugin — https://wordpress.org/plugins/monetag-official/ | current | CONFIRMED-OFFICIAL (vendor listing) |
| S23 | TechTarget, "Digital ad networks tied to malvertising threats — again" — https://www.techtarget.com/cybersecurity/news/252486702/Digital-ad-networks-tied-to-malvertising-threats-again | c. 2020 | PUBLISHER-REPORTED |
| S24 | Adsterra, Social Bar format page — https://adsterra.com/social-bar ; "Advertiser's guide to Social Bar" — https://adsterra.com/blog/advertisers-guide-to-social-bar | current | MARKETING-CLAIM (used as evidence of design intent) |
| S25 | Adsterra blog, "How much Adsterra pays" — https://adsterra.com/blog/how-much-adsterra-pays (403 on fetch; figure from search snippet); affiliate CPM blogs — https://workandearn25.blogspot.com/2025/09/Adsterra%20CPM%20Rates.html | undated / 2025 | MARKETING-CLAIM / ESTIMATE |
| S26 | MarTech Series, Adsterra monetisation case study — https://martechseries.com/content/adsterra-monetization-case-study-google-discover-traffic-revenue/ | 2026-05-05 | MARKETING-CLAIM (likely sponsored) |
| S27 | Trustpilot, HilltopAds — https://dk.trustpilot.com/review/hilltopads.com ; PartnerKin — https://partnerkin.com/en/c/85/hilltopads ; AFFMaven — https://affmaven.com/hilltopads-review/ | various | PUBLISHER-REPORTED (anecdotal) / MARKETING-CLAIM |
| S28 | Wikipedia, "Chumbox" — https://en.wikipedia.org/wiki/Chumbox | current | PUBLISHER-REPORTED |
| S29 | Zeng, Kohno, Roesner, "Bad News: Clickbait and Deceptive Ads on News and Misinformation Websites", IEEE ConPro 2020 — https://www.ieee-security.org/TC/SPW2020/ConPro/papers/zeng-conpro20.pdf | 2020 | PUBLISHER-REPORTED (peer-reviewed) |
| S30 | MGID blog, "How publishers can detect malicious ads…" — https://www.mgid.com/blog/how-publishers-can-detect-malicious-ads-and-protect-their-reputation-with-mgid | 2025-11 | MARKETING-CLAIM |
| S31 | SaaSworthy, MGID reviews — https://www.saasworthy.com/product/mgid/reviews ; Trustpilot — https://nl.trustpilot.com/review/mgid.com | 2025 | PUBLISHER-REPORTED (anecdotal) |
| S32 | Outbrain, "Outbrain and Teads close merger" — https://www.outbrain.com/blog/outbrain-and-teads-close-merger/ | 2025 | CONFIRMED-OFFICIAL |
| S33 | MonetizePros, Infolinks review — https://monetizepros.com/ad-network-reviews/infolinks | undated | ESTIMATE (affiliate) |
| S34 | TechCrunch, "Media.net acquired for $900M" — https://techcrunch.com/2016/08/22/media-net-acquired-for-900m-in-mega-ad-tech-deal/ ; YourStory — https://yourstory.com/2016/08/miteno-acquires-media-net/ | 2016-08 | PUBLISHER-REPORTED |
| S35 | Newor Media, "Best Ezoic alternatives … after the 250K threshold hike" — https://newormedia.com/blog/?p=1430 | 2026-06-04 | MARKETING-CLAIM (competitor) |
| S36 | Trustpilot, VDO.AI — https://www.trustpilot.com/review/vdo.ai?page=2 ; https://ca.trustpilot.com/review/vdo.ai | 2025 | PUBLISHER-REPORTED (anecdotal) |
| S37 | ThreatDown (Malwarebytes), "A peek inside a malvertising campaign" — https://www.threatdown.com/blog/a-peek-inside-a-malvertising-campaign/ | undated | PUBLISHER-REPORTED |
| S38 | Google Search Central, "Page layout algorithm improvement" — https://developers.google.com/search/blog/2012/01/page-layout-algorithm-improvement ; Search Engine Land on intrusive interstitials — https://searchengineland.com/too-many-ads-above-the-fold-now-penalized-by-googles-page-layout-algo-108613 | 2012 / 2016–17 | CONFIRMED-OFFICIAL / PUBLISHER-REPORTED |
| S39 | Search Engine Land, "Google sued by Chegg over AI Overviews…" — https://searchengineland.com/google-sued-by-chegg-over-ai-overviews-hurting-traffic-and-revenue-452518 | 2025-02 | PUBLISHER-REPORTED |
| S40 | AdSense Help, site review / "Getting ready" — https://support.google.com/adsense/answer/9128461 ; forum report — https://groups.google.com/g/google-admob-ads-sdk/c/wJp5_l5Ivpk | current / undated | CONFIRMED-OFFICIAL / PUBLISHER-REPORTED |
| S41 | AdSense Help, tag for child-directed treatment / TFAT — https://support.google.com/adsense/answer/3248194 ; https://support.google.com/adsense/answer/12290846 | current | CONFIRMED-OFFICIAL |
| S42 | Google blog, "Evolving how publishers monetize with AdSense" — https://blog.google/products/adsense/evolving-how-publishers-monetize-with-adsense/ ; AdSense Help — https://support.google.com/adsense/answer/14129646 | 2023-11 (effective 2024) | CONFIRMED-OFFICIAL |
| S43 | echai.ventures summary of the Amazon.in fee schedule — https://echai.ventures/startingup/r/associates-program-advertising-fee-schedule-amazon-india--t5-su-growth-r095 ; official schedule — https://affiliate-program.amazon.in/welcome/compensation | 2026 | ESTIMATE (verify on official page) |
| S44 | Upstox News, "New guidelines to stop misleading ads by coaching centres: CCPA issues stricter rules" — https://upstox.com/news/business-news/latest-updates/new-guidelines-to-stop-misleading-ads-by-coaching-centres-ccpa-issues-stricter-rules/article-128360 | c. 2024-11 | PUBLISHER-REPORTED (verify against the CCPA notification) |
| S45 | AdSense Help, eligibility requirements — https://support.google.com/adsense/answer/9724 ; theguidex.com — https://theguidex.com/google-adsense-approval/ | current | CONFIRMED-OFFICIAL / PUBLISHER-REPORTED |
| S46 | Khaitan & Co, ERGO on MIB advisory of 21 Mar 2024 — https://khaitanco.com/sites/default/files/2024-04/ERGO - MIB Advisory - 01 April 2024.pdf ; CBFC-hosted advisory — https://cbfcindia.gov.in/cbfcAdmin/assets/pdf/Advisory_on_Online_Betting.pdf | 2024-04-01 | PUBLISHER-REPORTED / CONFIRMED-OFFICIAL |
| S47 | Contentstack, "Troubleshooting browser 'Dangerous site' warnings" — https://www.contentstack.com/docs/launch/troubleshooting-browser-dangerous-site-warnings ; Google, social engineering — https://developers.google.com/search/docs/advanced/security/social-engineering | current | PUBLISHER-REPORTED / CONFIRMED-OFFICIAL |

Repo facts cited (read-only): `src/lib/ads/policy.ts`, `src/lib/ads/loaders.ts`, `src/lib/ads/config.ts`, `src/components/practice/PracticePlayer.tsx:177,392`, `supabase/migrations/0018_billing.sql:155-160`, `research/ad-monetisation/RESEARCH_TRACKER.md`.

---


## From TECHNICAL_INTEGRATION_AUDIT.md

Evidence is the repository itself; every claim cites `path:line` in that report.
