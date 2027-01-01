# Launch readiness

Snapshot **2026-11-28**, branch `main`, with the rows below marked 2026-12-07 brought up to date (NEET content, NEET
full papers, current revisions and migrations). This is the one status page; each item sits in exactly one bucket.
Details live elsewhere: deploy and operations `docs/DEPLOYMENT_GCP.md`, per-service setup `docs/PRODUCTION_SETUP.md`,
billing / ads / classification `docs/MONETIZATION_HANDOVER.md`, SEO `docs/SEO_LAUNCH_CHECKLIST.md`, content policy
`docs/CONTENT_SOURCES.md`.

## Live 2027-01-02: cheaper question pages and scraper rules (PR #139)

API `projectx-api-00091-mog` (rollback `projectx-api-00060-shj`), web `projectx-web-00135-kin` (rollback `projectx-web-00088-lfd`;
run `infra/gcp/firebase-hosting.sh deploy` after a web rollback).

- A public question page reads only its own question: paper, source and related lists are shared from the API's memory
  (about 12 KB of database reads per page before, 6 to 7 KB expected). Signed-out pattern pages use the response cache.
- AhrefsBot is refused. `BLOCKED_NETWORKS` can refuse a scraper's network (`src/lib/scraper-guard.ts`); none is set.
- Do not send traffic to `projectx-web-00137-pup`: its scraper rule refuses ordinary desktop Chrome (live for two minutes,
  only our own test requests were refused).
- **Temporary:** the web runs with `SCRAPER_TRACE=on`, which logs shortened network addresses of desktop Chrome on question
  pages, to recognise the scraper that stopped on 1 Jan if it returns. Remove the variable afterwards:
  `gcloud run services update projectx-web --remove-env-vars SCRAPER_TRACE`.

## Live 2026-12-31: practice sessions no longer re-read from Postgres (PR #136)

