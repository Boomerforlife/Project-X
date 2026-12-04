# Ad Quality, Brand Safety and Policy Assessment (Tabby Prep)

Author role: Brand Safety and Advertising Quality specialist (VETO authority). Access date for all sources: 2026-12-05.
Scope: advertiser-side controls, formats, malvertising, minors/DPDP. Revenue is deliberately out of scope.

Evidence labels: CONFIRMED-OFFICIAL, PUBLISHER-REPORTED, ESTIMATE, MARKETING-CLAIM, UNKNOWN.
Method caveat: research was done with search plus page fetches. Several vendor help pages returned HTTP 403 (Taboola pubhelp, Adsterra blog) and Media.net, Infolinks, HilltopAds, Adcash, Bidvertiser, Vdo.ai, Colombia, Setupad, AdPushup and Publift returned no usable official page. Absence of evidence below is recorded as UNKNOWN, and under the veto rule UNKNOWN controls cannot be treated as passing. Most Google help pages carry no publication date (only "(c)2026 Google"), so source dates are "undated" unless stated.

## 1. Executive findings

1. Only the Google stack (AdSense, and Ad Manager via a partner) has publisher-side, self-serve, documented category blocking, a per-ad review tool and URL/advertiser blocking. Even Google states it does not guarantee that every related ad is blocked. So "CONDITIONAL" is the best possible grade for any network; nothing earns an unconditional PASS.
2. Popunder / push / smartlink networks (Adsterra, Monetag/PropellerAds, HilltopAds, Adcash, Bidvertiser) are VETO on format alone: their core products are the prohibited formats (popunders, forced redirects, push prompts). Google also forbids sites that trigger popunders from using AdSense (CONFIRMED-OFFICIAL), so mixing them would endanger the AdSense account.
3. Malvertising evidence exists for two of them: Adsterra (Check Point "Master134", 2018, with TechTarget follow-up dated 2019-10-31 showing continued connections) and Monetag/PropellerAds (Guardio Labs and Infoblox, reported 2024-12-17: fake-CAPTCHA to Lumma infostealer, up to 1M impressions/day over 3,000+ publisher sites). Both are third-party reports; the networks dispute or have not answered.
4. Google treats under-18 audiences specially (no ads personalization for users under 18 signed in; restricted categories incl. dating, weight loss, adult media for teens; gambling/alcohol limited under default treatment). That helps Tabby Prep's audience but is applied by Google, not by us, and only for signed-in users with age signals.
5. India DPDP Act s.9(3) prohibits tracking, behavioural monitoring and targeted advertising directed at children (under 18) irrespective of consent, subject to exemptions (secondary sources, not read in the Gazette). Taken literally, personalised ads for a 15-17 audience are a legal risk; non-personalised/contextual ads are the safe design. Needs legal review.
6. Exam integrity: no ads in CBT/practice sessions (already the site rule per CLAUDE.md) is correct and should be a hard contract requirement for any partner.

## 2. Verdict table

