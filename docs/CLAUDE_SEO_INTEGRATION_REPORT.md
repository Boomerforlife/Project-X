# Claude SEO integration report

Date: 2026-12-13. Branch: `feat/seo-geo` (from `main` at 710b6c5). Nothing is deployed; production deployment needs separate approval.
Plan going forward: [SEO_GEO_ROADMAP.md](SEO_GEO_ROADMAP.md).

## 1. What was used from claude-seo

The toolkit (github.com/AgriciDaniel/claude-seo, commit b209a09) was **not installed** on this machine. It was cloned read-only into a
temporary folder. None of its installers, scripts, hooks or agents were run.

| Capability | How it was used |
|---|---|
| `skills/seo` (orchestrator) | Read; used to pick the audit areas. |
| `skills/seo-geo` | Read; its position that AI visibility rests on ordinary SEO guided the GEO work (no FAQPage markup, `llms.txt` treated as low value). |
| `skills/seo-technical` | Read in part (first 200 lines); used as a technical checklist. |
| The other skills (content, schema, sitemap, cluster, backlinks, sxo, performance and more) | Listed by name, not read. |

To install it yourself (from its README): `/plugin marketplace add AgriciDaniel/claude-seo`, then
`/plugin install claude-seo@agricidaniel-claude-seo`. Review third-party plugin code first. Several skills need paid or credentialed
APIs (DataForSEO, Google APIs); none of those were used.

## 2. Audits performed

| Area | By | Method |
|---|---|---|
| Technical, on-page, schema, internal links, sitemap | main session | Crawl of the live site with a Googlebot user agent: all 261 non-question URLs and 30 question pages |
| GEO / crawler access | main session | robots.txt, proxy rules, `llms.txt`, server-rendered HTML |
| Competitor, keyword, intent, AI-visibility baseline, off-site | research subagent | 24 web searches (US proxy) and page fetches |
| Exam facts and official sources | research subagent | NTA 2027 bulletin and notices |
| Performance | main session | Lighthouse 12, mobile preset, on this laptop |

Content depth and E-E-A-T were judged by reading the pages. No backlink, search-volume or keyword-difficulty data was available.

## 3. Findings before the changes

**Healthy (live site):** 291 crawled pages with no errors, one H1 each, titles in the head, canonical and Open Graph image on all, no duplicate
titles or descriptions, no thin pages (under 200 words), no orphans, JSON-LD parsed on all. Server response: median about 0.5 s, 90th
percentile about 1.1 s. `http` and `www` redirect with 301.

**Problems**

| Finding | Severity | State |
|---|---|---|
| Chapter pages very heavy: up to 6,082 KB of HTML (median page 359 KB, 90th percentile 1.5 MB) | High | Fixed |
| No landing page for mock tests | High (intent gap) | Fixed |
| `/jee/` did not say what the product is, costs or how to start | High | Fixed |
| No guide on the 2027 pattern and dates; Session 1 is in January | High (timely) | Fixed |
| `/about/` said JEE only; NEET and CUET are live | Medium (accuracy) | Fixed |
| No way to tell which channel brings sign-ups | Medium | Fixed, needs API deploy |
| Build-time API retries could not work, so one rate-limit reply could fail a deploy | Medium (found while testing) | Fixed |
| About 3,000 pages "crawled, not indexed"; impressions collapsed since 2026-11-25 | High | **Open**: quality and authority, see roadmap |
| Absent from all 24 web searches, brand included | High | **Open**: needs indexing and third-party mentions |
| Unknown chapter or question slugs answer 200 with `noindex` (soft 404) | Low | Open |
| Some titles over 65 characters and descriptions over 165 on chapter and paper pages; `/about/` title 92 | Low | Open |
| Lighthouse colour-contrast failure on the pages tested | Low (accessibility) | Open |
| On the live site, ad and consent scripts block the main thread for roughly 300–390 ms on the pages tested | Medium | Open (revenue trade-off) |

## 4. Competitor opportunities

Seen on pages that could be fetched (SATHEE, Collegedunia and Prepp refused, so they are not assessed):

