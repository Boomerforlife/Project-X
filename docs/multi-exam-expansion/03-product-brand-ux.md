# 03: Two product families, brand architecture, CAT experience and feature spec

## 1. Two-family product strategy

| | **Family A: Tabby Prep Student** | **Family B: Tabby Prep Professional** |
|---|---|---|
| Exams | JEE Main (live), NEET (gated), later CUET | CAT first; later XAT/SNAP/NMAT packs, then GMAT/GRE/GATE only on evidence |
| Audience | Class 11–12, droppers, ~16–19 | Final-year UG, 1–5-year professionals, career switchers, ~21–28 |
| Job to be done | "Practise a lot, cheaply, without getting lost" | "Use scarce hours well; know exactly where I stand and what to fix" |
| Value driver | Volume of verified PYQs, solutions, habit | Mock realism, calibration, analysis depth, time efficiency |
| Pricing | ₹29–499 passes, generous free tier, ads for free users (**unchanged**) | ₹299–2,999 passes, smaller free tier, **no ads** |
| Tone | Friendly, kitty companion, light retro touches | Editorial, quiet, data-first, no mascot, no gamification |
| Ads | AdSense on browsing pages (live) | None anywhere under `/cat` |

**Principle:** one company, one account, one platform, two distinct storefronts. The Student family is not redesigned, repriced or slowed down by any of this.

## 2. Brand architecture

**Recommendation: an endorsed brand.** Use "**Tabby Prep CAT**" with a separate, adult wordmark and the line "by Tabby Prep" in small type. Do not launch an independent sub-brand yet.

- **Why not a new brand now:** a separate name doubles SEO authority building, social handles, trust signals and legal pages for a two-person team. Validation (06 §2) should come before that spend.
- **Why not plain "Tabby Prep" with the kitty:** the CAT audience explicitly should not see a school product. The kitty, pixel font and retro touches are removed entirely in the Professional family.
- **The name still works:** "Tabby" + "CAT" is a quiet, memorable pairing for adults. The mark can be a minimal geometric "T" or ear-notch glyph, with no character art.
- **Revisit trigger:** in the validation landing-page test (06 §2), A/B the hero with and without "by Tabby Prep". Plan a standalone brand only if the endorsed variant converts materially worse (for example, more than 20% relative drop in waitlist sign-up rate over at least 1,000 visitors per arm).
- **Family naming:** "Professional" is internal and admin vocabulary. Customers see exam names (CAT, later GMAT), never "Family B". This avoids the clash between the family name "Professional" and the tier name "CAT Pro".

## 3. URL and navigation architecture

### Options evaluated

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| Separate frontend app | Total isolation | Duplicates auth, API client, CI/CD, deploys, SEO authority; two codebases for two developers | ✗ |
| Subdomain `cat.tabbyprep.in` | Clean brand separation | **Breaks shared sign-in:** web auth is supabase-js with `persistSession` in browser storage (`src/lib/auth/supabase.ts:11-12`), which is per-origin, so a subdomain needs a cookie-based auth migration. Splits SEO authority; extra Firebase Hosting and Cloud Run routing | ✗ for now |
| Section inside current UI (reuse `/[track]`) | Least work | Inherits JEE chrome, mascot, ads, tokens; `TRACKS` drives the JEE sitemap and nav, so a high regression and brand-leak risk | ✗ |
| **Same Next.js app, own route group and nested layout at `tabbyprep.in/cat/`** | Shared auth, API client, deploy; inherits domain authority; isolated tokens, fonts, header, footer; no mascot or ads by construction | Needs discipline: no CAT code in `globals.css :root`, `TRACKS`, or `(site)/layout.tsx` | ✔ **Recommended** |

### Proposed routes

```
src/app/(pro)/cat/layout.tsx          ← sets data-brand="pro", loads CAT fonts (next/font in nested layout = loaded only on /cat),
                                        own header/footer, no CatCameo, no AdsProvider slots, analytics family="pro"
Public (indexable):
  /cat/                               landing
  /cat/syllabus/  /cat/varc/  /cat/dilr/  /cat/qa/         section hubs (only when real content exists)
  /cat/qa/{topic}/                    topic hubs (e.g. /cat/qa/time-speed-distance/)
  /cat/practice-sets/{slug}/          public worked RC passages / DILR sets (the SEO surface; see §8)
  /cat/mocks/                         mock catalogue (public description, gated start)
  /cat/pricing/
Private (noindex):
  /cat/home/                          dashboard
  /cat/practice/…                     topic drills, passage/set practice
  /cat/mocks/{id}/start  → hands off to the CBT shell
  /cat/analysis/  /cat/analysis/{attemptId}/
  /cat/review/                        mistake log + revision queue
CBT:  (exam)/cbt reused with exam rules: same mascot-free, ad-free shell; new sectional component (05 §6)
Shared: /login, /signup, /account, /billing/*: brand-aware via ?family=pro or a next=/cat/… param
```