API `projectx-api-00087-moc` (rollback `projectx-api-00085-yag`), web `projectx-web-00127-jiy` (rollback `projectx-web-00125-bek`;
run `infra/gcp/firebase-hosting.sh deploy` after a web rollback). The web image also carries the figure zoom fix (PR #134).

- Question content read by id stays in the API's memory (24 MB cap) while the content version is unchanged:
  `apps/api/src/repositories/sql/content-cache.ts`. Student data never goes through it.
- The web loads an account once per page (`refreshAll` in `src/lib/session/store.ts`); it used to load twice.
- Paper question lists read summary columns; the paper list and question sitemap live 24 h in the API's memory.
- Why: 65 of 219 MB read on 2026-12-29 was `GET /practice/sessions/{id}`. The Free plan allows 5 GB per cycle (13th to 13th).
- Any write to a content table empties these caches, so load content in one batch rather than many small ones.

## Live 2026-12-31: web server memory 1 GiB

Web `projectx-web-00125-bek`: the same image and settings as `projectx-web-00123-lej` (the rollback), with memory raised from
512 MiB. The old limit was exceeded 5 to 9 times a day from 28 Dec. `infra/gcp/deploy-web-staging.sh` now sets 1Gi too.

## Latest release: Accelerated Learning and Plus colours (live 2026-12-27, `main` 7405d53)

| Piece | Live | Roll back to |
|---|---|---|
| Web | `projectx-web-00121-dib` (`web-w1-20261227-accelerated`, same build settings as before) | `projectx-web-00119-ril` |
| API | `projectx-api-00085-yag` (`api:w1-20261227-accelerated`, environment unchanged) | `projectx-api-00083-ruj` |
| Database | migration 0040 and the content load: 3 predicted papers (225 questions), 460 question types over 7,115 past questions | leave the migration; see below |

**Later the same day (`main` 8f46a52):** web `projectx-web-00123-lej` (`web-w1-20261227-fire`; roll back to 00121-dib): the fire updates banner for every
student, and predicted papers 04 to 06 loaded (six papers, 450 questions). API unchanged.

Also live with it: mobile polish (PR #130), the mistake notebook as a Plus feature, the updates card on Home, rewritten legal pages.

Roll back the web first, then release Firebase Hosting again to clear the CDN. The older API does not know `paper_only` and would list
the predicted papers among past papers, so **before rolling back the API, unpublish all predicted-paper questions** (`questions.paper_only`).

Still to do by an owner: check that hello@tabbyprep.in receives mail, and run the stored-webhook clean-up in `docs/DATA_REQUESTS.md` §6.

## Live 2026-12-27: resolve question reports from `/admin/` (PR #131, #132)

API `projectx-api-00083-ruj` (roll back to 00081-gik, or 00079-yaw for before both), web `projectx-web-00119-ril` (roll
back to 00117-yen / 00115-gax). Built from 98a78fe plus these two changes only, without the then-unreleased work on `main`. No migration.

Admin > Content & support lists open reports first, each with the sender's email, **Reply by email** and **Mark
resolved**; Overview has a **Question reports** button. `GET /admin/reports` is the only admin response with a student's
email; `/admin/metrics` stays free of personal data.

## Product overhaul (live 2026-12-26, PR #126, `main` 8480433)

| Piece | Live | Roll back to |
|---|---|---|
| API | `projectx-api-00077-gub` (`api:w1-20261226-overhaul`, environment unchanged) | `projectx-api-00075-yow` |
| Web | `projectx-web-00113-beq` (`web-w1-20261226-overhaul`, build settings copied from `web-ownerb-20261218-oaiprefetch2`) | `projectx-web-00111-dam` |
| Database | migration 0038 (XP, leaderboard, `profiles.last_seen_release`) | leave it in place: the older API works with it |

**Custom leaderboard nicknames (live 2026-12-26, PR #128, migration 0039)** went out on top of this. Now serving: API
`projectx-api-00079-yaw` (roll back to 00077-gub), web `projectx-web-00115-gax` (roll back to 00113-beq). Any text up to 30
characters is allowed, without word filtering or uniqueness (owner decision).

Roll back the web before the API (`gcloud run services update-traffic`), then release Firebase Hosting again to clear the CDN.
New tables that students' activity writes to must be added to `ACTIVITY_TABLES` (`apps/api/src/lib/response-cache.ts`), or every
answer empties the 24 h caches; `apps/api/test/xp.sql.test.ts` checks this.

**Password reset is built but off.** Set up custom SMTP and paste the email template (`docs/PRODUCTION_SETUP.md` §1.3), then build the web with `_AUTH_PASSWORD_RESET=on`. Until then
the login page sends students to Contact.

## What is live

| Piece | Where | State |
|---|---|---|
| Website | https://tabbyprep.in (Firebase Hosting → Cloud Run `projectx-web`; **2026-12-14:** revision `projectx-web-00108-fil`, image `web-ownerb-20261214-seogeo` from `main` d85170f (SEO/GEO PR #122 on top of the tour and prompts PR #121 and the meta-webindexer block PR #123; build settings copied from the live build), rollback `projectx-web-00106-gas` (`web-ownerb-20261214-webindexer`). Firebase's CDN keeps public pages up to an hour (`s-maxage=3600`), so a changed page can show its old copy for that long. **2026-12-12:** revision `projectx-web-00102-niy`, image `web-ownerb-20261212-referrals2` from `main` aa55570 (referrals, PR #118 and #119; build settings copied from the live 2026-12-10 build), rollback `projectx-web-00099-fon` (`web-ownerb-20261210-crawlers`, AI-crawler block). **2026-12-07:** revision `projectx-web-00065-x8m`, image `web-w1-20261207-cuet3` (Owner A, CUET), which includes the NEET study-plan fix (PR #108); previous NEET/Section B build `projectx-web-00092-foq`) | Live from `main`. 2026-12-06/07: "Entrance exams" menu (JEE, NEET) for visitors, NEET hub and subject pages, NEET PYQ hub with 5 full papers, NEET students' study plans load (PR #108). 2026-11-28: admin overview at `/admin/` (PR #69), transcribed questions render as text with a "View original" toggle (PR #70); 1,527 Mathematics and 974 Chemistry PYQs are transcribed, and 10 questions whose option image was broken in the source paper were fixed from the PDF (`docs/OCR_TRANSCRIPTION.md`). 2026-11-28 UX overhaul (PR #64): `/tests/` merged into `/jee/pyq/` with year and paper pages, chapter Practise sheet replaces `/practice/new/`, phone bottom tab bar. Also live: 10 guides under `/resources/`, public question pages, study plans, question links open the exact question, Free/Plus pricing, security headers, past-year questions with official keys, NTA/JAB credits and takedown terms |
| API | Cloud Run `projectx-api`; **2026-12-14:** revision `projectx-api-00073-lum` (image `api:ownerb-20261214-seogeo` from `main` d85170f: PR #122's channel events on top of PR #123's signed-out response cache; environment identical to `00071-vok`, `REFERRALS_ENABLED=true`), rollback `projectx-api-00071-vok` (`api:ownerb-20261214-apicache`). **2026-12-12:** revision `projectx-api-00069-gif` (image `api:ownerb-20261212-referrals` from `main` c8c239b, `REFERRALS_ENABLED=true`), rollback `projectx-api-00067-wiv` (same image, referrals off) or `projectx-api-00065-lip` (2026-12-10 egress build, before referrals). **2026-12-07:** revision `projectx-api-00060-fod` (image `api:ownerb-20261207-code70`, built from `main` d8cf09e: CUET UG past papers, NEET Section B scoring, NEET 2026 re-exam code 70 held as a partial paper; traffic moved from Owner A's `projectx-api-00045-p4x` with the owner's approval, which is the rollback). Earlier: revision `projectx-api-00035-lak` (image `api:staging-25`, 2026-11-28: `GET /admin/metrics`, `GET /admin/limits`, 5-minute taxonomy cache to cut Supabase egress, DB read meter; rollback `projectx-api-00033-nud`) | Everything on `main` incl. `public_page`, premium filter, 1 MiB body cap, worker publish paths. Jobs `pyq-official`, `rate-difficulty` (live mode; nightly schedule needs one IAM grant, see Needs you) and `publish-official` (dry run). Rewarded credits off |
| Database | Supabase (Mumbai, Free plan) | Migrations 0001–0037 applied (0037 on 2026-12-12: referrals, recorded in `supabase_migrations.schema_migrations`; 0033 on 2026-12-06: `exam_papers.counted_blocks`, NEET Section B scoring; 0034–0036: CUET UG, Owner A). 150 MB, about 18 of 60 connections in use |
| Payments | Razorpay, **Live mode** since 2026-11-19 | Account activated, tabbyprep.in approved, live keys in Secret Manager, `BILLING_ALLOW_LIVE=true`, live webhook (4 events) |
| Ads | AdSense publisher `ca-pub-2970121715798701` | AdSense ad code site-wide. Approval status: check the AdSense console |
| Sign-in | Supabase Auth | Email and Google. Password policy (Supabase, 2026-11-28): minimum 8, letters and digits, matching the sign-up form. **Email sign-ups are still auto-confirmed** until custom SMTP is set up (see Needs you) |
| Admin | `/admin/` (overview) and `/admin/questions/` | Overview of students, practice, content, revenue, support reports, pipeline and live API health from `GET /admin/metrics` (aggregates only, no student identities). The owner's account has the ADMIN role (granted 2026-11-28) |
| Monitoring | Cloud Monitoring | Uptime checks every 5 min on `tabbyprep.in/` and the API `/api/v1/health` (must report `db: ok`), from 3 regions. Alert policies "Website down" and "API or database down" email the owner after 10 min of failures. Budget alert ₹450/month |
| CI | GitHub Actions `ci.yml` | Typecheck, lint and all tests (incl. the SymPy bridge) on every PR to `main` and every push to `main` |
| Legal | `/terms/`, `/privacy/`, `/refund-policy/`, `/contact/` | Live. Terms add NTA/JAB credit, official-key accuracy and a copyright takedown procedure (2026-11-20); footer credit; PYQ pages credit their paper. Business facts in `src/lib/legal.ts` |
| Content | Live DB | About **4,800 official-key JEE Main PYQs** are published (answers from NTA's official keys). Difficulty is an AI estimate and is labelled "Estimated". **56 full JEE Main papers** (2020–2026) are listed at `/jee/pyq/`. **2026-12-07:** NEET (UG) **1,236** PYQs (all with NTA's final key, about 1,210 with AI worked solutions shown only where the AI's blind answer matched the key) and **5 full NEET papers** at `/neet/pyq/` (2020, 2021, 2023, 2024, 2025); CUET UG past papers (Owner A, `docs/CUET_UG.md`) |

**Image repair, 2026-11-20.** 692 published past-year questions showed a wrong image (953: a later re-processing run had overwritten the derived crop before publish) or a blank option (232: an identical image was already public, so the asset stayed private and the API dropped it). All 1,185 were re-cut from the source papers (every re-cut matched its recorded sha256 exactly) and moved to fresh public names (`assets/xx/<sha>-<asset id prefix>.png`, so the one-year cache on the old names does not matter). Re-audit: 5,687 of 5,687 published images match their fingerprint. Publish now refuses a changed crop and gives shared images their own key.

**Full papers, 2026-11-20 (PR #38).** `/tests/` lists **43 complete JEE Main papers** (2021: 21, 2024: 13, 2026: 9; 74-90 questions each) from `GET /public/papers` and runs them in the CBT as `PYQ_PAPER` server sessions (Free: monthly allowance enforced by the API; Plus: unlimited). Migration 0028 (applied 2026-11-20) adds a hidden `Not yet tagged` chapter per JEE Main subject; `pyq-official` with `PYQ_PAPER_ONLY=true` published the 2,185 keyed questions without a confident chapter there (paper-only: never on chapter pages, lists, counts, search or ordinary practice). 965 of them first failed the new fingerprint check (overwritten crops); their 4,301 crops were re-cut from the source papers (all matched) and they published. Live: API `projectx-api-00023-c4q` (`api:staging-16`), web `projectx-web-00018-7xh` (`web-staging-16`: `_FEATURE_PAPERS=on`, `_ADS=live` as set then). Published total 4,141 (1,956 listed + 2,185 paper-only).
**Marking (PR #43, migration 0029 applied 2026-11-20):** 2021 and 2024 papers count only the best 5 answered numericals per subject (`exam_papers.numerical_counted_per_subject`; a trigger recomputes the paper session score; web results apply the same rule); 2021 numericals have no negative mark (`exam_papers.numerical_negative_marks = 0`, 629 questions corrected, applied to re-imports by trigger). Live: API `projectx-api-00024-cj5` (`api:staging-17`), web `projectx-web-00024-6fg` (`web-ownerb-20261120-marking`). Open: Moving paper-only questions to real chapters: admin questions page, chapter filter "Not yet tagged".

**Answer keys, chapters, Plus (2026-11-20 late, PRs #45-#48).**
- `pxw keys sync` links every key in `workers/manifests/answer-keys.manifest.json` (official PDFs, or Internet Archive copies when the exam body removed them; owner decision). Linked: JEE Main April 2019, September 2020, April 2025 Session 2 (1,513 questions, every ingested question matched). Missing: January 2019 and January 2020 final keys (never archived). Run: `gcloud run jobs execute pxw-ingest --region asia-south1 --args=keys,sync` (worker image `workers-keys-3`).
- **57 complete JEE Main papers** (2019: 1, 2020: 5, 2021: 21, 2024: 13, 2025: 8, 2026: 9). 30 questions stay unpublished: their crops could not be re-cut to the recorded fingerprint.
- Chapter classification job `classify-chapters` (Claude, Message Batches, cross-checked by the keyword rules) is built and in the API image; it needs the secret `anthropic-api-key` and a Cloud Run job definition before its first run (pilot of 50, then all).
- Plus: paper analysis (`GET /practice/sessions/{id}/analysis`, Free gets 403 PREMIUM_REQUIRED) on paper results; pricing table lists it.
- Public pages (home, /jee/, /jee/pyq/) link to the real papers.
- Live: API `projectx-api-00025-p4z` (`api:staging-18`), web `projectx-web-00025-5tr` (`web-ownerb-20261120-analysis`).

## Done (built and tested on `main`)

| Area | What | Evidence |
|---|---|---|
| Billing | Server-side plans and prices, Razorpay one-time Orders, signed webhook as the grant path plus checkout-signature verify, idempotent single-transaction grants, passes stack, partial and full refunds, ₹29 launch pass, promo codes (in-flight reservation), parent payment links, admin orders / refunds / grants | `apps/api/test/billing.sql.test.ts`, `monetization.sql.test.ts`; real Test-mode purchase verified 2026-11-19 |
| Entitlements and rewards | `GET /entitlements` (tier, ads, quotas), rewarded-ad offers with server nonces, daily / monthly caps and minimum watch time (migration 0026) | `monetization.sql.test.ts` |
| Ads | Manual AdSense units only (display, in-feed, multiplex) with a route policy (never in questions, tests, CBT, sign-in, checkout, account) and frequency caps; `ads.txt`; non-personalised by default; rewarded ads via Google Ad Manager behind `REWARDED_ADS_ENABLED` | `src/lib/ads/policy.test.ts` |
| Difficulty classification | Admin UI `/admin/questions/` (filters, bulk set, preview), provenance columns and trigger (`difficulty_source` ADMIN / AI / IMPORT) | `monetization.sql.test.ts` |
| Study plans | Diagnostic, report, day-by-day plan; free basic plan (≤ 7 days, ≤ 60 min/day, free problems), Plus up to 14 days and 120 min/day | `packages/plans` tests, `plans.sql.test.ts` |
| Problem library | `/practice/` chapter groups, filters, solved state, today's problem | live API returns problems |
| Analytics | Cookieless daily counters; DNT / GPC honoured | `src/lib/analytics.ts`, migration 0019 |
| Legal | Final Terms, Privacy (AdSense / Google cookie disclosure, DPDP rights, under-18 rules), Refund and cancellation, Contact | `src/app/(site)/{terms,privacy,refund-policy,contact}` |
| Quality | Lint and typecheck clean; tests: web 92, api 121, db 255 (plus ai, contracts, plans, shared, edge) | run on main, 2026-11-20 |
| Previous-year publishing (no AI) | Keyword chapter classifier (100 % precision on 433 tagged questions), official answer-only publish job, migration 0027, admin bulk chapter tagging for the rest | `apps/api/test/pyq-official.sql.test.ts`, `docs/CONTENT_SOURCES.md` §7.1 |

## Blocked

| Item | Blocked by |
|---|---|
| JEE Advanced PYQs (302 keyed) | JEE Advanced has no subjects/chapters in the taxonomy yet |
| 3,347 PYQs without an official key | Link NTA final keys (`keys nta-final` via `pxw-ingest`): 2025 is on NTA's site, 2019–2020 via the Internet Archive |
| Worked solutions for PYQs | Written by people (admin solutions editor), or an AI step if one is approved later |
| Difficulty for PYQs | Built: `rate-difficulty` rates from first attempts once 20+ students tried (no AI; `apps/api/src/content/difficulty-stats.ts`). Until then "not rated yet" |
| Hard questions | Classification: the published bank has no Hard questions yet |
| Indexing | Enough published, solved questions per chapter |

## Needs you

1. Make one real ₹29 Launch Pass purchase on a fresh account, confirm Plus appears, then refund it from the Razorpay dashboard. This proves the live webhook secret matches.
2. Decide whether the Plus passes granted by the Test-mode purchases (valid to mid-December) stay or are revoked.
3. When AdSense approves the site: create the display, in-feed and multiplex units and send their ids (`MONETIZATION_HANDOVER.md` §5).
4. Rewarded ads: create a Google Ad Manager account and rewarded unit, or leave them off.
5. Done 2026-11-28: the owner's account has the ADMIN role. Next: tag the remaining PYQ chapters in `/admin/questions/` and re-run `pyq-official` (publish).
6. Spot-check a few published PYQ pages per chapter (wrong chapter → change it in the question editor; wrong question → unpublish).
7. Before switching on search indexing: decide whether PYQ pages should be indexed at all (licence risk accepted 2026-11-20, see `CONTENT_SOURCES.md` §3).
8. Done 2026-11-20: the scheduler can start `rate-difficulty` (`roles/run.invoker` for `projectx-api@…` on the job); `rate-difficulty-nightly` runs at 03:00 IST (verified with a forced run).
9. Question reports from students land in the `doubts` table as `[REPORT:reason] …`. Since 2026-11-28 the latest 10 and the open count show on `/admin/` (Support).
10. **Sign-in security** (security audit 2026-11-22, medium): password policy is set (2026-11-28). Still open: create a free Resend or Brevo account, verify `tabbyprep.in`, enter its SMTP details in Supabase → Authentication → Emails → SMTP Settings, then turn on Confirm email (`PRODUCTION_SETUP.md` §1.3). Leaked-password protection needs the Supabase Pro plan.
11. **Broken and watermarked question images** (found by the Chemistry transcription run, `docs/OCR_TRANSCRIPTION.md`): 3 published 2025 Chemistry questions show a broken-image icon as an option, and some 2020/2021 option images carry a third-party "Prepp" watermark (at least one also shows all four options in one crop). Re-cut from the official PDFs or unpublish; the watermark also raises a source question (`CONTENT_SOURCES.md`).
12. Chemistry transcription: applied 2026-11-28 (974 text-by-default, 377 scan kept). Phase B then covered the rest (1,607 of 1,614). Physics: done 2026-11-29 (1,605 of 1,606 live as text, diagrams kept as pictures). Mathematics: done 2026-11-28 (1,527 of 1,536 live as text; 9 figure questions keep the scan).

## Needs legal

- Register FIFO (planned private limited company) and then add the registered name, address, CIN / GSTIN, a named grievance officer and a courts city in `src/lib/legal.ts`.
- Minors (DPDP Rules, in force around May 2027): a guardian-consent step at sign-up. The privacy policy already states the rule; sign-up does not ask yet.
- GST: whether prices include GST, and invoices, once turnover requires registration.
- NTA / JEE Advanced papers: the owner chose (2026-11-20) to publish without written permission or a legal opinion, accepting the risk; credits and a takedown route are in the Terms. A legal opinion is still advisable before search indexing or paid use.

## Deploy and ops

1. Done 2026-11-20: migration 0026 applied, API (`staging-9`) and web (`web-staging-8`) deployed from `main`.
2. Add the ad build args from `MONETIZATION_HANDOVER.md` §5 to `Dockerfile.web` / `cloudbuild.web.yaml` before AdSense units can be switched on (the publisher id defaults in `src/lib/ads/config.ts`, so verification and `ads.txt` already work). `deploy-api-staging.sh` now keeps `BILLING_ALLOW_LIVE=true` while live keys are stored.
3. Open known issues: two source questions with byte-identical images share one `question_assets` row (needs a join table); problem excerpts lose LaTeX for some auto titles (contract item C1); per-chapter totals on `/problems/summary` (C4).
4. Done 2026-11-19: `www.tabbyprep.in` points at Firebase Hosting and redirects to the apex.

## Supabase egress (2026-11-28)

Free plan quota is 5 GB per cycle (13th to 13th). On 2026-11-28 the cycle stood at 3.41 GB with 15 days left, at up to
~600 MB/day on busy days. Cause: the API re-read the whole taxonomy and per-chapter counts on nearly every request
(about 75k times in two weeks). API `staging-25` caches both for 5 minutes and keeps DB connections open longer.
Watch `/admin/` → Service limits (API estimate) and the Supabase usage page (exact). If it still runs high, the next
levers are caching public API responses at the CDN and fewer full web rebuilds (each prerenders thousands of pages).
**Needs you:** grant `roles/monitoring.viewer` to `projectx-api@projectx-staging-a7k2.iam.gserviceaccount.com` so the
Google Cloud half of the limits panel can read Cloud Run and Storage usage.

**2026-12-10: over quota (7.0 GB of 5 GB), cause was crawlers.** The owner decided to stay on the Free plan.
- Who: in 34 hours, `meta-externalagent` (Meta AI training) made 6,261 and `Reflectionbot` 3,053 of about 12,900
  website requests; browsers about 2,900. 91 % of API calls came from the web server rendering pages for them (5,717
  distinct question pages in 24 h), so neither Next's in-memory cache (emptied when Cloud Run scales to zero) nor a CDN
  helps. The same crawl used 4.4 GB of Firebase Hosting transfer in ten days (Blaze includes 10 GB a month).
- Why a CDN in front of the API was not added: the API is called at its run.app URL, so its `s-maxage` headers are
  unused, but routing it through Firebase Hosting would add billed Hosting transfer and saves little against one-off
  crawls.
- Fix (branch `fix/crawler-egress`): AI-training and scraper crawlers are disallowed in robots.txt and answered 403 by
  the proxy before rendering (`src/lib/blocked-crawlers.ts`). Search engines, Google's ad crawlers, link previews,
  user-triggered fetchers and AI search indexers stay allowed. The API's chapter list and related-questions queries
  read summary columns only, and `/public/questions/{slug}/related` no longer loads the full question bundle.
- If egress climbs again: check the web logs' user agents first (`gcloud logging read` on `projectx-web`), then
  `extensions.pg_stat_statements` ordered by rows.

**2026-12-14: second wave, restriction deadline.** The dashboard says projects are restricted from 9 Jan 2027 if
the org stays over quota, so the 13 Dec–13 Jan cycle must stay under 5 GB (about 160 MB a day). The first cycle day
used 0.42 GB.
- Who: `meta-webindexer` (Meta's AI-search indexer) began on 12 Dec and made about 40,000 requests on 13 Dec, around
  1,700 an hour, against 2,000–2,600 from people. It renders pages and fetches every prefetch link with a fresh `_rsc`
  query, so the CDN never answers for it. API GETs went from 7,700 to 17,000 a day. It is now in the blocked list.
  OpenAI's search crawler (OAI-SearchBot) stays allowed by owner decision.
- Repeats: on 13 Dec, 258 distinct chapter URLs were fetched from the API 5,277 times (127 MB), about half of all API
  traffic. The API now keeps signed-out `/public/*` and `/taxonomy/*` responses in memory for their `s-maxage` (at most
  1 hour; `apps/api/src/lib/response-cache.ts`). It empties within about 10 s of any write to a content table,
  read from Postgres's own table statistics, so admin edits and publishing jobs show up as before. Responses carry
  `X-Api-Cache: HIT` or `MISS`.

**2026-12-18: still about 300 MB a day (1.6 GB by 18 Dec).** Budget to finish the cycle under 5 GB: about 130 MB a day.
- OAI-SearchBot rose to about 20,500 requests a day, 83 % of all traffic; about 19,100 were Next.js prefetch data
  requests (`?_rsc=`). Owner decision: limit its share. It now gets 403 for prefetch data only
  (`PAGE_ONLY_CRAWLERS` in `src/lib/blocked-crawlers.ts`); every page stays crawlable, and ChatGPT-User is unaffected.
- The API re-read the whole taxonomy (about 580 KB) every 5 minutes, about 165 MB a day with constant crawler
  traffic. The taxonomy and content responses (s-maxage of an hour or more) are now kept 24 hours while the content
  version is unchanged (`apps/api/src/lib/content-version.ts`), and reloaded within about 10 s of any content write.
  Replaying 17–18 Dec traffic, public-page reads drop from about 111 MB to about 18 MB a day.