- PW, Allen and Vedantu chapter pages show few or no interactive questions; several lack year and shift.
- MathonGo and Embibe lean on PDFs; Careers360's mock test asks for personal details.
- UnderPrep is the closest rival to the mistake notebook (CBT plus mistake tagging); its start button leads to sign-up.

Possible openings (items that add pages are deferred, see the roadmap): (1) marking which PYQs are out of the current syllabus, (2) specific "attempt this shift online" paper pages,
(3) per-chapter year-wise counts with stated years and method, (4) chapter pages that say "no sign-up, with answers", (5) subtopic and
numerical-only pages, only where there are enough questions.

## 5. GEO improvements

- `/jee/` and `/about/` now answer what TabbyPrep is, who it is for, what is free and how answers are checked, in server-rendered text.
- Guides lead each section with a direct answer, use tables, cite official sources and show the check date.
- Weightage facts on subject pages state the years counted and the method.
- `llms.txt` lists the mock tests and the weightage page. No `llms-full.txt`: no evidence it would help.
- Crawler access unchanged: search indexers and user-triggered AI fetchers are allowed; AI-training bots stay blocked (owner decision).

## 6. Implemented changes

**New pages**

| Page | Intent |
|---|---|
| `/jee/mock-tests/`, `/neet/mock-tests/` | mock test online |
| `/resources/jee-main-2027-exam-pattern-marking-and-dates/` | pattern, marking, dates |
| `/resources/jee-main-2027-revision-plan/` | revision before Session 1 |
| `/resources/free-jee-main-preparation-resources/` | free resources |

**Changed pages:** `/jee/` (new title, H1 and content), subject pages (most-asked chapters table, shorter description), chapter pages
(lighter), `/about/`, `/privacy/` (describes the channel counters), PYQ hub link, footer, sitemap, `llms.txt`, one existing guide.

**Owner decision, 2026-12-13:** `/jee/` targets the primary keyword "Best Online JEE Preparation Platform", with the variations
"Best JEE Main Practice Website", "Best Free JEE PYQ Platform" and "Best Website for JEE Self-Study". The title is now
"Best Online JEE Preparation Platform | Free PYQs & Mock Tests – TabbyPrep", the H1 "Best online JEE Main preparation with real PYQs
and mock tests", and the page has a criteria section that includes what TabbyPrep does not have. This replaces the earlier statement that
"Best" was not used. No rankings, awards or "number one" claims.

- **Evaluation:** in the 2026-12-13 baseline (a US web-search tool, not an AI assistant) the results for the primary query came from
  careers360, vedantu, aakashdigital, pw and unacademy; TabbyPrep was absent. It is an ambitious target that depends on indexing,
  third-party mentions and time. Long-tail queries are the realistic near-term wins.
- **Scope:** "JEE" in the keyword is broader than the content. There are no JEE Advanced questions.
- **Risk:** superlative "best" claims can be challenged under the ASCI code, whose education guidance covers EdTech platforms, and a
  self-description is hard to substantiate. The owner has accepted the positioning; keep every feature claim provable.

**New files:** `src/app/(site)/[track]/mock-tests/page.tsx`; `src/components/chapter/{RowBody.tsx,chapter-page-size.ts}`;
`src/components/site/{JeeOverview,MostAskedChapters}.tsx`; `src/content/guides/` (three guides); `src/lib/{channel,weightage}.ts` and
tests; `src/lib/free-allowance.ts`; `docs/SEO_GEO_ROADMAP.md`, this report, `docs/seo/{keyword-map.md,ai-benchmark.csv}`.

**Modified files:** `apps/api/src/analytics/routes.ts`; `src/app/(site)/[track]/{page,[subject]/page,[subject]/[chapter]/page,chapter-weightage/page,pyq/page}.tsx`;
`src/app/(site)/{about,privacy,resources/[slug]}/page.tsx`; `src/app/{llms.txt/route.ts,sitemap.ts}`;
`src/components/{chapter/ChapterQuestions,layout/SiteFooter,layout/VisitCounter}.tsx`; `src/content/guides/{index,types,how-to-prepare-for-jee-main-online}.ts`;
`src/lib/{analytics,seo,known-path}.ts`, `src/lib/api/http.ts` and tests; `docs/seo/keyword-tracking.csv`.

