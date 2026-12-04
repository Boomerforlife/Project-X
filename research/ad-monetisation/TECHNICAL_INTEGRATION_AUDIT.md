# Technical Integration Audit: ad-monetisation partner study (Tabby Prep)

Read-only audit, 2026-12-05. Paths are relative to the repo root. CONFIRMED = read in code/docs. INFERRED = reasoned, not observed at runtime. Nothing was run, built or deployed.

## 1. Executive findings

1. An ad layer exists and is well gated, but it is AdSense/GPT-specific in its loaders, config, slot markup and CSS. Policy (`src/lib/ads/policy.ts`) is provider-independent already; everything else is not. CONFIRMED.
2. Server eligibility is `GET /entitlements` -> `ads.eligible = tier==='FREE' && ADS_ENABLED` (`apps/api/src/entitlements/policy.ts:68-71`; `apps/api/src/config.ts:46`). `ADS_ENABLED` is an API env var (default true), so an API-side kill switch exists today, but only a global one (no per-provider/per-placement/per-route flags). Contract: `packages/contracts/src/dto/monetization.ts:48-53`.
3. Ads are suppressed for Plus and on any fetch failure: client-side gating with a server-decided flag, fail closed (`src/components/ads/AdsProvider.tsx:171`, `src/lib/api/monetization.ts:59-67`). No flash-of-ads: nothing renders until `ready` (`AdSlot.tsx:225`; `SiteAdScript.tsx:387`). Cost: the first ad is delayed by one /entitlements round trip. Not server-enforced in the sense of HTML: ad markup is never SSR'd; the third-party tag is simply never injected for Plus. Fine.
4. REAL GAPS (details in section 4):
   - G1 The AdSense/Funding Choices scripts, once loaded, are never removed on client navigation into `/cbt/`. They are only paused (`pauseAdRequests=1`) and CSS-hides Auto-ad anchors/side rails/in-page (`SiteAdScript.tsx:411-416`; `src/app/globals.css:297-304`). Vignette/interstitial ads (`data-vignette-status`) and the Funding Choices consent/recovery overlay are NOT in the hide-list. Both are Google-served from scripts that remain in memory (INFERRED for vignette/overlay behaviour; CONFIRMED that no CSS or teardown covers them).
   - G2 `/results/` (including `?from=cbt`, straight after an exam submit) carries a display ad (`policy.ts:103`; `src/components/results/ResultsView.tsx:455`; CBT redirects there at `src/components/cbt/CbtExam.tsx:79,269`). The policy comment itself says results are an ad zone, but CLAUDE.md treats results as a calm-but-sensitive surface; a product decision.
   - G3 `/plan/` (study plan / diagnostic follow-up) and `/leaderboard/` are not in `BLOCKED_PREFIXES` (`policy.ts:110-128`); `policy.test.ts` even asserts `/plan/` allows ads (`policy.test.ts:~48`). The policy header says the diagnostic/plan flow is never shown ads (`policy.ts:68-73`); that is only true for the question screens (`/practice/new/` is blocked, `/practice/session/` is manual-only). The script loads on `/plan/` and, if Auto ads are on in the AdSense console, Auto placements can appear there.
   - G4 Privacy text over-claims: "We never show ads during a question, practice session, test or CBT" (`src/app/(site)/privacy/page.tsx:95-97`) vs a live `question-bottom` display unit inside `/practice/session/` (`policy.ts:106`; `PracticePlayer.tsx:392`). Policy-compliance risk, easy fix.
   - G5 Docs and code disagree on Auto ads. Handover says "keep Auto ads OFF" (`docs/MONETIZATION_HANDOVER.md:53,96`). Code comments and CSS assume Auto ads can be on (`SiteAdScript.tsx:7-10,361-364`; `globals.css:296`; `policy.ts:68`). The script URL carries only `client=` (`loaders.ts:302`), so Auto ads are controlled purely in the AdSense console, outside version control. Needs an owner-confirmed state.
   - G6 No consent mechanism of the app's own (CMP) and no TCF string handling; CSP script-src is Report-Only (not enforced). See sections 6, 7.
