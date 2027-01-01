# Feature gating map

One list of Plus features: `PlusFeatureSchema` in `packages/contracts/src/domain/plus-features.ts`. The **server** decides every
time (an unrevoked `billing_entitlements` row with `ends_at > now()`); the web only explains the answer.

A refusal is `403 FORBIDDEN` with `details: { reason: "PREMIUM_REQUIRED", feature }`. The web turns it into the one upgrade
window (`UpgradeDialog`), with words from `src/lib/billing/upgrade-copy.ts`.

| Feature | Key | Free | Plus | Enforced in |
|---|---|---|---|---|
| Predicted papers | `predicted_papers` | Paper 01 | All | `services/practice.ts` (start), `problems/access.ts` (reads, attempts); question pages and lists never serve `paper_only` |
| Most Repeated Question Notebook | `pattern_notebook` | Pattern names and counts | Everything, and practice by pattern | `patterns/service.ts`, `services/practice.ts` |
| Mistake notebook | `mistake_notebook` | Wrong answers are recorded; only a count is shown (403 `details.count`) | List, dismiss, practise from mistakes (JEE, NEET, CUET) | `routes/student.ts` (`requireMistakeNotebook`) |
| Study plan | `study_plan` | Diagnostic and summary | 7, 14 or 30 days, full report | `plans/service.ts` |
| Paper analysis | `paper_analysis` | Score, subject totals, solutions | Chapters, time, comparison | paper analysis endpoint |
| Full previous-year papers | `full_papers` | Monthly limit, answered as `429 QUOTA_EXCEEDED` | Unlimited | billing quota |
| Problem library | `premium_problems` | Free problems, limited versions | All | `problems/access.ts` |
| Ads | none | AdSense on allowed pages, plus our own promotions (below) | None | `GET /entitlements` |

Always free: chapter practice, answers and written solutions, bookmarks, review list, progress, XP and leaderboard.

## States

| State | What happens |
|---|---|
| Signed out | Free view; starting anything asks for sign-in; a Plus item opens the upgrade window |
| Plus expired, revoked or refunded | Same as Free from the next request. Attempts, results and plans are kept; a plan is paused, and Plus papers cannot be started or answered |
| Payment failed or closed | Nothing changes and nothing is granted |

## Our own promotions and sign-in asks

Built in `src/lib/promo/` (rules, pure and tested) and `src/components/promo/`. Visitors and free accounts only; Plus and
"plan not yet known" get nothing. They never appear in the CBT, a timed test, results, the study plan, Accelerated
Learning, pricing, payment, account, auth, admin or legal pages. Learn-mode practice sessions (JEE, NEET and CUET) do
carry them: the player says so with `useStudySession`, so a timed test never can.

| What | Where | Who |
|---|---|---|
| Side promotions, each can be hidden for 5 min | Both sides, screens 1360px and wider | Visitor, free |
| Bottom promotion. Cannot be closed, except in a practice session (hidden for 5 min). Makes way while an answer's result is where it sits | Narrower screens | Visitor, free |
| Banner in the page (up to two) | In place of an AdSense unit that is not there | Visitor, free |
| Small sign-in prompt | After 20s (answered) or 30s (browsing), then every 4 min, three times at most | Visitor |
| Sign-in window in the way | "Next question" after 2 answers, then every 3; on the 3rd page after 45s, then 5 min apart; 4 a session at most. Never on the first page of a visit or over an unanswered question | Visitor |

Timings are constants in `src/lib/promo/config.ts` (override: `NEXT_PUBLIC_PROMO_POLICY`). Each session draws an arm:
`standard` 80% (everything), `gentle` 10% (no window in the way), `control` 10% (no unprompted asks). Daily counts carry
the arm: compare `signup_completed` and `question_answered` across arms, each over `promo_experiment_session`.

## Upgrade prompts

- `UpgradeDialog` opens only after a student presses something locked. It has a plain close, "Continue with Free", live prices, and
  says that passes are one payment without renewal. It never starts checkout itself.
- `PremiumUpgradePrompt` is the only unprompted one: at most once a week.
- Home has one Plus surface: the Accelerated Learning card (`AcceleratedPanel`). It leads with what is free (Paper 01, the diagnostic).
- None of these appear in the CBT, or during a question.

## Adding a Plus feature

Add the key to `PlusFeatureSchema`, refuse it in the API, add its words to `UPGRADE_COPY` (typecheck fails without them), add a row in
`src/lib/billing/compare.ts`, and add it here and to the Terms.