- A static `cat` segment takes precedence over the dynamic `(site)/[track]` segment in Next.js routing. `isTrack('cat')` stays **false**, so the JEE sitemap, nav and `generateStaticParams` never see CAT. Verify at build.
- CAT gets its **own sitemap entries** generated from CAT-specific queries (add a CAT section to `sitemap.ts`, or a `sitemap` index).
- Future professional exams use the same pattern: `/gmat/`, `/gre/` under `(pro)`. Future student exams (`/neet/`, `/cuet/`) keep using `(site)/[track]`.

### Navigation

| | Student (unchanged) | Professional (CAT) |
|---|---|---|
| Signed out | Practice, PYQs, Study plans, Pricing + Sign up | Mocks, Practice, How analysis works, Pricing + "Start free" |
| Signed in desktop | Home, Practice, PYQs, Notebook, Progress | Home, Mocks, Practice, Analysis, Review |
| Signed in mobile | 5-tab bar | 5-tab bar with the same five items, text labels, no icons-only |
| Account menu | Study plan, Account & billing, Sign out | Account & billing, Exam switcher, Sign out |

**Cross-product discovery:**
- A user with both a student exam and CAT in `user_exam_preferences` sees an **exam switcher** in the account menu, which is the only cross-link inside the apps.
- Public footers carry a single quiet "Also from Tabby Prep: CAT / JEE" link.
- No cross-promotion banners in either app.
- Student pages never upsell CAT to minors.

## 4. CAT design system ("Pro" tokens)

Goal: an editorial, premium, analytical look that shares **zero visual identity** with the student product but the same engineering primitives (`Button`, `Dialog`, `Toast`, `Blocks`/`RichText`, KaTeX).

| Token group | Student (existing) | Professional (proposed) |
|---|---|---|
| Default theme | Dark (`#080808`) | **Light paper by default** (`#FBFAF7` bg, `#FFFFFF` surface, `#1A1A1A` ink), with an equal-quality dark mode (`#0E0F11`). Adults study in daylight and offices; long passages read better dark-on-light |
| Display type | Space Grotesk | A text serif for headings and editorial moments (candidates: Source Serif 4, Newsreader; both open-licence, variable) |
| UI and body | Inter | Inter or IBM Plex Sans (one family), **tabular numerals** everywhere numbers appear |
| Data | none | IBM Plex Mono or `font-variant-numeric: tabular-nums` for timers, scores, tables |
| Decorative | Silkscreen pixel font | **None** |
| Accent | Subject colours (blue/green/yellow) | One ink accent (deep blue `#1F3A8A` or bottle green `#14532D`; pick after contrast check), plus three desaturated section hues used only in charts and small markers: VARC slate-violet, DILR teal, QA amber-brown |
| States | `--ok` / `--bad` / `--review` | Same semantics, desaturated; always paired with an icon or text label, never colour alone (CLAUDE.md §16) |
| Shape | Pixel details, playful motion | 6px radius, 1px hairlines, generous whitespace, 8-pt grid, max text measure ~68ch |
| Motion | Feedback animations, cameo | Only functional motion: ≤150 ms fades and transforms; nothing on answer submit in mocks; `prefers-reduced-motion` respected |
| Imagery | Kitty mascot | No illustration. Charts and typography carry the brand. Optional monochrome photography on the landing page only |
| Gamification | Streaks, XP, cosmetic unlocks | **None of it.** Instead: a "study log" (hours, mocks, sections), personal bests, readiness by section |

**Implementation rule:**
- Tokens live in a new file, e.g. `src/styles/pro-tokens.css`, scoped `[data-brand="pro"] { … }` and `[data-brand="pro"][data-theme="dark"] { … }`, imported only by `(pro)/cat/layout.tsx`.
- Nothing is added to `:root`.
- Fonts load through `next/font` **in the nested layout**, so JEE pages pay zero bytes.

## 5. Student vs professional UX comparison