5. Rewarded flow trust limit is documented and capped; claim outcome is client-reported (`RewardedOffer.tsx:98-106`; `docs/MONETIZATION_HANDOVER.md:54,149`). Not an invalid-traffic risk (opt-in, user-initiated), but an incentive-integrity one.

## 2. Current architecture (CONFIRMED)

- Next.js App Router, `cacheComponents: true`, `partialPrefetching: true`, `trailingSlash: true`, `output: "standalone"` on Cloud Run (`next.config.ts:66-83`). Behind Firebase Hosting (`docs/ARCHITECTURE.md:8-16`). API: Hono on Cloud Run; Supabase for Postgres and auth.
- Route groups (`src/app`): `(site)` public/indexable, with header, footer, `CatCameo`, and the site-wide content ad (`src/app/(site)/layout.tsx:14-26`); `(app)` signed-in, `noindex` (`(app)/layout.tsx:12`); `(auth)` login/signup/onboarding, `noindex`; `(exam)` = `/cbt/` only, own chrome, `noindex` (`(exam)/layout.tsx`); `(focus)` = `/practice/session/`, no site chrome (`(focus)/layout.tsx`).
- Public/indexable (site): `/`, `/[track]/...` (hubs, subject, chapter, PYQ year/paper, question pages), `/resources/*`, `/study-plans/`, `/pricing/`, `/about`, `/contact`, `/privacy`, `/terms`, `/refund-policy`, `/pay/[token]`. Private: `(app)` (dashboard, practice, tests, results, notebook lists, progress, plan, account, billing, admin, leaderboard), `(auth)`, `(exam)`, `(focus)`.
- `/tests/[paperId]` is only a permanent redirect to the PYQ paper page (`src/app/(app)/tests/[paperId]/page.tsx`).
- No `middleware.ts`/`proxy.ts` exists (searched). No per-route CSP possible today without adding one.
- Auth: Supabase auth in the browser; token via `getToken()`; `AdsProvider` refetches entitlements on every auth status change (`AdsProvider.tsx:110-120`). Plus = billing pass; `plusUntil` > now -> `PLUS` (`apps/api/src/entitlements/routes.ts:41-42`). `PRIVATE` cache on the response. The root layout wraps everything in `AdsProvider` and mounts `SiteAdScript` once (`src/app/layout.tsx:57-63`), so the ad layer lives across all route groups, including `(exam)` and `(focus)`. That is the structural reason G1 exists.

## 3. Ad layer as built (CONFIRMED)

| File | Role |
|---|---|
| `src/lib/ads/config.ts` | Build-time `NEXT_PUBLIC_*`: mode off/test/live (`:5,32`), publisher id default hard-coded `ca-pub-2970121715798701` (`:29,35`), slot ids (`:36-41`), GAM rewarded unit (`:42`), NPA default on (`:43`), policy JSON (`:44`). Changing any of it needs a rebuild. |
| `src/lib/ads/policy.ts` | Pure policy: `PLACEMENTS` (`:99-107`), `BLOCKED_PREFIXES` (`:110-128`), `MANUAL_ONLY_PREFIXES` (`:137`), caps (`:157-164`; 1 mobile / 2 desktop slots per page, 40 displays per tab, in-feed every 12/15 rows max 2, rewarded 90 s apart max 3 per tab). Tested in `policy.test.ts`. |
| `src/lib/ads/loaders.ts` | `loadAdSense()` (`:295`), `loadFundingChoices()` (`:319`), `loadGpt()`/`showRewarded()` (`:345,370`). Plain `document.createElement("script")`, async, cached promise; no destroy function. |
| `AdsProvider.tsx` | Entitlements state, device, per-page slot budget (`claim/release` keyed on `location.pathname`, `:129-138`), sessionStorage counters (`:16-32`). Also the app-wide plan state (`useEntitlements`). |
| `AdSlot.tsx` | Gates (`:224-240`), IntersectionObserver lazy request with 300px margin (`:259`), unfilled/timeout collapse (`:265-287`), "Advertisement" label + Plus upsell, `<ins class="adsbygoogle">` markup (`:319-329`). |
| `SiteAdScript.tsx` | Site-wide tag + Funding Choices loader; sets `html.ads-blocked` / `html.ads-manual-only`; ad-blocker notice (`:371-473`). |
| `SiteContentAd.tsx` | `key={path}` remount in `(site)` layout so placement is re-checked per page. |
| `NoAds.tsx` | Page-level opt-out used by `error.tsx`/`not-found.tsx`. |
| `RewardedOffer.tsx` | Opt-in rewarded GPT flow, server nonce, `pathAllowsRewarded` gate. |
| `src/app/ads.txt/route.ts` | `google.com, pub-..., DIRECT, f08c47fec0942fa0` only; a second network needs extra lines here. |