| Provider | Verdict | Category controls | Format controls | Malware screening | Key evidence | Confidence |
|---|---|---|---|---|---|---|
| Google AdSense | CONDITIONAL | Self-serve sensitive + general categories, per site or all sites; URL blocks; Ad review center. Not guaranteed. Site-level blocking "only applies to AdSense for Content ads". | Per-unit placement; auto ads can be limited; no popunders allowed by policy | Google's own ad review (opaque) | CONFIRMED-OFFICIAL support.google.com/adsense/answer/180609, /164131 | High |
| Google Ad Manager via MCM partner | CONDITIONAL | Same Google controls plus protections, sensitive-category blocking, advertiser/brand blocks (Ad Manager help pages) | Fine-grained, per ad unit | Google plus optional third-party scanners via partner | CONFIRMED-OFFICIAL Ad Manager help 2541069, 2913554, 6083154 | Medium (partner-specific terms unseen) |
| Ezoic | CONDITIONAL (low) | Ad Categories Blocked (gambling named; defaults block Social Casino, References to Sex, Sexual and Reproductive Health); Advertiser Blocker; bad-ad report flow. Whether it covers ALL demand partners is UNKNOWN | Placement via Ezoic tooling; layout shifting is a CWV risk | Not verified | CONFIRMED-OFFICIAL support.ezoic.com articles (undated) | Low-Medium |
| Media.net | CONDITIONAL (unverified, do not onboard before written confirmation) | UNKNOWN (no official page retrieved) | UNKNOWN | UNKNOWN | no evidence | Low |
| Taboola | CONDITIONAL (probably ineligible on traffic; unverified) | Publisher content blocking tool exists ("full editorial control"); advertiser policy bans some gambling framing. Category granularity UNKNOWN (page 403) | Native widgets only | UNKNOWN | Taboola help snippets via search | Low |
| Outbrain | CONDITIONAL (low) | Publisher "Filtered Content" tab; IAS integration for contextual blocking (advertiser/DSP side) | Native | IAS integration (MARKETING-CLAIM/trade press) | outbrain.com/help, martech.org (undated) | Low |
| MGID | VETO (provisional: evidence gap, native chumbox on a minors audience) | UNKNOWN; policy page text not retrievable | Native | MGID markets malicious-ad detection (MARKETING-CLAIM) | mgid.com blog | Low |
| Adsterra | VETO | No publisher-side category control found; blacklisting guide is advertiser-side | Popunder, social bar, smartlink, push are core | Claims zero tolerance and scanning (MARKETING-CLAIM) | TechTarget 2019-10-31 (Master134); search results | High |
| Monetag / PropellerAds | VETO | No publisher-side category control found; policy bans only sexual/malware/fake-warning ads and "illegal" gambling | Popunder, push, smartlink, vignette are core | Internal moderation (MARKETING-CLAIM); cloaking evades it | Help Net Security 2024-12-17 (Guardio/Infoblox) | High |
| HilltopAds | VETO | UNKNOWN | Popunder/push core (per network type) | UNKNOWN | no official page retrieved | Medium (format-based) |
| Adcash | VETO | UNKNOWN | Popunder/push/interstitial core | UNKNOWN | not researched in depth | Medium (format-based) |
| Bidvertiser | VETO | UNKNOWN | Popunder/interstitial/toolbar heritage | UNKNOWN | not researched in depth | Medium |
| Infolinks | VETO (provisional) | None found | In-text, pop-style, in-fold | UNKNOWN | no official page | Low |
| Vdo.ai | VETO (provisional) | UNKNOWN | Outstream/in-read video, autoplay | UNKNOWN | no official page | Low |
| Colombia (Times Internet) | VETO (provisional) | UNKNOWN; India-centric native with a broad advertiser pool | Native | UNKNOWN | no official page | Low |
| Setupad / AdPushup / Publift | CONDITIONAL, only as managed Google Ad Manager stacks | Inherit Google controls IF run through GAM/MCM; their own ad-quality tooling is MARKETING-CLAIM; minimum traffic likely not met by a new site | Configurable | Often add a scanner (UNKNOWN which) | UNKNOWN, not researched | Low |

Notes: "VETO (provisional)" means no enforceable publisher control was evidenced; it flips to CONDITIONAL if the vendor provides written documentation of category blocking that applies to all demand, with a sample ad-review report.

## 3. Format-by-format assessment