| Dimension | Student | Professional (CAT) |
|---|---|---|
| Entry point | Practise a chapter now | Take a diagnostic (sectional or full mock), then a plan |
| Primary unit | Question | Section and set/passage |
| Feedback in practice | Immediate (Learning mode) | Immediate in drills; none in mocks |
| Time | Optional timer | Always visible; per-section budget; per-question time recorded |
| Progress language | Streaks, XP, accuracy | Section scores, selection quality, time sinks, percentile **range** |
| Density | Calm, one thing at a time | Denser analysis tables on desktop; calm during solving |
| Monetisation moments | Full-paper quota, study plans, ads | Mock count, deep analysis layers; no ads |
| Mascot | Rare cameo | Never |
| Notifications | Gentle | Opt-in weekly summary email only |

## 6. User journey (CAT)

1. **Landing `/cat/`.** One-sentence promise ("Premium CAT preparation, without premium coaching prices"). An honest, real sample analysis screenshot. "What's free" listed plainly. Price visible on the page, with no "call us". Start free.
2. **Registration.** Shared auth (Google or email), CAT-branded screen, no class-level question.
3. **Onboarding** (≤ 60 s, all skippable):
   - target CAT year
   - current status (final-year / working / other)
   - weekly hours available
   - self-rated comfort per section (3-point)
   - optional target percentile, shown back as "goal", never as a prediction
4. **Diagnostic.** One free full mock *or* one free sectional per section. A 40-minute VARC sectional is the low-commitment default.
5. **Dashboard `/cat/home/`.**
   - Next action (single primary button)
   - section readiness strip (VARC/DILR/QA)
   - last mock summary with trend sparkline
   - this week's plan (3–5 items)
   - review queue count
   - Nothing else above the fold.
6. **Practice.**
   - Topic drills for QA: standalone questions, the existing player plus Pro skin.
   - RC passages and DILR sets: split-pane player, see §7.
   - Learning mode is the default in drills; test mode on toggle.
7. **Mock.** Exam-faithful CBT (05 §6):
   - instructions screen, 3 locked sections, 40-minute timers, calculator, palette with CAT status legend
   - autosave with visible "Saved" status
   - mascot-free and brand-neutral, like the real exam
8. **Analysis.** See §8. Free users get layer 1; paid users get layers 2–3.
9. **Subscription and checkout.**
   - Paywall appears only at natural moments: second full mock, deep analysis layer, adaptive plan.
   - Shared Razorpay checkout with the CAT plan and a plain refund policy.
   - The success page returns to where the user was.
10. **Revision and progress.**
    - Mistake log auto-filled from mocks and drills, with categories: concept, calculation, misread, time pressure, guess.
    - Scheduled re-attempts at 1 / 7 / 21 days.
    - Mock-over-mock comparison and study log.

## 7. Desktop and mobile UX specifications (key screens)

### Passage/set player (practice and mock)
- **Desktop ≥ 1024 px:** two columns, the passage or set data on the left (scrolls independently, ~55% width, resizable 40–65%) and the question with options on the right. The question header shows "Q3 of 5 in this set". Set navigation tabs sit above the question.
- **Tablet 768–1023 px:** same split at 50/50; passage font size control.
- **Mobile < 768 px:** passage on top in a collapsible sheet (default collapsed to 40% viewport with a "Read passage" handle). The question below has a sticky bottom action bar (Prev / Mark / Save & Next). A "Passage" ⇄ "Question" segmented toggle is available for one-handed use. For DILR, a "Set data" button opens a full-screen, zoomable viewer for tables and charts, with horizontal scroll and no clipping.
- **Keyboard (desktop):** 1–4 select option, Enter save & next, M mark, P toggle passage focus. Shortcuts are shown in a `?` dialog and disabled inside text inputs.

### Mock CBT
- **Desktop-first,** matching the real exam's layout conventions: header with section name and timer; question pane; right palette with status legend (not visited / not answered / answered / marked / answered & marked); on-screen calculator. CBT functional patterns are generic; we do not copy any vendor's visual design.
- **Section transition:** at 40:00 the section auto-submits (server-authoritative), then shows an interstitial "Section 2 of 3 starts now" with no break. The user may also submit a section early, with confirmation.
- **Mobile:** allowed, with a one-time note: "The real CAT is on a desktop; for timing practice use a laptop." Palette in a bottom sheet. Calculator in a modal.
- **Network loss:** answers queue locally and retry. The banner reads "Offline. Your answers are saved on this device and will sync." The server timer continues (it is the real exam rule), and the UI says so plainly.

