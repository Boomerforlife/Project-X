# AdSense Compatibility and Compliance (Tabby Prep)

Access date for all sources: 2026-12-05. Not legal advice. Labels: CONFIRMED-OFFICIAL, PUBLISHER-REPORTED, ESTIMATE, MARKETING-CLAIM, UNKNOWN.
Research limits: WebFetch returned partial/truncated Google help pages (often no on-page date, only "(c)2026 Google" or "last updated Aug 4 2026"); many items below rest on search snippets and are marked accordingly. No sign-ups or browser use.

## 1. Executive findings

1. AdSense does not ban other networks per se. Google's ad placement policy says other publishers' ad code may share a page only with the site owner's permission and you are credited only for your own units (CONFIRMED-OFFICIAL, https://support.google.com/adsense/answer/1346295). The AdSense fetch of answer/48182 did not show a "using other networks" section (UNKNOWN whether it exists elsewhere).
2. The hard conflicts are formats, not networks: pop-ups/pop-unders (Google: no AdSense on sites that contain or trigger pop-unders; no more than 3 pop-ups), redirects/unwanted redirects, ads in windows opened without user interaction, malware/unwanted software, deceptive/disguised ads. Adsterra/Monetag/PropellerAds/HilltopAds core products (popunder, smartlink/direct link, onclick, push prompts) are in or near these categories. Verdict: N for those formats, Conditional only for banner/native units.
3. Highest-confidence recommendation: do NOT run any popunder/smartlink/onclick/redirect code on tabbyprep.in at any time while AdSense is live or under review. The audience includes minors, which raises both Google-policy and India-law exposure.
4. "Google-served ads on screens without publisher-content" and "low value content" are inventory policies; they matter for dynamically generated, thin or login-walled pages. Tabby's current exclusions (no ads in practice sessions/auth/checkout/etc.) are aligned with this.
5. A certified CMP is required by Google for serving ads in EEA/UK/Switzerland (CONFIRMED-OFFICIAL). For India-only traffic AdSense itself has no CMP requirement that I could verify; if EEA/UK/CH visitors can see ads, either geo-limit ads or add a certified TCF CMP.
6. MCM/Ad Manager partners (Ezoic, AdPushup, Publift, Setupad, Vdo.ai) can coexist with AdSense in principle (Ezoic documents AdSense mediation; MARKETING-CLAIM) but enforcement is shared: parent is accountable for child inventory. All such options are post-approval decisions.
7. India: Promotion and Regulation of Online Gaming Act 2025 prohibits advertising of online money games; DPDP Act s.9 bans tracking, behavioural monitoring and targeted ads to children. Any third-party network on a minor-heavy site that cannot guarantee no money-gaming ads and no behavioural targeting is a legal risk. Needs legal advice.

## 2. Compatibility matrix

Legend: Y / N / C(onditional). "Google status" = Google-certified/partner relationship as best verified. "Risk" is for the AdSense account. Most per-vendor cells are ESTIMATE grounded in the Google policies cited in section 3 unless stated.