| Format | Student trust | Mobile UX | CLS / INP / LCP | SEO | Exam integrity | Call |
|---|---|---|---|---|---|---|
| Fixed banner (display) | Neutral | Fine if small | Good if slot has reserved size | Neutral | Keep out of sessions | Allowed on browse pages |
| Responsive display | Neutral | Good | CLS risk if height not reserved; reserve min-height | Neutral | As above | Allowed |
| In-content / in-article | Medium (inline can resemble content) | Good if labelled | CLS risk above the fold; INP neutral | Neutral | Not in question text | Allowed on guides/PYQ landing pages only, labelled |
| In-feed | Medium | OK | CLS risk | Neutral | Not in practice lists during a session | Conditional |
| Native / recommendation widgets | Low-Medium (clickbait, "chumbox" risk, minors) | OK | Heavy JS, CLS and INP risk (ESTIMATE) | Neutral | Never in tests | Carefully controlled only; currently no vendor evidenced |
| In-text (Infolinks) | Low (hover links read as content links) | Poor on touch | INP risk | Possible link-scheme/UX concerns (ESTIMATE) | Interferes with reading questions | Reject |
| Sticky / anchor | Medium | Covers content, fat-finger clicks | CLS if mishandled; Google anchor is sized | Page-experience risk if intrusive | Reject in practice/CBT | Allowed only bottom anchor on browse pages, dismissible; reject in app |
| Video (outstream/instream) | Low | Autoplay, data cost | LCP/INP heavy | Neutral | Reject | Reject |
| Rewarded | Medium | Ok | n/a on web | n/a | Would gate content/answers | Reject (interrupts learning) |
| Interstitial / vignette | Very low | Full-screen interruption | CLS/INP penalties; Google Search interstitial guidance | Penalty risk | Absolutely not | Prohibited |
| Popunder | Very low | Opens extra tabs | Not measured | Google bans sites triggering popunders from AdSense (CONFIRMED-OFFICIAL blog.google clarification around pop unders) | Destroys exam focus | Prohibited |
| Push prompts | Very low | Permission spam | n/a | Spammy signal | n/a | Prohibited |
| Smartlink / direct link | Very low | Redirects | n/a | Forced redirect pattern | n/a | Prohibited |

Mock exam rule: zero ad requests in CBT, test mode and active practice (contract term). Results/review pages should also stay ad-free in the first launch to avoid stress-time distraction.

## 4. Children/teen and DPDP considerations

CONFIRMED-OFFICIAL (support.google.com/adspolicy/answer/15416897, undated):
- Teens are users above the digital age of consent and under 18; children are below it. Ads personalization is disabled for both on accounts that indicate age.
- Restricted categories for teens: adult media, body modification and weight loss, dating and relationships, shocking content, adult-oriented virtual worlds/chat. Default treatment (unsigned/unknown age): adult content, alcohol, gambling and shocking content may be limited.
- Coverage listed: YouTube, Google Display Ads, Display & Video 360 "with more to be added". Whether this covers every AdSense auction path is not stated on the page: treat as partial.
- AdSense TFCD/"tfcd=1" disables interest-based ads and remarketing for tagged requests (support.google.com/adsense/answer/12290846, search summary). Using it on the whole site also signals "child-directed" which has revenue and legal consequences (COPPA is US law; the audience is 15-19 so "child-directed" under COPPA, under 13, likely does not apply, but DPDP defines children as under 18).
- UNVERIFIED: a secondary source (ppc.land) reports a May 2026 Google signal "TFAT" (CHILD/TEEN/UNSPECIFIED) replacing TFCD/TFUA. Check AdSense announcements before implementing.
- India-specific: Google's gambling policy allows Rummy ads to target India (support.google.com/adspolicy, "Update to Gambling and Games Policy: India (January 2026)"). Real-money gaming categories are therefore not uniformly blocked by Google policy; Tabby Prep must block the Gambling & Betting category itself, and block advertiser domains seen in review.

DPDP Act 2023 and Rules 2025 (secondary sources: taxmann, DSCI brief, LiveLaw, Bar and Bench, Mondaq; not read in the official Gazette):
- Child = under 18. Verifiable parental consent required before processing a child's data (Rule 10 mechanics).
- s.9(3): no tracking, behavioural monitoring or targeted advertising directed at children, regardless of consent; exemptions via the Fourth Schedule (education institutions, etc.). Sources disagree on breadth; an ed-tech website is not clearly an "educational institution".
- s.9(2): no processing likely to cause detrimental effect on well-being (gambling/loan ads would be hard to defend as harmless).
- A DSCI brief states a compliance date of 13 May 2027 for Rule 10 (UNVERIFIED against Gazette). Rule dates may differ for other provisions.
Implications: (a) serve non-personalised, contextual-only ads to all users under 18 or whose age is unknown; (b) do not put ad identifiers in analytics; (c) disclose in the privacy policy; (d) obtain legal opinion before launch. This is not legal advice.

## 5. Verified facts