Build args present: `Dockerfile.web:22-34`, `cloudbuild.web.yaml:15-45` (default `_ADS: "off"`; production value not visible in repo). `docs/LAUNCH_READINESS.md:16` says AdSense ad code is site-wide; approval status unknown from the repo.

## 4. Exam-route protection and gaps

How ads are kept out (CONFIRMED):
- Hard path deny-list: `/cbt/`, `/practice/new/`, `/tests/limit/`, auth, onboarding, pricing, billing, pay, account, admin, legal (`policy.ts:110-128`). Enforced in three places: `AdSlot` (via `placementAllowed`, `policy.ts:207-211`), `useInfeedPositions` (`AdSlot.tsx:346`), `SiteAdScript` (`:387`). `RewardedOffer` uses `pathAllowsRewarded` (`:46`).
- `/practice/session/` is manual-only: one unit under the tools, untimed sessions only (`PracticePlayer.tsx:392`; `remaining === null`). Auto placements hidden via `html.ads-manual-only` (`SiteAdScript.tsx:412`, `globals.css:300-302`). The ad-blocker notice is suppressed there (`SiteAdScript.tsx:392`).
- On entering a blocked path `SiteAdScript` re-runs: `ads-blocked` class set, `adsbygoogle.pauseAdRequests = 1` (`:411-416`); `aside[data-ad-placement]` hidden (`globals.css:304`); `AdSlot` unmounts (path-gated effect + `SiteContentAd` key).
- Unit tests cover the deny-list (`policy.test.ts:19-45`).