| Provider | Coexist with AdSense | Conflicting formats | Google-partner status | Risk to AdSense | Action before/during review |
|---|---|---|---|---|---|
| Adsterra | C (banner/native only); N for popunder/smartlink/social bar redirects | Popunder, Smartlink (direct link), Social Bar/push prompts, interstitial-like | Not a Google partner (UNKNOWN; none found) | High if popunder/smartlink; Medium for banners (malvertising exposure) | Remove all code now; do not add during review |
| Monetag (PropellerAds sub.) | N for onclick popunder, push, SmartLink; C for banner only | Onclick popunder, push, interstitial, SmartLink, in-page push | Not a Google partner. Vendor claims AdSense compatibility (MARKETING-CLAIM, wordpress.org plugin page) contradicts Google pop-under policy | High; documented malvertising links (fake-CAPTCHA/Lumma, PUBLISHER-REPORTED/RESEARCHER-REPORTED) | Do not use |
| PropellerAds | N for popunder/onclick/push/direct link; C for banner | Same as Monetag | Not a Google partner; Master134 malvertising link reported by TechTarget | High | Do not use |
| HilltopAds | N for popunder/direct link; C for banner | Popunder, direct link, push | UNKNOWN (no source found) | High | Do not use |
| Infolinks | C | In-text (underlined keywords), in-frame, in-fold, search; in-text may disguise as content/links | Not Google partner | Medium (in-text can look like deceptive ads; Google disguised-ads rule) | Skip until post-approval; avoid in-text on student pages |
| Media.net | C | Contextual units near AdSense (pages with both fine in principle; placement/labelling rules apply) | Not Google; Yahoo/Bing network | Low-Medium; most-cited AdSense alternative that is policy-clean | Post-approval test only |
| MGID | C | Native widgets may mimic content/recommendations; ensure labelled "Advertisement/Sponsored" | Not Google | Medium (labelling, content-recommendation widgets with clickbait; minors) | Skip; content-recommendation units poor fit for minors |
| Taboola | C (publisher-gated, scale thresholds) | Native widgets, same labelling issue | Not Google | Medium | Not eligible at current scale (ESTIMATE); skip |
| Outbrain | C (publisher-gated) | Native widgets | Not Google | Medium | Not eligible at current scale (ESTIMATE); skip |
| Ezoic | Y/C | Needs setup of Ad Manager/mediation; Ezoic runs its own placeholder auto-placement | Google Certified Publishing Partner (CONFIRMED by partner programme mentions; Ezoic self-reports "Premier": MARKETING-CLAIM) | Medium (Ezoic changes ad code, may change ad density; AdSense mediation pays via AdSense) | Post-approval only; verify ad density and keep CBT/practice exclusions |
| Setupad | Y/C (MCM / Prebid wrapper) | Header bidding adds many ad units | Google-related MCM/Certified Publishing Partner (UNKNOWN; not verified) | Medium | Post-approval; confirm MCM status directly |
| AdPushup | Y/C | Layout testing; many units | Google Certified Publishing Partner (UNKNOWN: not verified in this research) | Medium | Post-approval |
| Publift | Y/C (Fuse, Ad Manager) | Many units, sticky | Google Certified Publishing Partner (UNKNOWN: not verified) | Medium; minimum traffic thresholds (ESTIMATE) | Not eligible at current scale |
| Vdo.ai | C | Outstream/video, auto-play, sticky video | MCM partner claims (UNKNOWN) | Medium-High (auto-play with sound is Better Ads violation; video on a minors site) | Skip |
| Colombia (Colombia / "Colombia" by Times Internet, India) | C (India-focused; Times Internet network) | Native/display | Not Google (ESTIMATE) | Medium | Post-approval; confirm user meant Colombia (typo "Colombia" interpreted as Colombia network) |
| Direct / affiliate | Y | Must be labelled, no deceptive placement, not incentivised clicks | n/a | Low if disclosed (edtech affiliate links, sponsored posts); must not use language prompting clicks | Safe starting path; follow ASCI edtech and disclosure rules |