| Fact | Source | Source date | Label |
|---|---|---|---|
| AdSense lets publishers block sensitive categories, general categories, advertiser URLs, per site or all sites; Ad review center lists ads from the last 30 days | support.google.com/adsense/answer/180609, /164131, /186376 (via search) | undated | CONFIRMED-OFFICIAL |
| Google "makes its best attempt" and does not guarantee blocking of every related ad | support.google.com/admob/answer/3150953 (via search summary) | undated | CONFIRMED-OFFICIAL |
| Site-level sensitive-category blocking applies only to AdSense for Content ads; limited languages; "use sparingly" | support.google.com/adsense/answer/180609 (fetched) | undated | CONFIRMED-OFFICIAL |
| Google does not allow Google ads on sites that contain or trigger pop-unders | blog.google/products/adsense/clarification-around-pop-unders/ | undated | CONFIRMED-OFFICIAL |
| Interstitial pages and non-content pages not allowed for AdSense content ads | support.google.com/publisherpolicies/answer/48182 | undated | CONFIRMED-OFFICIAL |
| Ezoic: category blocking with 3 default blocks; each block lowers EPMV | support.ezoic.com/kb/article/understanding-ad-categories (fetched) | undated | CONFIRMED-OFFICIAL |
| Ezoic: separate Advertiser Blocker; bad-ad reporting needs screenshot and click-through URL | support.ezoic.com/kb/article/advertiser-blocker-app | undated | CONFIRMED-OFFICIAL |
| Check Point tied Adsterra to Master134 (10,000+ hijacked WordPress sites); Adsterra domains still connected to the malicious IP through 2019-09-14; Adsterra denied knowing | techtarget.com/cybersecurity/news/252473229 | 2019-10-31 | PUBLISHER-REPORTED (security researchers/press); Adsterra response is MARKETING-CLAIM |
| Guardio Labs and Infoblox traced a fake-CAPTCHA Lumma infostealer campaign to Monetag, up to 1M impressions/day across 3,000+ publisher sites | helpnetsecurity.com/?p=319766 | 2024-12-17 | PUBLISHER-REPORTED (researcher report); no Monetag response in article |
| Monetag publisher rules: mainstream sites only; porn/torrent banned; policy bans "illegal" gambling; no publisher category toggles documented | help.monetag.com/en/articles/6726292, docs.monetag.com | undated | CONFIRMED-OFFICIAL |
| Taboola publishers retain editorial control to block recommended content | pubhelp.taboola.com (403, via search snippet) | undated | UNVERIFIED snippet |
| Outbrain publishers can block content via Filtered Content tab; DSP brand-safety filters and IAS integration | outbrain.com/help/publishers-dashboard/how-to-block-a-content/, martech.org | undated | CONFIRMED-OFFICIAL (publisher tab); MARKETING-CLAIM (IAS efficacy) |
| Google restricts teen categories and disables personalization for under-18 accounts | support.google.com/adspolicy/answer/15416897 | undated | CONFIRMED-OFFICIAL |
| Google's India gambling policy update, January 2026; Rummy allowed in India under Google Ads policy | support.google.com/adspolicy/answer/16532050 and Google Ads gambling policy (via search) | 2026-01 | CONFIRMED-OFFICIAL |
| Chrome may show "Deceptive site ahead" if a site contains social-engineering content incl. deceptive embedded ads | developers.google.com/search/docs/advanced/security/social-engineering | undated | CONFIRMED-OFFICIAL |
| Industry malvertising rose 42% in 2025; redirect malware seen across 48 ad networks; GeoEdge: redirects 48% (Q1) to 66% (Q2) of attacks | helpnetsecurity.com/2026/03/05 ; GeoEdge reporting | 2026-03-05 | ESTIMATE (vendor data, not independent) |

## 6. Unverified claims