Gaps and risks:
- G1 (above). Client navigation `/dashboard/` -> `PaperActions` `router.push(routes.cbt(id))` (`src/components/pyq/PaperActions.tsx:59`) or `ResultsView.tsx:169` keeps the page JS alive. Covered: Auto anchor, side rail, in-page (CSS). Not covered: vignette/interstitial format, Funding Choices dialogs, any future provider's overlay, third-party iframes already in the DOM (removed with the DOM, ok), timers/listeners the tag keeps (no way to unload a loaded script). Mitigation in the proposal (section 8): hard navigation (`window.location`) into exam routes, or a dedicated root layout for `(exam)`.
- G1b `pauseAdRequests` only stops adsbygoogle pushes; it does not stop GPT/rewarded or other tags. Fine today because rewarded is user-initiated and path-gated.
- G2, G3, G4, G5 (above).
- G7 `/practice/session/` for timed sessions carries no manual slot but still receives `loadAdSense()` (script loads site-wide on any allowed path; the session path is allowed). So a third-party script runs inside the practice player (CLAUDE.md prohibits ads, not scripts, but a network's overlay formats would be a risk). Whether this matters depends on Auto ads/vignette setting (G5).
- G8 Onboarding is blocked (good), but the diagnostic start flow `/plan/` is not (G3). Dashboard (`dashboard-bottom`) is allowed; the PremiumUpgradePrompt has its own separate BLOCKED list (`src/components/billing/PremiumUpgradePrompt.tsx:20`), a second, divergent route list (drift risk; includes `/tests/` blanket).
- G9 `CatCameo` has a separate allow-list (`src/components/mascot/cameo-lines.ts:71-83`): a third route policy; there is no single "route class" taxonomy (exam / focus / content / commerce / legal / auth) reused by ads, cameo, upgrade prompts and splash (`src/app/layout.tsx:85` hard-codes `/cbt`).
- Entitlements fetch happens client-side after hydration, so ad eligibility is not available to SSR/ISR output; acceptable (no ad markup in static HTML, no CLS from late-injected slots because slots collapse to zero height until requested).

## 5. Placement map

Current (CONFIRMED; `policy.ts:99-107`):
| Placement | Routes | Format | Sizing |
|---|---|---|---|
| dashboard-bottom | `/dashboard/` | display (responsive) | min-h 100/120 px (`AdSlot.tsx:208-212`) |
| library-infeed | `/practice/` | in-feed | min-h 110 px, after row 12/15, max 2 |
| tests-list | `/tests/` exact | display | declared; no consumer found in components (grep shows no `tests-list` use) |
| results-bottom | `/results/*` | display | see G2 |
| notebook-bottom | `/mistakes/`, `/bookmarks/`, `/review/`, `/progress/` | display | |
| content-bottom | `/jee/`, `/neet/`, `/resources/`, `/study-plans/` | multiplex | min-h 280 px |
| question-bottom | `/practice/session/` | display | untimed sessions |

Note: `/jee/` prefix includes public question pages (`/jee/questions/[slug]/`) and PYQ year/paper pages: they receive the multiplex unit at the foot of `(site)/layout`. Homepage `/` has no placement (policy test: `/` allows ads by path but no placement matches).

Candidate placements (judgement):
- Public question pages with worked solution (indexable, post-solution, below "next question" links): 1 responsive display or in-article-style slot, below the solution, never between statement/options/solution. Good value; highest SEO inventory (`SEO: index only question pages with a worked solution`, git log 44fad3d).
- Guides/articles `/resources/[slug]`: one in-article after ~40% scroll plus the existing end-of-page unit; max 2 on desktop per policy.
- Subject/chapter hubs and PYQ year/paper listing pages: keep end-of-page multiplex; add one in-feed between PYQ list groups (mirrors `ProblemLibrary` pattern).
- Homepage: avoid above the fold; at most one below the fold (brand/trust, LCP). Optional.
- Notebook/progress/dashboard: low engagement value; keep one bottom unit only.
- Sizes (responsive, avoid fixed): 300x250, 336x280, 728x90 (desktop leaderboard only below content), 320x100 mobile. No 320x50 sticky anchor. No interstitial.

Prohibited zones (should be a single deny-list used by every provider): `/cbt/`, `/practice/session/` (timed) and any question-interaction region, `/practice/new/`, `/tests/limit/` (display; rewarded opt-in only), `/login/`, `/signup/`, `/onboarding/`, `/pricing/`, `/billing/*`, `/pay/*`, `/account/`, `/admin/`, legal pages, error/404, plus recommended additions: `/plan/` (diagnostic and study-plan), `/results/?from=cbt` (decision), `/leaderboard/` (decision).

## 6. Performance, CLS, CSP, ad blockers, inventory, IVT

- Loading: no `next/script`. Scripts are injected from client effects only when (a) ads are on, (b) viewer eligible, (c) path allowed (`SiteAdScript.tsx:387,420`), i.e. after hydration and the entitlements fetch: effectively post-interactive, not render-blocking. `loadAdSense()` runs on every allowed page even when no slot exists on that page (site-wide, for Auto ads). With Auto ads off this is an unnecessary third-party load on pages without slots (INFERRED value). Slot requests are lazy (IntersectionObserver, 300 px; `AdSlot.tsx:259`). Funding Choices tag is loaded on all allowed paths alongside AdSense (`SiteAdScript.tsx:420`).
- CLS: slots render `null` until eligible; `phase pending` renders a zero-height `<ins>`; min-height is reserved only after the request is made (`AdSlot.tsx:321`), which can still shift content when the request is made near the viewport; footer-ward placement and 300 px margin limit this. Unfilled slots collapse (reflow). Best practice would be reserving height before the request or only requesting far below the fold; this is a deliberate trade-off to avoid empty boxes (comment `AdSlot.tsx:189-193`). Ad-blocker note is a 44 px in-flow strip at body top (`SiteAdScript.tsx:394-395,452`): this pushes the entire page down (CLS on every page load for blocker users). INFERRED measured impact: not measured.
- LCP/INP: no ad-related code on the critical path; INP risk from third-party main-thread work after load (not measured).
- CSP (`next.config.ts:24-63`): production only. Enforced header = `frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'`. Report-Only header carries the real script/connect/frame policy with Google origins (`*.googlesyndication.com`, `*.doubleclick.net`, `*.google.com`, `*.adtrafficquality.google`, `*.googletagservices.com`; `:37`). `script-src` has no `'unsafe-inline'` and no nonce, so Next inline scripts and the theme script would violate it (hence Report-Only, rationale `:14-21`). Because `script-src` is not enforced, a second network's domains do not currently break anything; but the Report-Only list will need that network's origins, and `img-src` is already `https:` wide. `Funding Choices` origin `fundingchoicesmessages.google.com` is covered by `*.google.com` only for script/frame, which is inferred to match; `securepubads.g.doubleclick.net` is covered. When script-src is promoted to enforcing, many networks (inline bootstrap, `eval`-like tag managers, multiple wildcard hosts) will conflict with a strict nonce policy; this is the main reason CSP-per-route matters.
- Ad blockers: Funding Choices recovery snippet is present (`loaders.ts:319-342`) plus our own dismissible note, once per tab (`SiteAdScript.tsx:381,426`); no proxying/circumvention (stated policy, `SiteAdScript.tsx:368-369`).
- Inventory reporting: no first-party ad-inventory or viewability telemetry. `analytics.ts` has no ad events (`src/lib/analytics.ts:9-20`); unfilled/blocked/hidden phases are not reported. Only per-tab sessionStorage counters (`AdsProvider.tsx:139-146`). Fill rate, blocker rate and ad RPM would need events (extend allow-list in `analytics.ts` and the API `analytics_daily`).
- Invalid-traffic safeguards: no self-click logic needed beyond `test` mode (`data-adtest="on"`, `AdSlot.tsx:328`); label "Advertisement" + spacing/rule to avoid accidental taps (`AdSlot.tsx:304-310`); per-page/session caps; no ads near exam controls. `RewardedOffer`: opt-in, nonce, caps, no fake skip, close allowed any time, outcome mapped honestly (`RewardedOffer.tsx:6-8,89-106`), no incentive to click display ads. Residual: reward claim relies on client-reported GPT event (documented). The only thing "incentivised" is a viewed rewarded video, not a click: compatible with Google policy.

## 7. Consent and privacy (CONFIRMED)

- No cookie banner / CMP in the app (grep for consent/cookie finds only privacy page, `analytics.ts`, `session.ts`, `PayLink`, `AdminSections`). Google Funding Choices can supply Google's own message, configured in AdSense console (handover says "set up the GDPR/consent message", `MONETIZATION_HANDOVER.md:96`; actual state not verifiable from repo).
- Non-personalised ads default: `requestNonPersonalizedAds = 1` for AdSense (`loaders.ts:300`) and `setPrivacySettings({nonPersonalizedAds:true})` for GPT (`loaders.ts:430`), unless `NEXT_PUBLIC_ADS_NPA=off` (`config.ts:43`). Rationale: audience includes minors; handover recommends legal review before changing (`:150`).
- DNT/GPC: honoured by first-party analytics only (`analytics.ts:25-31`). NOT consulted by the ad layer: ads still load for DNT/GPC users. `rewarded` and AdSense do not read it.
- No `child-directed treatment` (`tag_for_child_directed_treatment`) / under-age-of-consent flags are set (INFERRED from absence in `loaders.ts`); for a student audience this is a compliance question, especially for DPDP (India) and COPPA/GDPR-K style rules if any non-India traffic. Not legal advice.
- Privacy text is accurate on analytics, NPA, Google as vendor (`privacy/page.tsx:81-115`) but wrong on "practice session" (G4).
- Under-18 handling: the app does not collect age; policy says "we do not target ads at them" (`privacy/page.tsx:161`).

## 8. Proposed network-agnostic ad management layer

Principle: extend `src/lib/ads`, do not replace it. Keep `policy.ts` (already provider-neutral) as the single source for WHERE; make the rest pluggable.

1. Route taxonomy (new, in `policy.ts`): `RouteClass = "exam" | "focus" | "commerce" | "auth" | "legal" | "content" | "app" | "error"` computed from a single `classifyPath(path)`. `exam` and `focus-timed` are "NEVER_SCRIPT" classes; `commerce/auth/legal/error` are "no ads". Reuse it in `CatCameo`, `PremiumUpgradePrompt` and the splash script so lists cannot drift. Replace `BLOCKED_PREFIXES` with a table keyed by class; keep the current exports for tests.
2. Provider interface (new `src/lib/ads/providers/types.ts`):
   ```ts
   interface AdProvider {
     id: string;                       // "adsense" | "gam" | "network-x"
     formats: AdFormat[];
     ready(cfg): boolean;              // config/ids present
     load(ctx: {consent: ConsentState}): Promise<boolean>; // inject script once
     render(slot: SlotSpec, el: HTMLElement): SlotHandle;   // markup + request
     refresh?(h: SlotHandle): void;    // disabled by default (refresh policy)
     destroy(h?: SlotHandle): void;    // remove slot; with no arg: full teardown
     onRouteChange(path, cls): void;   // pause or destroy
     status(h): "pending"|"filled"|"unfilled"|"blocked";
     setConsent(c: ConsentState): void;
   }
   ```
   `AdsenseProvider` = today's `loaders.ts` + `AdSlot` markup moved behind it; `GptRewardedProvider` = `showRewarded`. `AdSlot` becomes provider-agnostic: it asks `registry.pick(format, placement)` and renders `<div ref>` that the provider fills; the `<ins class="adsbygoogle">` JSX moves into the AdSense provider.
3. Per-placement policy stays in `PLACEMENTS`, but adds `sizes` (CLS-safe reserved box per breakpoint), `providers: string[]` in priority order (for waterfall/fallback), and `minViewportDepth`. The AdSlot container reserves height from `sizes` before the request (replace `MIN_HEIGHT`, `AdSlot.tsx:208-212`) for placements that sit mid-page; keep collapse-on-unfilled only for end-of-page slots.
4. Server-driven config and kill switch. Extend `Entitlements.ads` (`packages/contracts/src/dto/monetization.ts:48-53`) with optional, additive fields: `kill_switch` (derived from API env), `providers: Record<string,{enabled:boolean}>`, `placements_disabled: PlacementId[]`, `policy_overrides` (replaces build-time `NEXT_PUBLIC_ADS_POLICY`, `config.ts:44`). They are produced in `buildEntitlements` (`apps/api/src/entitlements/policy.ts:68-71`) from API env (`config.ts:44-47`) or a small DB table, so a provider is turned off without redeploying the web; Cloud Run env change on the API takes effect after revision rollout, a DB-backed row is instant. Entitlements are `PRIVATE` cache and already fetched once per app load and on auth change, so the flag is picked up at the next load. Add a periodic refetch or revalidate on visibility change for faster kill; INFERRED feasibility; no config endpoint exists today besides `/entitlements` (grep). Optionally a public `GET /ads/config` (cacheable, 60 s) for signed-out viewers; today the anonymous call also hits `/entitlements` (`monetization.ts:70-77`), which already returns the free tier.
   - Remote flags must only be able to REMOVE ads or reduce frequency, never widen route policy: route deny-list stays in code (compile-time).
5. Hard guarantee that third-party code never runs on exam routes: three layers.
   a. Navigation: exam entry uses full page loads (`window.location.assign`, or `<a href>` with `prefetch={false}`) from `PaperActions.tsx:59`, `ResultsView.tsx:169`, `PracticePlayer.tsx:86`, so the JS heap with any loaded ad script is discarded. Cost: one extra document load per exam start (acceptable). Return to non-exam pages is a normal client route.
   b. Structure: `(exam)` (and `(focus)` timed) become their own root layout (Next multiple root layouts) with NO `AdsProvider`/`SiteAdScript`, so even a direct load cannot mount the ad layer. `AdsProvider` is also used for entitlements (`useEntitlements`), so split into `EntitlementsProvider` (shared, no scripts) and `AdsProvider` (scripts), or keep entitlements client in exam via a lightweight provider.
   c. CSP per route (needs a `proxy.ts`/middleware or `headers()` `source` rules; `headers()` already supports path sources): for `/cbt/:path*` send an ENFORCED `script-src 'self'; frame-src 'none'` (no ad origins) while other routes keep the Report-Only wide policy. Static `headers()` cannot add nonces, but a path-scoped static policy without third parties is feasible if the exam shell's inline scripts are hash-allowed or removed. Also `Clear-Site-Data: "cache"` is not needed. As defense in depth, a defensive `destroy()` on `onRouteChange` for any provider that cannot be reloaded.
6. Consent signals: a `ConsentState` (`npa`, `child_directed`, `tcf_string?`, `gpc`) computed once, defaulting to most restrictive; passed to `provider.load/setConsent`. Respect GPC/DNT for ad personalisation (already NPA by default); add `tagForChildDirectedTreatment`/`tagForUnderAgeOfConsent` decision for AdSense/GPT (compliance review needed). If a second provider needs a TCF CMP, add the CMP as a separate consent module; Google Funding Choices can be that CMP (configure in AdSense Privacy & messaging).
7. Telemetry: add allow-listed events (`ad_requested`, `ad_filled`, `ad_unfilled`, `ad_blocked`, with dim = placement) to `src/lib/analytics.ts:9-20` and the API aggregation, to compare providers on fill/blocker rate without PII.
8. What adding a second provider would need (do not implement): a new `providers/<name>.ts` implementing the interface; ids/config in `config.ts` and the Docker/cloudbuild build args (`Dockerfile.web:22-34`, `cloudbuild.web.yaml:15-45`); origins added to the CSP report-only lists (`next.config.ts:37,44,50`) and `connect-src` if used; `/ads.txt` lines (`src/app/ads.txt/route.ts:10`); privacy page vendor disclosure (`privacy/page.tsx:93-116,131-132`); extend `adsenseReady`-style readiness; ad-blocker handling is provider specific; tests alongside `policy.test.ts`; contract additions (`providers` flag) in `packages/contracts` + OpenAPI regeneration + mocks (`DEMO_ENTITLEMENTS`).

## 9. Risks

| Risk | Severity | Note |
|---|---|---|
| Ad scripts persist across SPA nav into `/cbt/` (G1) | High (exam trust / AdSense IVT) | Fix with hard nav + separate root layout |
| Vignette/Auto-ad state unknown, outside repo (G5) | High | Confirm in AdSense console; add vignette selector to CSS if kept |
| Ad after exam in `/results/?from=cbt` (G2) | Medium | Product call |
| `/plan/`, `/leaderboard/` not blocked (G3) | Medium | Add to deny-list |
| Privacy page contradicts practice-session unit (G4) | Medium | Fix text or remove unit |
| No CMP / child-directed flags; DNT/GPC ignored for ads (7) | Medium | DPDP/under-18 audience; legal review |
| CSP script-src not enforced; broad Google wildcards (6) | Medium | Third-party scripts have full page access |
| Site-wide tag on pages without slots (6) | Low | Load only where a slot exists (if Auto ads off) |
| Rewarded claims client-reported | Low | Capped (1/day) |
| Route lists duplicated (ads, cameo, upgrade prompt, splash) | Low | Single taxonomy |
| Ad-blocker strip causes CLS for blocker users | Low | Reserve or overlay differently |
| Single provider lock-in in code (ids, markup, ads.txt, CSS) | Medium for this study | Section 8 |

## 10. Recommendations (priority order)

1. Confirm AdSense Auto ads/vignette/anchor settings in the console; align docs and CSS (G5). If any Auto format is on, add `[data-vignette-status]` to the hide rule and do (2).
2. Make exam entry a full page load and move `(exam)` to a root layout without ad providers (G1, section 8.5).
3. Add `/plan/`, `/leaderboard/`, and (decision) results-from-CBT to the blocked list; add a test (G2, G3).
4. Correct the privacy page sentence or remove the session unit (G4).
5. Introduce `classifyPath` and one shared route taxonomy.
6. Build the provider interface + server-side flags in `Entitlements.ads`, then evaluate partners behind it (one at a time, test mode, no CBT exposure).
7. Add ad telemetry (fill, unfilled, blocked) so partners can be compared on data.
8. Decide consent posture (CMP, child-directed flags, GPC handling) before enabling any partner that sets cookies beyond Google's current NPA mode.
9. Before promoting CSP `script-src` to enforce, collect Report-Only reports and add a per-route policy for `/cbt/`.
