# TabbyPrep SEO and GEO roadmap

Last updated: 2026-12-13. Keep this file current; it is the working plan.
Older context: [SEO_PHASE2.md](SEO_PHASE2.md) (2026-11-21, history; its 90-day plan is replaced by §5 here).
Audit evidence and results: [CLAUDE_SEO_INTEGRATION_REPORT.md](CLAUDE_SEO_INTEGRATION_REPORT.md).
Keyword to URL map: [seo/keyword-map.md](seo/keyword-map.md). Tracking: [seo/keyword-tracking.csv](seo/keyword-tracking.csv),
[seo/ai-benchmark.csv](seo/ai-benchmark.csv).

Rules that do not change: no invented numbers, ratings, reviews, authors or partnerships; no bought links, fake accounts or community spam;
no thin pages; no ranking or AI-recommendation claims without a recorded measurement.

## 1. Where things stand

| Measure | Value | Read on |
|---|---|---|
| Sitemap URLs (live) | 5,788 | 2026-12-13 |
| Google indexed / "crawled, not indexed" | 540 / 3,066 (see Search Console snapshot below) | 2026-12-05 (Search Console) |
| Google impressions | fell from about 2,000 a day to single digits from 2026-11-25 | 2026-12-05 |
| AdSense site review | rejected, "low value content"; fixes shipped (PR #97) | 2026-12-05 |
| Web search baseline | TabbyPrep in 0 of 24 queries, brand queries included (US proxy, not an AI assistant) | 2026-12-13 |

Reading: the technical base is sound. The limits are Google's judgement of thousands of similar question pages, a domain with almost no
mentions elsewhere, and no brand demand. **Publishing more pages is not the lever.** Better pages, a few distinctive features and real
third-party mentions are.

### Search Console snapshot

Last recorded snapshot, 2026-12-05: 540 indexed; 3,066 "crawled - currently not indexed" (first detected 2026-11-24, includes `/jee/`
and chapter pages); 920 "discovered - not indexed"; 49 `noindex`. A breakdown by page type has **not** been pulled (pending the owner's
go-ahead or a CSV export). Since that snapshot, answer-only question pages were set `noindex` and removed from the sitemap (PR #90).

### Count consistency

Checked 2026-12-13; live and branch are identical.

- 4,915 JEE Main questions = 4,482 PYQs + 433 practice questions.
- Physics / Chemistry / Mathematics: 1,726 / 1,492 / 1,697 all questions; 1,566 / 1,380 / 1,536 PYQs.
- 120 papers on the homepage = 56 JEE + 5 NEET + 59 CUET.
- Weightage rows and year columns add up. Year ranges read 2019–2021 where a subject has a 2019 question (Chemistry has one), else 2020–2021.
- The JEE hub and subject pages now label totals "PYQs and practice".

## 2. Strategy

**Owner priority:** improve the quality, distinctiveness and discoverability of existing pages. Do not add content pages just to raise
indexed URL counts.

### Head keyword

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


1. **Narrow intents first.** Chapter PYQs, specific papers, weightage with stated method, mock tests. The head keyword above is a long-term
   target; head terms follow mentions more than on-page text.
2. **One intent, one URL.** See the keyword map before adding any page.
3. **Facts students and assistants can quote:** counts from our own database with the method, and exam facts with an official source and a check date.
4. **Say what the product does not have** (no video lessons; 2022–2023 papers missing).

## 3. Done on branch `feat/seo-geo` (not deployed)

- `/jee/` rewritten as the landing page; `/jee/mock-tests/` and `/neet/mock-tests/` added; "Most-asked chapters" table on subject pages.
- Three guides with official sources: 2027 exam pattern and dates, Session 1 revision plan, free resources.
- Heaviest chapter page: 6,082 KB of HTML down to 1,483 KB (only the first 25 rows are rendered on the server).
- WebApplication and contact JSON-LD, citations on articles, updated `llms.txt`, sitemap and footer links.
- Cookieless "where did the visit come from" counters for visits, sign-ups and practice sessions.
- Fixed: server-side API retries never reached the API during builds, so one rate-limit response could fail a whole deploy.

## 4. Waiting on the owners

| # | Action | Why it matters | Notes |
|---|---|---|---|
| 1 | Review and merge the branch, then deploy **API and web** | Nothing above is live | Channel counters need the API deploy. Either order is safe. Check Owner B's builds and revisions first. |
| 2 | Search Console: resubmit the sitemap, request indexing (§7) | The new pages are unknown to Google | Right after deploy. JEE Main 2027 Session 1 starts 20 January, so the guides are time-sensitive. |
| 3 | Bing Webmaster Tools (§8) | ChatGPT Search and Copilot draw on Bing | Needs a Microsoft account. |
| 4 | Read the three guides and `/jee/` | They state exam facts and product claims under your name | Facts checked against NTA documents on 2026-12-13. |
| 5 | Decide on a named author or reviewer | Trust signal; none was invented | A real person with a real, checkable background, or keep "TabbyPrep team". |
| 6 | Decide whether to send any outreach (§6) | Off-site mentions are the biggest gap | Nothing has been sent or posted. |

## 5. 30 / 60 / 90 days (from the deploy date)

**Days 0–30**
- Deploy, sitemap, indexing requests for `/jee/`, mock-test pages, guides, subject pages, ten most-asked chapters.
- Bing import. First run of the AI benchmark on ChatGPT, Gemini, Perplexity, Copilot and Google from India (§9).
- Suggest TabbyPrep to the Gaurav Tiwari student resource list and iTechGuides; ask r/JEENEETards moderators about their rules.
- After Session 1, update the two 2027 guides (dates and "what happens next").

**Days 31–60** (quality first)
- **Syllabus-status flags on PYQs** ("is this question still in the syllabus?"). Competitors offer topic lists only. Needs a checked data field;
  never guess it from the model alone.
- Finish worked solutions for the remaining published JEE Main questions, most-asked chapters first.
- Trim over-long titles and descriptions on chapter and paper pages only if Search Console shows rewritten snippets or low click-through.
- Launch listings (Show HN, Peerlist, Product Hunt), one at a time, following each site's rules.

**Days 61–90**
- Review Search Console: which chapter and paper pages get impressions; improve those. Consider `noindex` for question pages that are still
  crawled-not-indexed and have no worked solution.
- "Dropped by NTA" notes on paper pages, where the data records it.

**Deferred (adds pages; revisit after the quality work, and only where the page is complete and distinct)**
- Adding the 2027 Session 1 papers and keys.
- The NEET June 2026 re-exam as a full paper, if the paper is complete (Owner B's area).
- Ingesting 2022 and 2023 papers.
- Topic tagging, then subtopic pages ("relative velocity JEE Main PYQ").
- Numerical-only pages.

## 6. Off-site plan (rules checked 2026-12-13; nothing sent)

| Place | How to approach | Rule to respect |
|---|---|---|
| gauravtiwari.org/study-resources-for-indian-students/ | Suggest via gauravtiwari.org/contact/ | Must be free to start and working. Best fit. |
| itechguides.com/best/jee-prep-apps/ | Email hello@itechguides.com | Paid placements are marked sponsored; ask for editorial only. |
| r/JEENEETards | Ask moderators first | Rules not verified (Reddit could not be fetched). |
| Show HN, Peerlist Launchpad, Product Hunt | One launch each | No upvote requests; disclose you built it. |
| BetaList, Uneed | Optional | Uneed queue is paid; skip unless you choose to pay. |
| Education bloggers and teachers | Offer the weightage table to cite | Say who you are. |

Official one-line description: "TabbyPrep (tabbyprep.in) is a free-to-start practice site for JEE Main, NEET (UG) and CUET UG previous-year
questions, chapter by chapter, with full papers in an exam-style CBT." Always write "TabbyPrep": "tabby prep" returns unrelated results.

## 7. Search Console

The domain property `sc-domain:tabbyprep.in` is already verified. Use the account that owns it; do not press "Verify" on another account.
1. Sitemaps → submit `https://tabbyprep.in/sitemap.xml`; confirm "Success" and about 5,793 URLs.
2. URL inspection → Request indexing: `/jee/`, `/jee/mock-tests/`, `/neet/mock-tests/`, the three new guides, then the three subject pages.
3. Weekly: Page indexing reasons; Performance (queries, pages) with a filter excluding "tabby" for non-branded clicks.
4. Record into `seo/keyword-tracking.csv` (baseline and latest columns).

## 8. Bing Webmaster Tools

1. Sign in at bing.com/webmasters with a Microsoft account you control.
2. "Import from Google Search Console" and pick `tabbyprep.in` (no code change or DNS record needed).
3. Check that the sitemap was imported; submit it if not.
4. IndexNow is optional and not set up.

## 9. Measurement

| Question | Source |
|---|---|
| Impressions, clicks, position, indexed pages | Search Console, Bing Webmaster Tools |
| Non-branded and branded searches | Search Console query filter |
| Visits, sign-ups and practice sessions by channel | `GET /admin/analytics/daily`, events `visit_source`, `signup_source`, `practice_source` (after the API deploy; no admin chart yet) |
| AI mention, citation, position, accuracy | `seo/ai-benchmark.csv` |
| Referrals from AI assistants | channels `ai_chatgpt`, `ai_perplexity`, `ai_gemini`, `ai_copilot`, `ai_claude` |

Channel counters are daily totals with no cookie, user id or search text. A sign-up is credited to the channel of the latest visit, so
"came from Google last week, returned directly today" counts as direct.

Organic conversion = `signup_source` for `search_*` divided by `visit_source` for `search_*`.

GA4 is deliberately not installed. Adding it needs a privacy-policy update and a consent decision first.

**AI benchmark, monthly.** Run the queries in `ai-benchmark.csv` on each engine, signed out or in a fresh chat, from India. Add one row per
query and engine: mentioned, cited (linked), position, whether the facts about TabbyPrep were right, top sources. Keep old rows.

## 10. Maintenance

- **After each JEE Main session:** update the 2027 guides and their `sources.checked` date; add new papers and keys.
- **When NTA publishes a new bulletin or syllabus:** recheck every dated fact in `src/content/guides/`.
- **New route under a track** (`/jee/...`): allow it in `src/lib/known-path.ts` (or it returns 404), add it to `src/app/sitemap.ts` and `llms.txt`.
- **Before adding a page:** check the keyword map; if an existing URL serves the intent, improve that page.
- **Quarterly:** recheck `src/lib/blocked-crawlers.ts`. AI-training bots are blocked (owner decision 2026-12-10); search and user-triggered
  AI fetchers are allowed and should stay so.

## 11. Direct URLs

Production paths for the new pages. All return 404 until the branch is deployed.

- https://tabbyprep.in/resources/jee-main-2027-exam-pattern-marking-and-dates/
- https://tabbyprep.in/resources/jee-main-2027-revision-plan/
- https://tabbyprep.in/resources/free-jee-main-preparation-resources/
- https://tabbyprep.in/jee/mock-tests/
- https://tabbyprep.in/neet/mock-tests/

## 12. Sources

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