- Adsterra, Monetag, Media.net, HilltopAds and other vendors: claims of GeoEdge/Confiant scanning, "zero tolerance", "mainstream/premium feed" (MARKETING-CLAIM; no independent evidence of effect).
- Any publisher-side category blocking for Adsterra, Monetag, HilltopAds, Infolinks, Media.net, MGID, Vdo.ai, Colombia: UNKNOWN. Not found, not proven absent.
- Whether Ezoic category blocks cover all demand partners: UNKNOWN (article silent).
- Whether Google teen protections apply to all AdSense display auctions: UNKNOWN (page lists YouTube, Google Display Ads, DV360).
- TFAT replacing TFCD (May 2026): single secondary source.
- DPDP exemption breadth and Rule 10 date (13 May 2027): secondary sources only.
- 2024-2026 publisher complaints specific to adult/gambling ads leaking through filters, and to Safe Browsing flags caused by a named network: not found. Searches returned no Reddit/forum threads on this; the lack should not be read as absence of problems. No documented case was found of an ad network's ads causing a Safe Browsing warning for its publishers (TechCrunch 2016 indicates Google targets entities that regularly run deceptive ads, not one-off rogue ads; dated).
- HilltopAds, Adcash, Bidvertiser, Infolinks, Vdo.ai, Colombia, Setupad, AdPushup, Publift: no official or independent evidence gathered; verdicts rely on format/category or are provisional.

## 7. Contradictions

1. Google defaults: a search summary said restricted sensitive categories (e.g. Gambling) are blocked by default and standard ones allowed, while the fetched AdSense 180609 page does not say which are blocked by default. Verify in the account's Brand safety screen.
2. Google "gambling blocked" vs India policy: Google's policy permits Rummy ads in India, so "restricted category" does not guarantee that no real-money gaming ad can appear unless Tabby Prep blocks the category and domains.
3. Monetag gambling: its docs ban "illegal online gambling" only, while a Monetag blog (via search summary) says real-money iGaming is allowed unless illegal. Neither matches Tabby Prep's blanket ban.
4. Adsterra says "zero tolerance" and denies knowing; Check Point and TechTarget say it received traffic directly from the Master134 IP.
5. DPDP s.9(3) is read as an absolute ban on targeted ads to children by some sources, with exemptions by others.
6. AdSense help says blocking should be "used sparingly" for revenue, which conflicts with the zero-tolerance requirement; revenue loses.

## 8. Risks

- Residual leakage even on the best stack: category blocking is classifier-based and not guaranteed; new advertiser domains appear daily. Ad review center is retrospective (30 days).
- Account risk: adding any popunder/push network alongside AdSense breaches AdSense policy and could terminate the account (CONFIRMED-OFFICIAL).
- Legal: personalised ads to under-18 under DPDP; the ban's practical enforcement is untested.
- Reputation: a single gambling/loan/adult ad shown to a 15-year-old on a free exam site is a headline risk disproportionate to ad revenue.
- CWV: ad slots without reserved space harm CLS; heavy native/video harm INP/LCP (ESTIMATE).
- Site review: project memory notes AdSense site review was pending in earlier work; this assessment does not change that, and a rejection must not trigger a fallback to a VETO network.

## 9. Recommendations

1. Primary: AdSense (Google), later Ad Manager via an MCM partner only if that partner confirms in writing that it inherits Google sensitive-category and URL blocks, offers no non-Google demand without the same blocks, and exposes a per-ad review report.
2. Day-one AdSense configuration: block Gambling & Betting, Dating, Alcohol, Tobacco/drugs, Sexual content, Weight loss/Health claims, Politics, Religion, Financial services/loans, Crypto, Get-rich categories where available; use "all sites" blocking plus site-level; check the Ad review center weekly for the first month; maintain a URL blocklist; disable auto ads that place anchors/vignettes, keep manual placement.
3. Treat all traffic as potentially under 18: non-personalised ads only (and evaluate the TFCD/"TFAT" tagging with legal counsel).
4. Contractual/technical hard rules: no ad script or iframe on /tests, CBT, practice player, results; blocklist enforced in code; kill switch to remove ads site-wide.
5. Do not onboard any VETO network; do not use "mainstream tier" claims as evidence.
6. Before any native/managed partner is considered, request in writing: category list, whether blocks apply to all demand and RTB, scanner vendor and dashboard, sample ad review export, response SLA for bad ads, DPDP-compliant child-data terms.
7. Monitor via Search Console Security Issues, an ad-quality sampling routine, and a user-facing report-ad link.

## 10. Sources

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