## 7. Validation results

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run typecheck:web` | pass |
| Web tests | 303 of 303 |
| API tests | 200 passed, 2 skipped; one test file failed to load in the full run and passed alone |
| ESLint on changed web files | clean (`npm run lint:web` as a whole reports errors from untracked scripts under `.claude/`, not from these changes) |
| Production build against the live API | 427 of 427 pages, no rate-limit errors, with 2 build workers. The first attempts failed with API 429s (11 workers locally; later, repeated builds) |
| Page checks (15 pages) | all 200, one H1, `index, follow`, correct canonical |
| Internal links | 522 checked, 0 broken |
| Sitemap | 5,793 URLs, includes the 5 new ones; `/jee/mock-tests/x/` returns 404 |
| Phone width (360 and 390 px) | no sideways scroll or clipped tables; "Show more" and the year filter load rows with maths |
| Structured data | JSON parses and types are as expected (below). **Google's Rich Results Test not run**: it needs the deployed URL |

JSON-LD: home `Organization`, `WebSite`; about `AboutPage`, `WebApplication`; mock tests `CollectionPage` with an item list; guides
`Article` with citations; `BreadcrumbList` on inner pages. No ratings, reviews or `FAQPage`.

SATHEE's own site returned 403 to this machine in a script and in Chrome, so the guide links to IIT Kanpur's announcement page.

## 8. Performance

Page weight, same user agent: the heaviest chapter page went from **6,082 KB to 1,483 KB** of HTML.

Lighthouse 12, mobile preset, `main` and this branch both built and served locally, ads blocked. Median (min–max); times in seconds, TBT in ms.

| Page, method (runs each) | Build | Score | FCP | LCP | TBT | CLS | KB |
|---|---|---|---|---|---|---|---|
| `/jee/`, simulated (5) | main | 74 (71–75) | 1.37 | 4.82 (4.76–4.93) | 359 (323–435) | 0.002 | 643 |
| | branch | 73 (64–74) | 1.37 | 4.82 (4.80–5.04) | 382 (365–714) | 0.002 | 646 |
| `/jee/`, devtools throttling (5) | main | 61 (52–63) | 2.37 | 3.12 (2.88–3.48) | 2241 (1897–6141) | 0.002 | 645 |
| | branch | 58 (47–59) | 2.39 | 3.26 (2.92–3.83) | 2686 (1962–6235) | 0.002 | 653 |
| Co-ordinate geometry, simulated (3) | main | 48 (46–51) | 2.43 | 7.35 (6.51–7.37) | 1257 (887–1676) | 0 | 974 |
| | branch | 51 (43–52) | 1.83 | 5.97 (4.93–6.68) | 1395 (1301–1739) | 0.002 (0–0.193) | 852 |

Accessibility 96 and SEO 100 in every case.

**`/jee/`:** an earlier measurement showed it slower (score 77 to 71, FCP 1.4 to 2.0 s). That **does not reproduce** on the final code. The page changed between the two measurements, and this machine is noisy, so the earlier cause is not established. What does differ: the largest element is now the intro paragraph instead of the H1, the HTML grew from 24.8 to 28.4 KB transferred and the DOM from 770 to 826 nodes. Score and TBT gaps sit inside overlapping ranges.

**Chapter pages:** much lighter HTML, but no lab speed gain beyond noise. Local lab numbers are not field data.

The live site with ads scored 52 (chapter), 69 (home) and 68 (`/jee/`) before any change.

## 9. Remaining recommendations

See the roadmap. Owner priority: improve the quality, distinctiveness and discoverability of existing pages, not the number of indexed URLs.
The three that matter most: get the pages indexed, add the syllabus-status feature, and earn a few honest third-party mentions. Also open: whether to cut the on-page question index on very large chapters (lighter pages against fewer internal links).

## 10. Needs credentials or your approval

| Item | Needs | Instructions |
|---|---|---|
| Deploy API and web | your approval | Roadmap §4 |
| Search Console sitemap and indexing requests | the owning Google account | Roadmap §7 |
| Bing Webmaster Tools | a Microsoft account | Roadmap §8 |
| AI benchmark on ChatGPT, Gemini, Perplexity, Copilot | your accounts, from India | Roadmap §9 |
| Outreach and launch listings | your decision and accounts | Roadmap §6 |
| GA4 | privacy-policy and consent decision | Roadmap §9 |
| Named author or reviewer | a real person | Roadmap §4 |

## 11. Next 30, 60 and 90 days

- **30:** deploy, indexing, Bing, AI benchmark, two list suggestions.
- **60:** syllabus-status flags, remaining worked solutions, launch listings.
- **90:** act on Search Console data.
- **Deferred:** Session 1 and 2022–2023 papers, the NEET re-exam paper, topic tagging, subtopic and numerical-only pages.

## 12. Search Console status

Last recorded snapshot, 2026-12-05: 540 indexed; 3,066 "crawled - currently not indexed" (first detected 2026-11-24, includes `/jee/`
and chapter pages); 920 "discovered - not indexed"; 49 `noindex`. A breakdown by page type has **not** been pulled (pending the owner's
go-ahead or a CSV export). Since that snapshot, answer-only question pages were set `noindex` and removed from the sitemap (PR #90).

## 13. Count consistency

Checked 2026-12-13; live and branch are identical.

- 4,915 JEE Main questions = 4,482 PYQs + 433 practice questions.
- Physics / Chemistry / Mathematics: 1,726 / 1,492 / 1,697 all questions; 1,566 / 1,380 / 1,536 PYQs.
- 120 papers on the homepage = 56 JEE + 5 NEET + 59 CUET.
- Weightage rows and year columns add up. Year ranges read 2019–2021 where a subject has a 2019 question (Chemistry has one), else 2020–2021.
- The JEE hub and subject pages now label totals "PYQs and practice".

## 14. Analytics deploy safety

No migration. The API and web can deploy separately in either order (details in [API_CONTRACTS.md](API_CONTRACTS.md)). `signup_source`
now counts once per new account at onboarding completion (email and Google); accounts that never finish onboarding are not counted.

## 15. Direct URLs

Production paths for the new pages. All return 404 until the branch is deployed.

- https://tabbyprep.in/resources/jee-main-2027-exam-pattern-marking-and-dates/
- https://tabbyprep.in/resources/jee-main-2027-revision-plan/
- https://tabbyprep.in/resources/free-jee-main-preparation-resources/
- https://tabbyprep.in/jee/mock-tests/
- https://tabbyprep.in/neet/mock-tests/

## 16. Sources

Copied from the `sources` blocks of the three guides. All returned HTTP 200 on 2026-12-13 (status only; the facts were checked against them earlier).

**2027 pattern, dates and Advanced eligibility**

- [NTA: Information Bulletin, Joint Entrance Examination (Main) 2027](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf)
- [NTA: Public notice on the Session 1 exam dates, 27 November 2026](https://nta.ac.in/Download/Notice/Notice_20261127125048.pdf)
- [NTA: Syllabus for JEE (Main) 2027](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf)
- [JEE (Advanced): eligibility](https://jeeadv.ac.in/eligibility.html)

The guide makes no JEE Main eligibility statement. It covers only the JEE Advanced top-2,50,000 rule, with the foreign-national exception.

**Free resources guide**

- [NTA: National Test Abhyas (Exam Prep Karo)](https://nta.gov.in/prepare/nta-abhyas/)
- [NTA Test Practice Centre](https://nta.ac.in/Quiz)
- [NCERT: textbooks](https://ncert.nic.in/textbook.php?ln=en)
- [IIT Kanpur: announcement about SATHEE](https://www.iitk.ac.in/sathee-initiative-for-jee-main-2026)
- [SWAYAM Prabha: competitive exams](https://www.swayamprabha.gov.in/about/competitive)
