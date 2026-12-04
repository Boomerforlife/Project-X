# Network comparison: weighted decision matrix

Coordinator's consolidation, 2026-12-05. Scores are 1–10 and come from the specialist reports (file names in brackets in the notes below). `?` means UNKNOWN: there was no usable evidence, so the category is left out of that provider's weighted mean rather than given an arbitrary score. **Coverage** is the share of the total weight that had evidence. A low-coverage score is a weak score.

Weights (from the brief): Indian publisher eligibility 15, approval accessibility and speed 15, Indian traffic revenue potential 20, payment reliability 15, ad quality and brand safety 15, student experience 10, technical integration 5, AdSense compatibility 5.

**Veto rule (addendum A and the brand-safety agent's veto):** a provider vetoed on advertiser safety is disqualified whatever its weighted score. Vetoed and ineligible rows are ranked below every eligible row. So Adsterra's easy approval (9) cannot buy back its quality score (1).

## Matrix

| # | Provider | Elig 15 | Appr 15 | Rev 20 | Pay 15 | Qual 15 | UX 10 | Tech 5 | AdS 5 | Weighted | Coverage | Safety verdict | Confidence | Disqualified |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Direct sponsorship (books / stationery only; no coaching) | 10 | 4 | ? | 7 | 8 | 8 | 8 | 9 | 7.50 | 80% | CONDITIONAL (hand-vetted; no outcome claims) | Low | — |
| 2 | Google AdSense | 9 | 6 | 5 | 8 | 8 | 7 | 9 | 10 | 7.30 | 100% | CONDITIONAL | High | — |
| 3 | Amazon Associates India | 5 | 5 | 3 | 8 | 9 | 8 | 9 | 9 | 6.35 | 100% | PASS (we pick every link) | Low | — |
| 4 | Media.net | 5 | 3 | ? | 6 | 5 | 7 | 7 | 8 | 5.38 | 80% | CONDITIONAL (unverified controls) | Low | — |
| 5 | Google Ad Manager via MCM partner (AdPushup, Vdo.ai) | 3 | 3 | ? | 6 | 7 | 7 | 6 | 8 | 5.31 | 80% | CONDITIONAL (written confirmation that Google blocks are inherited) | Low | — |
| 6 | Setupad | 3 | 3 | ? | ? | 6 | 6 | 6 | 8 | 4.77 | 65% | CONDITIONAL | Low | — |
| 7 | Publift | 2 | 2 | ? | ? | 6 | 6 | 6 | 8 | 4.31 | 65% | CONDITIONAL | Low | — |
| 8 | Taboola | 2 | 2 | ? | 7 | 5 | 4 | 6 | 6 | 4.25 | 80% | CONDITIONAL | Low | — |
| 9 | Ezoic | 2 | 2 | ? | 6 | 6 | 5 | 4 | 3 | 4.06 | 80% | CONDITIONAL | Medium | — |
| 10 | Outbrain (Teads) | 2 | 2 | ? | ? | 5 | 4 | 6 | 6 | 3.62 | 65% | CONDITIONAL | Low | — |
| 11 | Infolinks | 6 | 6 | ? | ? | 3 | 3 | 6 | 6 | 4.85 | 65% | VETO (provisional) | Low | No documented category controls; in-text format |
| 12 | Vdo.ai | ? | ? | ? | 6 | 3 | 4 | 5 | 7 | 4.70 | 50% | VETO (provisional) | Low | No documented category controls |
| 13 | Adcash | 8 | 8 | ? | ? | 1 | 1 | 6 | 2 | 4.69 | 65% | VETO | Medium | Prohibited formats |
| 14 | Bidvertiser | 8 | 8 | ? | ? | 1 | 1 | 6 | 2 | 4.69 | 65% | VETO | Medium | Prohibited formats |
| 15 | Monetag / PropellerAds | 8 | 8 | ? | 4 | 1 | 1 | 6 | 1 | 4.50 | 80% | VETO | High | Prohibited formats; malvertising history |
| 16 | Raptive / Mediavine / Journey | 1 | 1 | ? | ? | 8 | 7 | 6 | 7 | 4.38 | 65% | PASS (if eligible) | Medium | Ineligible: Western-traffic requirement |
| 17 | Adsterra | 8 | 9 | 2 | 5 | 1 | 1 | 6 | 2 | 4.35 | 100% | VETO | High | Prohibited formats; malvertising history |
| 18 | Colombia (Times Internet) | ? | ? | ? | ? | 3 | 5 | 6 | ? | 4.17 | 30% | VETO (provisional) | Low | No documented category controls |
| 19 | HilltopAds | 7 | 7 | 2 | 4 | 1 | 1 | 6 | 2 | 3.75 | 100% | VETO | Medium | Prohibited formats; adult demand |
| 20 | MGID | 3 | 3 | ? | 6 | 2 | 2 | 6 | 6 | 3.63 | 80% | VETO | Medium | Ad quality unsuitable for minors |

Machine-readable copy: `provider_comparison.csv` (same rows, plus the key risk for each).

## How to read the top three

- **Direct sponsorship tops the table only because its revenue is UNKNOWN** and so drops out of the mean (80% coverage, low confidence). It is a sales activity, not an ad network. It is hard to sell at current traffic, so it is a supplement, not the primary partner.
- **Google AdSense is the only ad network with full evidence coverage and no veto.** It leads every network row by about 2 points. Its weakest scores are approval (6: the review is pending and templated question pages are a known rejection risk) and revenue (5: Indian non-personalised RPM is low).
- **Amazon Associates India** (lowered after Phase 5): its agreement treats sites directed at children as unsuitable, using under 13 or the applicable local age. In India that may be 18 (unresolved; coordinator search 2026-12-05, see SOURCES_AND_EVIDENCE). Read the amazon.in agreement before applying. It pays about ₹20–33 per book and needs 3 sales in 180 days.

## Scoring notes per category

- **Eligibility and approval** ([APPROVAL_RESEARCH.md](APPROVAL_RESEARCH.md)):
  - No published traffic minimum: AdSense.
  - Published minimums far above Tabby Prep's traffic: Ezoic (250k MAU, official), Publift (500k PV or $2k a month), Setupad (~100k), MGID (3,000 daily uniques), Freestar (~1M PV).
  - Western-traffic conditions: Raptive, Mediavine and Journey, which rule out an India-only audience at any volume.
  - No source anywhere gives an approval rate. Approval scores reflect thresholds and documented rejection reasons only.
- **Revenue** ([INDIA_REVENUE_MODEL.md](INDIA_REVENUE_MODEL.md)):
  - No network has verified Indian publisher earnings.
  - AdSense has multiple third-party estimates.
  - Adsterra ($0.21 CPM India desktop) and HilltopAds ($0.20 India Android) publish rate-card figures; both are marketing claims and both are low.
  - Everything else is UNKNOWN.
- **Payments** ([PAYMENT_RELIABILITY.md](PAYMENT_RELIABILITY.md)):
  - AdSense pays monthly (21st–26th) from Google Asia Pacific, Singapore.
  - Pop networks advertise low minimums only on PayPal, WebMoney, Paxum or crypto, which are poor routes for an Indian sole proprietor's books.
  - Some Trustpilot reviews report bans before payout (Adsterra, Monetag).
- **Ad quality** ([AD_QUALITY_AND_POLICY.md](AD_QUALITY_AND_POLICY.md)):
  - Only the Google stack documents self-serve category blocking, advertiser URL blocking and per-ad review that you can set yourself.
  - Google's own India policy still allows some gambling-adjacent (Rummy) ads, so Tabby must block them itself. Nothing gets an unconditional PASS.
- **AdSense compatibility** ([ADSENSE_COMPATIBILITY.md](ADSENSE_COMPATIBILITY.md)): other ad code is allowed on the same page, but pop-unders, unwanted redirects and malware are not. Ezoic requires replacing AdSense code with its own stack.
- **Technical** ([TECHNICAL_INTEGRATION_AUDIT.md](TECHNICAL_INTEGRATION_AUDIT.md)): AdSense is already integrated (9). Any second provider needs the provider interface proposed in section 8 of that audit.

## Disqualified, and why

| Provider | Reason | Evidence |
|---|---|---|
| Adsterra | Core formats are popunder, push and smartlink (prohibited); linked to the Master134 malvertising campaign; own India CPM ~$0.21 | AD_QUALITY_AND_POLICY, RED_TEAM_REVIEW |
| Monetag / PropellerAds | Prohibited formats; fake-CAPTCHA infostealer campaign served through it (Infoblox/Guardio, Dec 2024); push abuse and trojan APK infrastructure (Confiant, Sep 2025; PropellerAds disputes this) | AD_QUALITY_AND_POLICY, RED_TEAM_REVIEW |
| HilltopAds, Adcash, Bidvertiser | Pop/push-led formats; HilltopAds adult-vertical led | AD_QUALITY_AND_POLICY |
| MGID | Clickbait native ("chumbox") ads on a site full of minors; 3,000 daily uniques minimum | AD_QUALITY_AND_POLICY, RED_TEAM_REVIEW |
| Infolinks, Vdo.ai, Colombia | Provisional: no documented category controls. These can be reopened if the vendor documents blocking that covers all demand | AD_QUALITY_AND_POLICY |
| Raptive, Mediavine, Journey | Not a safety problem: they require Western-majority traffic | APPROVAL_RESEARCH |