### Analysis
- **Desktop:** a 12-column grid; summary row (score, attempts, accuracy, time) with tabular numbers; then layers as tabs.
- **Mobile:** layers become stacked cards. Tables collapse to the 3 most useful columns with "Show all".

### Dashboard
- **Desktop:** max width 1120 px, two columns (main 8 / side 4).
- **Mobile:** single column; the next-action button stays first; no horizontal scrolling anywhere.

## 8. Mock analysis engine (the differentiator)

Analysis is built only from data we actually record: per-attempt answer, correctness, time, visit order and answer changes, plus the pool's accuracy and time per question. Every claim is reproducible from that data.

| Layer | Content | Tier |
|---|---|---|
| **1. Scorecard** | Score per section and total; attempts, accuracy, net negative-mark cost; time per section; answer key with solutions | Free |
| **2. Decisions** | **Selection quality:** easy questions (pool accuracy ≥ 60%) you skipped vs hard ones you attempted. **Time sinks:** questions where you spent more than 2× pool median time, and what that time could have bought. **Set/passage choice:** your chosen DILR sets ranked by pool-measured difficulty, against the easiest available sets. **MCQ vs TITA:** accuracy split and negative-mark cost. **First-pass vs revisit** accuracy. **Answer changes:** right → wrong vs wrong → right | Pro |
| **3. Trajectory** | Mock-over-mock trends per section; topic accuracy heatmap across all attempts; stable weak topics (at least 3 attempts of evidence); the next 5 drills generated from them; **percentile range** (§10) | Pro / Complete |
| **4. Plan** | Adaptive weekly plan built from layer 3 and the available hours from onboarding; reuses `packages/plans` with a section-balanced heuristic | Complete (later) |

Every insight states its evidence, e.g. "based on 312 test-takers" or "based on your last 4 mocks". When evidence is thin, the insight is not shown.

## 9. Validation before build: interview script (10–15 aspirants, 20 minutes each)

1. Walk me through your last mock: what did you do in the hour after it?
2. Which mock series and apps do you use, what did you pay, and why that one?
3. What is the most frustrating thing about your current mocks or analysis? Ask them to show the screen.
4. When did you last change your strategy because of an analysis? What told you to?
5. How much would you expect to pay for a season of mocks and analysis, and what would make it feel premium?
6. (Show the landing mock-up and a sample analysis.) What here would you use weekly? What would you ignore?

Record the answers in a simple sheet. Decide Phase 3 scope only after at least 10 interviews.

## 10. CAT-specific features: prioritisation

Scoring: value V, effort E and differentiation D, each 1–5 (higher is better, except effort). Effort assumes the multi-exam foundation (05) exists.

| # | Feature | V | E | D | Release |
|---|---|---|---|---|---|
| 2 | Sectional mocks (40-minute locked) | 5 | 3 | 3 | **MVP** |
| 1 | Full-length mocks (3 × 40-minute locked) | 5 | 3 | 3 | **MVP** (2–3 at launch, then 2/month) |
| 5 | Section-wise performance analysis | 5 | 2 | 2 | **MVP** (layer 1) |
| 6 | Time-per-question analytics | 4 | 2 | 3 | **MVP** (recorded from day one; layer 2) |
| 7 | Accuracy and speed analytics | 4 | 2 | 2 | **MVP** |
| 12 | Attempt history | 4 | 1 | 1 | **MVP** (exists in sessions) |
| 8 | Weak-topic identification | 4 | 3 | 3 | **v1.1** (needs at least 3 attempts per topic) |
| 11 | Mock comparison | 4 | 2 | 2 | **v1.1** |
| 13 | Performance trends | 3 | 2 | 1 | **v1.1** |
| 4 | Percentile estimation (range, method, pool) | 5 | 3 | 4 | **v1.1**, only after N ≥ 200 first attempts on a mock |
| 10 | Revision recommendations (spaced re-attempts) | 3 | 3 | 3 | **v1.2** |
| 9 | Adaptive practice recommendations | 4 | 4 | 4 | **v1.2** (Complete tier) |
| 3 | Previous-year CAT papers | 5 | — | 2 | **Blocked** on licensing (02 §1). Use "CAT-pattern" original sets only; never present memory-based papers as official |

AI hints or follow-ups for CAT are **not** in the MVP. They cost money, need careful verification on VARC (inference questions are frequently disputed) and are not what the market evidence says people pay for.
