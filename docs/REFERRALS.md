# Referrals ("Invite friends")

Status: **live since 2026-12-12** (PR #118, invite-link fix PR #119). Migration 0037 applied; API revision
`projectx-api-00069-gif` runs with `REFERRALS_ENABLED=true` and the default rules below (20 answers on 2 days, 7 + 7 days,
5 friends a month, 60 days a year, 7-day claim window); web `projectx-web-00102-niy`. To switch it off, set
`REFERRALS_ENABLED=false` on the serving API revision (`gcloud run services update projectx-api --update-env-vars
REFERRALS_ENABLED=false --no-traffic --tag <x>`, then move traffic to that revision). Do not roll back to `00067-wiv`
any more: later revisions carry other fixes (the signed-out response cache, PR #123), which that would undo.

## What students see

| Who | Where | What |
|---|---|---|
| Any signed-in student | Avatar menu / phone menu → **Invite friends** (`/invite/`) | Their link (`tabbyprep.in/r/CODE/`), code, WhatsApp / copy / share buttons, the rules, counts (joined, still practising, qualified, Plus days earned) and what is left of their caps. Never who joined. |
| Visitor with an invite link | `/r/CODE/` → `/signup/?invited=1` | A one-line note on sign-up. The code waits in a first-party cookie (`tp_invite`, 30 days) and the app claims it after sign-up (`InviteAutoClaim` in the signed-in layout). |
| Invited friend | Home, top | Progress to the reward ("3/20 questions · 1/2 days"), then a one-time "Invite reward unlocked" note. |
| New student without the link | `/invite/` → "Got a code from a friend?" | Manual code entry, while their account is new. |
| Admin | `/admin/?tab=referrals` | Totals, top referrers, latest 100 referrals with the friend's real practice (account ids, never names or emails, like the rest of the admin overview), **Check pending now**, **Reject** (revokes the Plus days it granted). |

## Rules (API config, all env vars)

| Variable | Default | Meaning |
|---|---|---|
| `REFERRALS_ENABLED` | `false` | Master switch. Off: `/referrals/me` says `enabled:false` and the web shows no invite UI anywhere. |
| `REFERRAL_REWARD_DAYS` | 7 | Plus days for the referrer when a friend qualifies |
| `REFERRAL_FRIEND_DAYS` | 7 | Plus days for the friend when they qualify |
| `REFERRAL_MIN_ATTEMPTS` | 20 | Answers the friend must submit … |
| `REFERRAL_MIN_ACTIVE_DAYS` | 2 | … on at least this many distinct days (`daily_activity`) |
| `REFERRAL_MONTHLY_CAP` | 5 | Rewarded friends per referrer per IST calendar month |
| `REFERRAL_YEARLY_DAYS_CAP` | 60 | Referral Plus days per referrer per 365 days |
| `REFERRAL_CLAIM_WINDOW_DAYS` | 7 | A code can only be entered this long after sign-up |

Over a cap, the friend still gets their days; the referral is recorded as `referrer_reward = CAPPED`.

## How it works

* Data: `referral_codes` (one per student) and `referrals` (one per invited account), migration
  `supabase/migrations/0037_referrals.sql`. RLS on, no client grants: only the API (service role) touches them.
* Rewards are ordinary `billing_entitlements` rows with the new source `REFERRAL`, created with billing's `grant()`, so
  they **stack after any paid pass** and Plus checks need no change. Reject uses billing's `revoke()`.
* No cron. A pending referral is checked when the friend or the referrer opens `GET /referrals/me` (Home and `/invite/`
  call it), or when an admin presses **Check pending now** (`POST /admin/referrals/sweep`).
* Abuse controls: new accounts only (claim window), one referral per account ever, one per normalised email (Gmail dots,
  `+tags`, googlemail.com), no self-referral (same account or same normalised email), rewards only after real practice
  on two days, monthly and yearly caps, admin reject with revoke. Every claim, qualification and reject is in `audit_log`.
* API: `GET /referrals/me`, `POST /referrals/claim`, `GET /admin/referrals`, `POST /admin/referrals/{id}/reject`,
  `POST /admin/referrals/sweep`. Contracts: `packages/contracts/src/dto/referrals.ts`. Code: `apps/api/src/referrals/`.
  Tests: `apps/api/test/referrals.sql.test.ts`.
* Analytics: `invite_shared` with the channel (`copy`, `whatsapp`, `share`) as its only dimension.

## Shipping to production (in this order)

1. Merge the PR (CI green).
2. Apply `0037_referrals.sql` to Supabase. It only adds an enum value and two new tables, so the live API keeps working.
3. Deploy the API with the new image. `REFERRALS_ENABLED` stays unset (off) at first.
4. Deploy the web. With the API flag off, nothing new is visible.
5. Turn it on: redeploy the API revision with `REFERRALS_ENABLED=true` (plus any rule overrides).
6. To turn it off again: unset the flag. Days already granted stay; pending referrals simply wait.

Notes from the 2026-12-12 rollout:

* Production migrations are recorded in Supabase's `supabase_migrations.schema_migrations` (version `0037`), not in the
  repo migrator's `local_meta.applied_migrations`. `npm run db:migrate -- --url <prod> --status` therefore reports every
  file as pending: never run the migrator against production. 0037 was applied in one transaction (file, then the
  `schema_migrations` row) with a post-check of the tables, RLS and the enum value.
* Behind Cloud Run a route handler's `req.url` is the container's address (`https://0.0.0.0:8080`), so redirects must not
  be built from it. `/r/CODE/` uses a relative `Location` (PR #119); found on the 0 % tagged revision before traffic moved.