Note: the "Colombia" row name in the brief reads "Colombia"; this is interpreted as Colombia (Times Internet's Colombia Ads). UNKNOWN whether this was meant.

## 3. Policy findings per question

### Q1. Can AdSense coexist with third-party networks?
- Google: "Ad code from another publisher may share a page only with the site owner's permission, and you are credited only for your own ad units." CONFIRMED-OFFICIAL (https://support.google.com/adsense/answer/1346295; page says no date; footer 2026).
- Conditions found: no mimicking or disguising of ads (ads indistinguishable from content are prohibited); labels only "Advertisements/Sponsored Links"; no more ads than publisher content ("Too many ads"); no pop-unders; no redirects; no ads in windows opened without user interaction; not auto-refreshing/auto-redirecting. CONFIRMED-OFFICIAL (https://support.google.com/adsense/answer/9335564; https://support.google.com/adsense/answer/1346295; https://support.google.com/publisherpolicies/answer/48182, last updated Aug 4 2026).
- Publisher responsibility: you must make sure no ad network or affiliate uses pop-ups/redirects/browser-changing software to send traffic to pages with AdSense. CONFIRMED-OFFICIAL.
- If a site violates, all publishers with ad code on it may be notified. CONFIRMED-OFFICIAL.
- Conclusion: coexistence is permitted (Conditional); no blanket exclusivity found. Note: this was not verified in the AdSense "other networks" help article specifically (UNKNOWN whether a separate article exists).

### Q2. Format-by-format
| Format | Verdict | Basis |
|---|---|---|
| Popunder | Not allowed. Google ads cannot be on pages loaded in a pop-up/pop-under, and sites that contain or trigger pop-unders may not carry Google ads | CONFIRMED-OFFICIAL (publisherpolicies/answer/48182; https://blog.google/products/adsense/clarification-around-pop-unders/, 2017) |
| Smartlink / direct link / onclick redirect | Not allowed if it redirects users to unwanted websites or is triggered without user intent | CONFIRMED-OFFICIAL for redirects; classification of specific vendor products = ESTIMATE |
| Push-notification prompts | Not directly addressed in sources fetched. Permission-prompt spam is a Better Ads/Chrome concern; Google says nothing found in fetched pages banning push. Risk Medium. | UNKNOWN (policy); ESTIMATE (risk). Monetag claims push is AdSense-compliant: MARKETING-CLAIM |
| Interstitials / vignettes | Allowed only in compliant forms (AdSense vignettes are Google's own; third-party full-page interstitials violate Better Ads "prestitial with countdown") | Better Ads Standards (https://support.google.com/webtools/answer/7129127, https://support.google.com/webtools/answer/7073774): pop-ups, prestitials with countdown, flashing animations, auto-play with sound, large sticky ads, ad density above 30% on mobile. Source vintage 2017-2019; one source lists expanded lists (ppc.land): contradiction in counts, see section 7 |
| In-text | Allowed only if clearly ads; underlined-keyword ads can look like content links (disguised ads rule) | ESTIMATE based on CONFIRMED-OFFICIAL deceptive-ads rule |
| Native widgets | Allowed if labelled and not misleading; not "resources/helpful links" headings | CONFIRMED-OFFICIAL (labels) |
| Sticky ads | Better Ads: large sticky ads violate; AdSense anchor is Google-compliant | Better Ads pages above |
| Auto-play video with sound | Violates Better Ads | CONFIRMED-OFFICIAL (Better Ads pages) |
Chrome's ad filter began 2018 in North America and Europe (ppc.land, secondary, PUBLISHER/INDUSTRY-REPORTED).

### Q3. Can malvertising get the domain flagged by Safe Browsing and disable AdSense/Search?
- Google AdSense policy: Google-served ads may not appear on screens with malware or unwanted software. CONFIRMED-OFFICIAL (https://support.google.com/publisherpolicies/answer/10437483; no Safe Browsing/redirect mention on that page).
- Google Search spam policies cover malicious redirects, hacked content, and note that third-party ad platforms can cause back-button hijacking, but Google acts on pages exhibiting it, not on the ad code. CONFIRMED-OFFICIAL (https://developers.google.com/search/docs/essentials/spam-policies; no date).
- Google Ads documentation: check flagged sites with Safe Browsing Site Status; warning issued at least seven days before suspension; appeal via Search Console. That is Google Ads (advertiser) policy, not AdSense; applicability to publishers = UNKNOWN.
- Evidence that ad networks serve malicious content: Guardio "DeceptionAds" fake-CAPTCHA/Lumma campaign through Monetag (https://www.infostealers.com/?p=4497; https://www.helpnetsecurity.com/2024/12/17/deceptionads-malvertising-fake-captchas-lumma-infostealer/, Dec 2024): PUBLISHER/RESEARCHER-REPORTED. Infoblox links Monetag to PropellerAds and malvertising (not independently verified by Infoblox itself): https://www.infoblox.com/blog/threat-intelligence/deniability-by-design-dns-driven-insights-into-a-malicious-ad-network/ (2025). TechTarget Master134 / Propeller Ads: https://www.techtarget.com/cybersecurity/feature/Inside-Master134-Propeller-Ads-connected-to-malvertising-campaign (older, 2018-19).
- No official source found stating that a third-party network's malvertising automatically causes a Safe Browsing flag on the publisher's domain, or that this disables AdSense. Safe Browsing flags a site when it hosts or serves harmful content; injected third-party scripts that redirect visitors plausibly qualify (ESTIMATE). One forum post (afflift.com/f/posts/167870) says networks themselves are strict about Safe Browsing flags: anecdotal.
- Verdict: plausible, not documented officially. UNKNOWN as hard evidence; treat as real risk.

### Q4. Does running Adsterra/Monetag/Propeller/Hilltop code during review affect approval?
- No official Google statement found that other networks block approval. Official position: ad policy violations (pop-unders, redirects, deceptive content) matter (CONFIRMED-OFFICIAL). Reviewers see the live site; pop-under code that triggers on click would be detected as a violation (ESTIMATE).
- Publisher reports: vendor blogs (MonetizeMore, Adsterra) list excessive pop-ups and thin content as rejection causes (MARKETING-CLAIM / PUBLISHER-REPORTED, no concrete case studies found in this search). A search for 2025-26 first-hand forum reports returned none: UNKNOWN.
- Advice: remove alternative ad code before and during review. Tabby currently runs none (per brief), so keep it that way until "Ready"/approved, then add only banner-class units from vetted vendors.

### Q5. Common rejection reasons, relevance to Tabby
- Inventory policy "Google-served ads on screens without publisher-content": no ads on screens without publisher content or with low-value content, under construction, or used for alerts/navigation/behavioural purposes. Also "Replicated content", "Too many ads", "Unsupported languages" (CONFIRMED-OFFICIAL, https://support.google.com/adsense/answer/9335564, no date).
- Google may disable ads on content it cannot evaluate: pages blocked by robots.txt or password-protected pages without login credentials provided (CONFIRMED-OFFICIAL, answer/1346295). Relevance: login-walled content cannot carry ads; Tabby already excludes them.
- Relevance to question banks: dynamic question pages are substantially PYQ text; replicated content risk (official papers are public: add commentary, solutions, curation). Tabby's 2026-12 commit indexes only question pages with worked solutions, which supports "value added". Ads should be on pages with surrounding explanatory text, not answer-only pages (ESTIMATE; consistent with repo's SEO decision).
- "Site behaviour: navigation" / low value rejection wording: not found in Google pages fetched; definitions UNKNOWN. Recommend not asserting.
- Pages that flash/redirect or are used for navigation only (hubs with just lists) are risk "screens used for navigation" (ESTIMATE).

### Q6. Ad Manager / MCM
- In MCM, the child publisher is responsible to Google for violations on its inventory; the parent is responsible for violations on child inventory it manages; Google can act against either and can disable MCM for the parent. CONFIRMED-OFFICIAL via search snippet (https://support.google.com/admanager/answer/2796370, https://support.google.com/admanager/answer/9059370, https://support.google.com/admanager/answer/11121390). Direct fetch of answer/6144665 returned 404.
- Child notified of termination, parent currently not (same FAQ).
- Whether the same site may use AdSense plus an MCM partner: not verified from Google pages. Ezoic describes AdSense linked via mediation with payment through AdSense (MARKETING-CLAIM, https://ezoic.com/google-adsense-partner-2). Policy strikes propagating across the same Google account/property: UNKNOWN.
- The Google Certified Publishing Partner programme exists (CONFIRMED-OFFICIAL via https://support.google.com/adsense/answer/9923323 listing in search); membership of AdPushup/Publift/Setupad/Vdo.ai NOT verified here.

### Consent and minors (Google)
- Certified CMP integrating TCF required for EEA, UK and Switzerland (Switzerland added 31 July 2024) for personalised ads: CONFIRMED-OFFICIAL (https://support.google.com/adsense/answer/13554116; Google says it does not check CMPs for full TCF/legal compliance). Non-certified CMP: eligible for non-personalised/limited ads.
- AdSense tags TFCD/TFUA are deprecated, replaced by "tag for age treatment" (TFAT), with a TEEN value announced May 2026; child setting disables personalised ads/remarketing (search snippets of https://support.google.com/adsense/answer/9009582 and https://support.google.com/adsense/answer/17042704): CONFIRMED-OFFICIAL by title, details UNKNOWN.
- Tabby default non-personalised is the right posture for a student audience.

## 4. India regulatory section (not legal advice)

- Promotion and Regulation of Online Gaming Act 2025 (Act 32 of 2025; assent 22 Aug 2025; Rules notified April 2026, in force 1 May 2026 per Mondaq): prohibits advertising of online money games directly or indirectly (CONFIRMED by secondary sources: https://www.mondaq.com/india/social-media/1785870/..., https://prsindia.org/..., Act PDF https://www.indiacode.nic.in/bitstream/123456789/22148/1/a2025-32.pdf not read). Exact penalty for ad ban UNKNOWN (press says up to prison/crores at bill stage, final unverified). Implication: a network serving rummy/fantasy/betting creatives to your pages could expose you; operators need contractual category blocking. NEEDS LEGAL ADVICE (liability of publisher vs advertiser).
- DPDP Act 2023 s.9 and DPDP Rules 2025 (notified 13 Nov 2025, G.S.R. 846(E)): verifiable parental consent for children under 18; no tracking, behavioural monitoring or targeted advertising directed at children. Rule 12 / Fourth Schedule give conditional exemptions (e.g., educational institutions, health, child safety) tied to limited purposes; they do not clearly cover commercial ad tracking (secondary sources: Storyboard18, DSCI, Tsaaro; PUBLISHER/COMMENTARY-REPORTED). Phased commencement: one tracker says Rule 12 and child provisions come into force 13 May 2027 (single secondary source, UNVERIFIED). Whether a free practice site is an "educational institution" for these purposes: UNKNOWN, legal advice.
- Implication: non-personalised ads only (already default); avoid third-party networks that fingerprint or retarget; analytics already cookieless. Age gating for onboarding and consent flows may be needed; flag to counsel.
- ASCI: Guidelines for advertising of educational institutions/programmes/platforms (updated 2023) require claims substantiation; report that over a quarter of edtech ads promise guaranteed results (secondary, Financial Express Nov 2025). ASCI rules on online gaming/betting ads: NOT FOUND in this research (UNKNOWN). Relevance: Tabby's own marketing copy must avoid guaranteed-rank claims (already in CLAUDE.md).
- IT Rules 2021/2023 online gaming amendments: not researched in depth (UNKNOWN); largely superseded by the 2025 Act (ESTIMATE).
- Items for counsel: publisher liability for gaming ads served by third parties; DPDP status of the platform and age verification; whether AdSense non-personalised ads count as targeted advertising; EU/UK/CH visitor handling.

## 5. Verified facts (CONFIRMED-OFFICIAL)
- AdSense pop-ups/pop-unders prohibition and 3-pop-up limit (publisherpolicies/answer/48182; answer/1346295).
- Third-party code allowed only with owner's permission; credited only for own units.
- Inventory policy: no ads on screens without publisher content, low value, replicated content, too many ads.
- Malware/unwanted software prohibited with Google ads.
- Certified CMP needed for EEA/UK/CH.
- Age treatment tags: TFCD/TFUA deprecated in favour of TFAT.
- MCM liability split between parent and child.
- Better Ads format lists exist (pop-ups, auto-play with sound, prestitial with countdown, large sticky ads; mobile density and flashing animation).

## 6. Unverified claims
- That Adsterra/Monetag/Propeller/Hilltop push or banner products are AdSense compliant (MARKETING-CLAIM).
- That any specific network triggers AdSense disabling (no evidence).
- Specific MCM/Certified-partner status of AdPushup, Publift, Setupad, Vdo.ai, Colombia, Infolinks, Media.net.
- Rule 12 DPDP commencement 13 May 2027 and exemption scope.
- Exact penalty for ads of money games.
- Reviewer behaviour during review (no official statement).

## 7. Contradictions
- Monetag: "fully compliant with Google AdSense" (wordpress.org plugin listing, MARKETING-CLAIM) vs Google's pop-under policy. Google wins.
- PropellerAds blog says popunders can coexist if AdSense is not in the opened window (pre-2017) vs Google 2017 rule that any site that contains/triggers pop-unders may not carry Google ads. Google wins.
- Better Ads: IAB/SEJ list 4 desktop + 8 mobile formats; ppc.land lists expanded counts.
- Google's own page text: "ads may not be opened in new window... does not apply to Ad Manager dynamic allocation": exception only for Google's own stack.
- Search results said ad placement page older than fetch metadata; page dates unreliable.

## 8. Risks
1. Popunder/smartlink networks: account termination risk and Safe Browsing/search risk (High).
2. Gaming/betting creatives from permissive networks on a minors audience: legal and reputational (High).
3. Thin or answer-only question pages with ads: low value rejection (Medium, mitigated by worked-solution-only indexing).
4. EEA/UK/CH traffic without CMP: non-personalised/limited ads only or ad loss (Low for India-focused site).
5. DPDP child-data obligations on tracking/ads (Medium, legal).
6. Layering MCM partners later: shared accountability and ad density (Medium).

## 9. Recommendations
1. Keep code from Adsterra/Monetag/Propeller/Hilltop completely off the site, now and permanently, for pop/direct-link/push formats.
2. Wait for AdSense approval before adding any other network; during review change nothing structural.
3. Post-approval candidates in order: direct/affiliate sponsorship (edtech-safe), Media.net contextual (verify minors policy), then Ezoic/MCM partner after traffic scale. Keep CBT, practice sessions, auth, checkout and account exclusions.
4. Block ad categories (gambling, gaming, dating, finance, crypto) in AdSense Blocking Controls and request sensitive-category blocks in any added network; keep non-personalised default.
5. Evaluate TFAT/TEEN age-treatment tag for signed-in minors and check Google's teen-protection behaviour (UNKNOWN details).
6. Geo-limit ads from EEA/UK/CH or add a Google-certified TCF CMP before targeting those users.
7. Get counsel on DPDP (children, ads, age gating) and Online Gaming Act exposure before adding any programmatic network.
8. Re-verify partner status directly in Google's partner directory before contracts.

## 10. Sources (access 2026-12-05)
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
