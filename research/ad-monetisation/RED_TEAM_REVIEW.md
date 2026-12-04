# Red-team review: ad monetisation for Tabby Prep

Author: independent red-team analyst (workstream 7). Prepared 2026-12-05. All sources accessed 2026-12-05.
Scope: challenge the likely conclusions of the other workstreams. This is not a full comparison.

**Evidence labels**
- **CONFIRMED-OFFICIAL**: the vendor's, regulator's or statute's own published text.
- **PUBLISHER-REPORTED**: reported by a named third party that is not the vendor. This covers security researchers, journalists, law-firm notes, and publisher forum or review posts. The weaker kinds are marked "(anecdotal)".
- **ESTIMATE**: a number derived by a blog, a vendor case study or me.
- **MARKETING-CLAIM**: vendor self-promotion, or an affiliate or competitor "best networks" list. These prove nothing except that someone is selling.
- **UNKNOWN**: not established.

Source numbers [S#] refer to the list at the end.

---

## 1. Executive findings

1. **Disqualify every pop/push/"smartlink" network: Monetag/PropellerAds, Adsterra and HilltopAds.** The owner's ban on popunders, redirects and push prompts already removes the formats they earn from. The corporate record is the deciding point, though. Infoblox, with Guardio and Confiant, ties Monetag to PropellerAds and to AdTech Holding (Cyprus), and calls that infrastructure ("Vane Viper") core plumbing for malvertising, push abuse, back-button hijacking and APK malware [S1, S2]. Adsterra and Propeller were both named in Check Point's Master134 malvertising campaign [S3, S4]. Even with display formats only, Tabby would be putting its domain and its under-18 users on infrastructure that security researchers describe as threat-actor-adjacent. Both companies deny wrongdoing [S1, S5]. Under priority (1), advertiser and user safety, a contested record is still a disqualifying one.
2. **Ezoic, AdPushup/Vdo.ai (MCM), Media.net and Publift-style managed partners are not real fallbacks.** Ezoic now requires 250,000+ monthly active users for new sites; sites below that can apply to an incubator that takes about 20 a month [S6, S7]. AdPushup reportedly targets about $5,000 a month in ad revenue [S8]. Media.net wants mostly US, UK and Canada traffic [S9]. Any report that lists these as options for a new Indian site with single-digit daily search impressions describes a fallback that does not exist.
3. **The binding constraint is traffic and indexing, not the ad partner.** On Search Console, 540 pages are indexed and about 3,000 are "crawled – currently not indexed". Impressions have been at single digits a day since 2026-11-25 (tracker). Google treating the site as low-value at scale, which is a scaled-content-abuse risk for programmatic question pages [S10], is the same judgement AdSense reviewers make when they reject a site for "low value content" [S11]. Changing ad networks does not fix that. Fixing it improves both AdSense approval and revenue.
4. **AdSense remains the least-bad display option, but "safe default" overstates it.** Its specific weaknesses here:
   - A likely "low value content" verdict on a question bank with thin answer-only pages.
   - Indian RPMs that are a fraction of Tier-1 rates [S12, S13].
   - Invalid-traffic disablement: one appeal, unpaid earnings withheld, no new account allowed [S14].
   - Mobile anchor ads with reported CLS regressions [S15].
   - Google's teen protections are documented for advertisers, not for AdSense supply [S16, S17], so the benefit is real but not guaranteed on Tabby's inventory.
5. **The biggest overlooked risk is regulatory, not commercial.** Section 9 of India's DPDP Act prohibits tracking, behavioural monitoring and targeted advertising directed at children (under 18). The children's-consent rules start around 13 May 2027 [S18]. Tabby's onboarding records exam and class context, which effectively tells it that a user is a minor. Letting any third-party ad stack personalise ads to those users is a planned liability, not a fringe risk. Separately, the Online Gaming Act 2025 criminalises taking part in advertising real-money games: up to 2 years and/or ₹50 lakh, per SCC Online [S19, S20]. Non-Google Tier-3 networks are where that demand flows [S21].
6. **A probable gap in the owner's own rule ("no ads during exams").** In the repo, the practice player mounts the `question-bottom` ad whenever `remaining === null` (`src/components/practice/PracticePlayer.tsx:392`). That condition means "no timer", not "Learning mode". An untimed Test-mode attempt (an exam simulation per CLAUDE.md §6B) therefore appears to show a display ad during the attempt. CLAUDE.md §0 also says AdSense is "kept out of CBT and practice sessions", which the code contradicts. The technical-audit workstream should confirm this.

---

## 2. Provider-by-provider case against

| Provider | Strongest evidence against | Label | Verdict |
|---|---|---|---|
| **Monetag** (PropellerAds subsidiary) | Infoblox (16 Sep 2025, with Guardio and Confiant) names Monetag as a PropellerAds subsidiary that "attempt[s] to obscure the link" to its parent. It ties the group's DNS/TDS infrastructure ("Vane Viper") to push-notification abuse, forced redirects, back-button hijacking and a Triada trojan APK. Infoblox also says "We have not independently verified that PropellerAds personnel directed these campaigns" [S1, S2]. PropellerAds called the report "defamatory" [S2]. Monetag's own plugin page lists OnClick Popunder, Push Notification, In-Page Push, Interstitial and SmartLink as its formats [S22], all banned by the owner. | PUBLISHER-REPORTED (security research); CONFIRMED-OFFICIAL (format list) | **Disqualify.** |
| **PropellerAds** | As above. Also linked to Master134 (2018, Check Point) and Tag Barnakle, and named in a Digital Citizens Alliance case study on piracy-site malvertising [S1, S4]. Their earning model is pop and push. | PUBLISHER-REPORTED | **Disqualify.** |
| **Adsterra** | TechTarget's Master134 investigation (2019) covers Malwarebytes logging 400+ malvertising incidents tied to Adsterra in two weeks in 2016, and Adsterra's denials [S3]. A later report links Adsterra domains to IPs flagged on AbuseIPDB [S23]. Its flagship "Social Bar" format is marketed as looking "exactly like messages from social networking platforms", with a "1 new message" pulse and no opt-in needed [S24]. That is a fake-notification design, which counts as deceptive to a teenager whatever the vendor calls it. Indian CPMs, from Adsterra's own content: $0.214 (India desktop, date unclear) and $0.339 (May 2026 case study, 6.2M impressions) [S25, S26]. Very low money for high reputational risk. | PUBLISHER-REPORTED; MARKETING-CLAIM (vendor data); ESTIMATE | **Disqualify.** |
| **HilltopAds** | I found no independent security research, in either direction. Evidence is Trustpilot and affiliate reviews: refund disputes, opaque traffic-quality rules, adult popunder pricing [S27]. The business is pop/adult-vertical-led. | PUBLISHER-REPORTED (anecdotal); UNKNOWN (security record) | **Disqualify on format and vertical**, not on proven malvertising. |
| **MGID** | Chumbox/native "clickbait" is a well-documented pattern [S28, S29]. MGID's own blog concedes "79% of desktop scam ads were clickbait-based" (across the industry, by its account) and that malicious ads rose in H1 2025 [S30]. Publisher reviews mention low CPC, slow approvals and "misleading traffic location" [S31]. I found no independent study isolating MGID's India inventory. | MARKETING-CLAIM (MGID); PUBLISHER-REPORTED (anecdotal) | **Reject for a teen education site**: the format's typical creative (miracle cures, celebrity bait, "doctors hate") fails priority (1). |
| **Taboola / Outbrain (now Teads) / Colombia** | Outbrain closed its merger with Teads in 2025 and now operates as Teads [S32]. The chumbox literature centres on Taboola and Outbrain [S28]. Both are built for publishers with large traffic. I found no current public small-publisher route for India, and nothing on Colombia (Times Internet) as a self-serve option. | PUBLISHER-REPORTED; UNKNOWN (eligibility) | **Not available now**, and the format would be wrong anyway. |
| **Infolinks** | No minimum traffic; $50 minimum payout; NET45 [S33]. In-text and overlay formats (InFold/InFrame) on a reading-heavy study page work against student experience. The only evidence of ad quality is affiliate reviews. | ESTIMATE / MARKETING-CLAIM (affiliate sources) | **Weak option.** Low revenue on Indian traffic is likely (UNKNOWN), and the formats intrude. |
| **Media.net** | Ownership: sold for about $900M in 2016 to a Chinese consortium (Miteno/Shuzhi.AI; sources conflict); I found nothing on ownership after 2016 [S34]. Approval reportedly needs Tier-1 (US/UK/CA) traffic share, and rejection notices cite "low volume of traffic from Tier 1" [S9]. | PUBLISHER-REPORTED (competitor blog) | **Not viable** for Indian traffic. |
| **Ezoic** | New-site minimum of 250,000 monthly active users since 19 Feb 2026. The incubator takes about 20 a month [S6, S7]. Grandfathered status is lost if Ezoic is off a site for more than 7 days [S6]. Caution: competitor blogs (Newor Media) dramatise this change to sell themselves [S35]. | CONFIRMED-OFFICIAL | **Not available.** |
| **AdPushup / Vdo.ai (MCM)** | AdPushup reportedly targets about $5k a month in ad revenue (relayed on Trustpilot; I could not find it on an official page) [S8]. On Vdo.ai, Trustpilot publishers report delayed and unpaid invoices and NET-65 terms. The company answers that this is "very unlikely" [S36]. | UNKNOWN / PUBLISHER-REPORTED (anecdotal) | **Not available (AdPushup); not trustworthy enough to rely on (Vdo.ai)** until direct terms are seen. |

**Do "brand-safe" toggles cover all demand?** For pop/push networks, no independent evidence shows category blocks are enforced across their resold or RTB demand. Infoblox's description of TDS routing [S1] suggests the publisher cannot see the final landing page at all. Category blocking also does not catch cloaked creatives: landing pages that show reviewers one thing and users another. ThreatDown documents cloaking even inside Google Ads [S37]. Treat any "safe toggle" claim as MARKETING-CLAIM unless an independent ad-quality audit exists.

---

## 3. The case against ads-first

1. **The revenue is close to zero at current traffic.**
   - Indian AdSense page RPM estimates run from about ₹2 to ₹300 per 1,000 pageviews, and blog sources do not agree [S12, S13] (ESTIMATE).
   - Tier-3 network data for India clusters around $0.2–0.35 CPM [S25, S26] (vendor data).
   - Tabby currently gets single-digit search impressions a day. Even at the generous end, monthly ad revenue would likely be a few hundred rupees or less (ESTIMATE).
   - Seed prices in `supabase/migrations/0018_billing.sql` are Plus ₹59/month and ₹499/year; live prices may differ. One annual Plus sale (₹499) roughly equals 6,000–25,000 ad pageviews at a ₹20–80 RPM (ESTIMATE). So **one conversion a month likely beats the entire ad stack at today's traffic.**
2. **Ads and indexing compete for the same pages.** Google penalises ad-heavy layouts ("top heavy", 2012) and intrusive mobile interstitials (2017), and its page-experience guidance still asks whether ads distract from the main content [S38]. With 3,000 pages crawled but not indexed, adding anchors, side rails and multiplex units to borderline-quality pages is the wrong direction (inference).
3. **Student trust and return visits.** CLAUDE.md §2 calls for a "calm, fast, readable" experience for "100 questions in a sitting". One reported case of a collapsible anchor raising mobile CLS from 0.12 to 0.21 [S15] (anecdotal) is the kind of regression that hurts both Core Web Vitals and student patience. Google is also extending collapsible ("dynamic") anchors to desktop by default from May 2026 [S15] (CONFIRMED-OFFICIAL notice). The owner must opt out explicitly.
4. **The traffic itself is at risk.** Chegg, a question-answer education site, sued Google in Feb 2025, saying AI Overviews drove non-subscriber traffic down 49% year on year [S39] (PUBLISHER-REPORTED; Google disputes this). A PYQ answer site is exactly the kind of content AI Overviews summarise. A per-pageview business model tied to Google Search traffic is the most exposed model available.
5. **The counter-argument, stated fairly.** Ads can act as the "remove ads" upgrade reason for Plus, and AdSense is already wired in with conservative caps (1 slot on mobile, 40 per session; `src/lib/ads/policy.ts`). Leaving the existing AdSense tag pending costs nothing. **Recommendation: keep AdSense passive; do not spend engineering or reputational capital on a second network.**

---

## 4. The case against "AdSense is the safe default"

| Weakness | Evidence | Label |
|---|---|---|
| **"Low value content" is a catch-all for new sites**, and answer-only PYQ pages are a textbook target (copied official questions with no original value) | Google lists "sites that copy and republish content … without adding any original content or value" [S11]. Community guides call the label a catch-all [S11]. | CONFIRMED-OFFICIAL / PUBLISHER-REPORTED |
| **Review can stall for months** | Google says a few days to 2–4 weeks; reviews stall if the code is not on pages that "get regular views" [S40]. Forum users report waits of several months [S40]. Low traffic is itself the stall cause. | CONFIRMED-OFFICIAL / PUBLISHER-REPORTED |
| **Invalid traffic is an existential risk** | If disabled: "we will withhold all unpaid revenue". Appeals are effectively one-shot, and the publisher "may not open new accounts" [S14]. Students who share links in WhatsApp groups and repeatedly open pages from the same college NAT IPs (the GEO audit notes college Wi-Fi) are a plausible IVT pattern (inference). | CONFIRMED-OFFICIAL; inference |
| **Teen protections are not documented for AdSense supply** | Google's under-18 protections (personalisation off; gambling, dating, weight-loss and similar restricted) apply to "YouTube, Google Display, and Search ad campaigns" on Google Accounts, "restricted globally". Signed-out treatment is "may limit". AdSense is not named [S16, S17]. Demand from Google Ads is covered when the user is signed in and identified as under 18. Third-party demand through AdSense, and signed-out or unidentified teens, are UNKNOWN. | CONFIRMED-OFFICIAL; UNKNOWN |
| **Non-personalised or child-treatment ads cost revenue** | Tagging a request with TFAT "child" disables interest-based ads and remarketing. Google warns requests that do not meet requirements may get "limited ads or dropped entirely" [S41]. The size of the loss is UNKNOWN. | CONFIRMED-OFFICIAL |
| **The revenue share is lower than it looks** | Since the 2024 eCPM change, publishers get 80% of sell-side revenue after the buy-side fee. Google estimates the overall publisher share at about 68% [S42]. | CONFIRMED-OFFICIAL |
| **Rewarded ads need Google Ad Manager** | `src/lib/ads/loaders.ts` uses GPT rewarded slots, which requires a separate GAM network. "Watch an ad to unlock an extra paper", on a minors-heavy site and next to an exam, is a design the owner should consciously accept or drop. | Repo fact; judgement |

**Better alternatives for clean Indian education traffic, each with its own case against:**
- **Book and stationery affiliates.** Amazon.in books commission is about 4.72% per one fee-schedule summary [S43] (ESTIMATE; verify on the official page). That is low, but contextual, non-tracking-heavy and trust-preserving (a "recommended books for this chapter" block).
- **Direct coaching or edtech sponsorships.** These are higher value. However, CCPA's coaching-advertising guidelines ban "guaranteed selection" claims, false urgency and misleading success rates, and treat violations as breaches of the Consumer Protection Act 2019 [S44]. A sponsor that makes those claims on Tabby could drag Tabby in as the publisher or endorser (inference; the endorser provision is UNKNOWN). Sponsors also compete directly with Plus.
- **Google Ad Manager direct deals** need advertiser relationships Tabby does not have at this traffic level (inference).

---

## 5. Conflicting evidence

| Topic | Side A | Side B | My credibility judgement |
|---|---|---|---|
| PropellerAds/Monetag | Infoblox, Guardio and Confiant (2025): malicious ad infrastructure [S1] | PropellerAds: "defamatory … outright false" [S2] | Three security firms with DNS telemetry, dated 2025, carry more weight than a corporate denial. Infoblox itself grades attribution as moderate-to-high, not proven. **Enough to disqualify** under a safety-first priority. |
| Adsterra | Malwarebytes 2016 and Check Point 2018 incidents [S3] | Adsterra's "zero tolerance" statements and banned publishers [S5] | The evidence is old (2016–2019) and nothing comparably independent has appeared since; there is no clean audit either. The Social Bar design [S24] is current, and Adsterra's own words are enough. |
| Ezoic threshold | Newor Media: "2500% increase", "locks out 90%" [S35] | Ezoic: 250k MAU with grandfathering and an incubator [S6, S7] | Newor is a competitor writing marketing. Ezoic's own page is authoritative. Either way, Tabby is far below the bar. |
| Vdo.ai / HilltopAds / MGID payments | Trustpilot: "scam", unpaid invoices [S27, S31, S36] | Trustpilot and affiliate sites: "reliable weekly payouts" [S27, S31] | Both sides are self-selected, and affiliate sites earn per sign-up. Treat as UNKNOWN. The bias runs toward positive reviews on affiliate sites. |
| Adsterra India CPM | Affiliate blogs: $0.5–2 or $0.3–3 [S25] | Vendor's own tables: $0.21–0.34 [S25, S26] | Trust the vendor's lower figure. A vendor has no reason to understate its own CPMs. |
| AdSense India RPM | Blogs: $1–3 or ₹40–830 [S12] | A blog table for education: $0.30 RPM [S13] | All ESTIMATE, from SEO-bait blogs with affiliate motives. Only Tabby's own AdSense reports will settle it. |
| "Six-month rule" for Indian AdSense sites | Widely repeated | Not on Google's eligibility page [S45] | A myth. Do not plan around it. |

---

## 6. Risks other workstreams will likely miss

1. **The DPDP children's provisions apply to Tabby itself, not only to the ad network.** The Act prohibits tracking, behavioural monitoring and targeted advertising directed at children, meaning under 18. Rule 10 (verifiable parental consent) and related rules apply from about 13 May 2027 [S18]. Tabby knows class and target year from onboarding. **Signed-in users who are likely under 18 should get child-treatment or non-personalised requests (TFAT), whichever network is used, and the ad stack should not set cross-site identifiers for them.** The cost is lower RPM [S41]; the alternative is a statutory breach with exposure to the Data Protection Board.
2. **Exposure under the Online Gaming Act 2025.** Assented 22 Aug 2025. Section 6 bans advertisements that "directly or indirectly promote or induce" anyone to play an online money game, through any media; the penalty is up to 2 years and/or ₹50 lakh per SCC Online. The Rules (2026) and Chapter V penalties are in force [S19, S20]. Earlier MIB advisories (2022–2024) also told digital publishers and online ad intermediaries not to carry offshore betting or surrogate ads [S46]. Google bars gambling ads in India [S21], but Tier-3 networks openly publish guides on promoting gambling to India [S21] (MARKETING-CLAIM: proof that demand exists). How liability attaches to a publisher is UNKNOWN. The risk is not zero, and the target audience (teens) makes the optics severe.
3. **Untimed Test-mode ads** (Executive finding 6). This contradicts the owner's own "no ads during exams" rule and the CLAUDE.md §0 claim.
4. **Reputational blast radius.** A single screenshot of a betting, dating or "fake chat message" ad on a JEE practice page, shared in a student Telegram or WhatsApp group, could cost more retention than a year of ad revenue (judgement). Brand damage at this scale is asymmetric.
5. **Safe Browsing collateral.** I found no documented case of a publisher domain flagged because of these networks specifically. Hosting guides do list "deceptive advertising or unsafe third-party elements" as Safe Browsing triggers [S47]. A "Dangerous site" interstitial on tabbyprep.in would end SEO, AdSense eligibility and Razorpay trust at once (inference; probability UNKNOWN, impact catastrophic).
6. **Invalid traffic from Tabby's own ecosystem.** The test account, developers checking pages, college NAT IPs and classroom link-sharing are all plausible IVT patterns. Plus-account exclusion helps only for paying users. Developers should browse signed in as Plus, or with the ad tag blocked.
7. **Sponsor law (CCPA coaching guidelines)** applies to direct-deal fallbacks that look "cleaner" than networks [S44].
8. **Concentration on Google.** AdSense, Search traffic, AI Overviews and Ad Manager all sit with one counterparty. One policy action (IVT, low-value content, or a core update) can wipe out several revenue lines at once [S14, S39].

---

## 7. What would change my mind

- **On ads-first:** sustained traffic of at least 30–50k monthly pageviews, an approved AdSense account, and a measured RPM above ₹50 from Tabby's own reports, together with Plus conversion that does not fall when ads are on.
- **On Adsterra or Monetag:** a current (2025–26) independent ad-quality audit (Confiant, GeoEdge, or similar) showing a malvertising rate on Indian mainstream display inventory comparable to Google's, plus publisher-enforced category blocks verified by a third party. I do not expect this.
- **On MGID or Taboola:** a contractual guarantee of education-only or "family-safe" creative with human pre-approval, plus an India small-publisher route.
- **On AdSense as default:** a "low value content" rejection after the indexing problems are fixed. That would raise the priority of affiliate and sponsorship routes over any network.
- **On DPDP risk:** written guidance or a law-firm opinion that a JEE/NEET site serving contextual, non-personalised ads without cross-site identifiers is outside "tracking … or targeted advertising directed at children". That would turn a compliance risk into a configuration task.

---

## 8. Sources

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

## Phase 5 — challenge of the leading provider

Added 2026-12-05. Sources accessed 2026-12-05.

**Verdict: the primary choice and the avoid-list stand. Backup 2 is not realistic, Backup 1 should be split, and the plan contradicts itself on Auto ads.**

**1. Primary (AdSense only): agree, with three changes.**
- *Turn Auto ads off entirely* rather than trimming formats. "Manual units on content pages only" and "Auto ads on" are mutually exclusive. Auto ads injects anchor, side-rail and in-page units wherever Google chooses. Google is also expanding collapsible ("dynamic") anchors to desktop unless the owner opts out [S15]. The repo already has manual placements (`src/lib/ads/policy.ts`). AdSense review needs only the code on the pages, not Auto ads [S40] (CONFIRMED-OFFICIAL). Day 16 of "Getting ready" is still inside Google's 2–4-week window: do not remove and resubmit [S40].
- *Make "non-personalised" an engineering task, not a console checkbox.* For signed-in users whose onboarding implies they are under 18, send child or age treatment, or non-personalised requests [S41]. That is the DPDP §9 defence. Who implements it and how should be confirmed by the technical audit.
- *"All sensitive categories blocked" does not cover coaching ads.* The most relevant contextual demand is coaching and edtech. CCPA's coaching guidelines ban guaranteed-selection and false-urgency claims [S44]. Section 21 of the Consumer Protection Act 2019 lets the CCPA penalise "any person found to publish or is a party to publication" of a misleading ad, with a statutory defence for ordinary-course publishing [P2] (PUBLISHER-REPORTED; exact s.21(6) text unverified). The plan needs a weekly Ad review center sweep that blocks advertisers making rank or selection guarantees.

**2. Backup 1: split it. Keep affiliates; downgrade sponsorships.**
- *Amazon Associates.* The 3-sales-in-180-days rule [P3] (CONFIRMED-OFFICIAL per APPROVAL_RESEARCH) is not the real problem. Failure costs only a reapplication, although a rejected ID cannot be reinstated and links must be re-tagged. Two problems matter more:
  - *Money.* About 4.72% on a ₹400–700 book is roughly ₹20–33 per order [S43] (ESTIMATE).
  - *Eligibility.* Amazon's agreements bar sites "directed at children": under 13 in the US text, with "applicable local age thresholds" per a third-party mirror. Amazon's oneTag and Publisher Services terms bar child-directed sites outright [P4] (PUBLISHER-REPORTED; the Amazon.in text was not verified).

  India's DPDP defines a child as under 18. Someone must read the Amazon.in Operating Agreement before applying. **Downgrade it from "start now" to "start after the agreement check".**
- *Direct coaching sponsorships: drop for now.*
  - *Trust conflict.* CLAUDE.md §2 forbids "fake performance promises". Coaching ads are where Indian regulators found them [S44], and ASCI's education guidelines require claim substantiation [P5].
  - *Liability.* A hand-vetted, fixed-fee placement makes Tabby a knowing party to the copy. That weakens the ordinary-course defence and moves it toward endorser due diligence (s.21(5)) [P2].
  - *Competition.* Coaching brands sell the same thing as Plus.
  - **Narrow it** to book publishers, stationery and tools, with no outcome claims, labelled "Sponsored", and a written clause that lets Tabby veto the copy.

**3. Backup 2: not realistic. Remove it or re-scope it.**
- *The threshold is wrong by orders of magnitude.* AdPushup's reported floor is about $5k a month in revenue [S8]. At an Indian RPM of ₹30–80 (ESTIMATE), that needs about 5–14 million pageviews a month, not 100k.
- *It locks out AdSense.* MCM's Manage Account model allows one partner, and Ezoic-style partners require removing other ad code (APPROVAL_RESEARCH, findings 6 and 21). Moving to MCM means giving up direct AdSense.
- *Media.net cannot "inherit Google's category blocks".* It is not Google demand. It wants Tier-1 traffic, and its eligibility is unverified [S9].
- **Replace it with:** "Revisit at ≥1M PV/month with AdSense approved: request an MCM partner's written controls."

**4. Fixing exam-adjacent leaks first: agree, and make it a launch gate.** Gate `question-bottom` on `mode === "learning"`, not on `remaining === null`. Also remove the rewarded "watch an ad for an extra paper" offer, or justify it explicitly. It needs a separate Ad Manager network and sits at the doorway to an exam.

**5. "If rejected, do not fall back to tier-3": agree.** Add an IVT rule: team and test accounts browse as Plus.

| # | Source | Date | Label |
|---|---|---|---|
| P2 | Consumer Protection Act 2019 s.21: https://www.advocatekhoj.com/library/bareacts/consumerprotection2019/21.php ; PIB: https://pib.gov.in/PressReleasePage.aspx?PRID=1832906 | 2019 / 2022 | CONFIRMED-OFFICIAL (statute; s.21(6) wording unverified) |
| P3 | Amazon Associates, Application Review Process: https://affiliate-program.amazon.com/help/node/topic/G8TW5AE9XL2VX9VM | current | CONFIRMED-OFFICIAL (US page; .in per APPROVAL_RESEARCH) |
| P4 | ConductAtlas mirror of the Associates agreement (children provision): https://conductatlas.com/platform/amazon-associates/amazon-associates-program-policies/site-suitability-requirements-and-coppa-compliance/ ; Amazon Publisher Services agreement: https://ams.amazon.com/webpublisher/apsmanaged/apsagreement ; Amazon.in agreement (to verify): https://affiliate-program.amazon.in/gp/associates/agreement | 2021–2024 | PUBLISHER-REPORTED / CONFIRMED-OFFICIAL |
| P5 | ASCI, Guidelines for educational institutions, programmes and platforms: https://www.ascionline.in/wp-content/uploads/2023/05/ASCI-GUIDELINES-FOR-EDUCATIONAL-INSTITUTIONS-PROGRAMMES-AND-PLATFORMS.pdf | 2023-05 | CONFIRMED-OFFICIAL |
