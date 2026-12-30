# Production setup

Every dashboard step and credential needed to run Tabby in production, by service. Owner noted per step.
Stack (fixed, free tier): **Google Cloud Run** for the web (`projectx-web`, Next.js standalone) and the API (`projectx-api`), asia-south1 → → **Supabase** (Postgres + Auth, `gardheietftxyforposh`, ap-south-1). Web served at **https://tabbyprep.in** through Firebase Hosting. Payments: **Razorpay**, **Live** since 2026-11-19. Scraper: **GitHub Actions**.

Secrets never go in git, chat, or any `NEXT_PUBLIC_*` variable.

## 0. Connectivity checks (history, 2026-11-15/16)

Current status of every piece: `docs/LAUNCH_READINESS.md`.

| Check | Result |
|---|---|
| API `GET /api/v1/health` (live Cloud Run) | `{"status":"ok","db":"ok"}` |
| API taxonomy from the real database | JEE Main + 3 subjects (20/20/14 chapters) |
| Web (local, API mode) → live API: 24 public + private routes | all render (HTTP 200); chapter lists come from the live DB |
| CORS from `http://localhost:3000` | allowed (preflight 204) |
| Web billing UI → API billing (local API with billing on) | pricing renders server prices; checkout opens only with real test keys |
| Live auth E2E (2026-11-16): Supabase sign-up + password sign-in → API verifies the token → `/users/me`, PATCH profile, PUT exam preferences, bookmarks, mistakes, streak, progress | all 200 (two test accounts `e2e-test-*@tabby-e2e.dev` created; delete them in Auth → Users) |
| Practice against the live API (2026-11-16, after loading 433 questions) | sign-up → chapter session (5 questions) → graded attempts with solutions → mistakes (4) → bookmark → complete → streak/progress: all pass |
| Live API has `/billing/*`, `/analytics/*`, `/plans/*` | yes since the redeploy from `main` (2026-11-18/19) |

Local dev on the Windows workstation: start `next dev` from **PowerShell**. From Git Bash, Turbopack's CSS worker dies with `0xc0000142`.

## 1. Supabase (dashboard steps need the user)

1. **Migrations.** The live DB has 0001–0029 (0026–0029 applied 2026-11-20; 0028 and 0029 recorded in `supabase_migrations.schema_migrations`). If the local network blocks the pooler ports, run a migration from Google Cloud: a one-off `pyq-official` execution with `--args` running a `node -e` script and the SQL in an env var (it has the DATABASE_URL secret). For a new migration, back up first (see
   `docs/MONETIZATION_HANDOVER.md` §6). `supabase link --project-ref gardheietftxyforposh` then `supabase db push`
   (the CLI uses a temporary login role; no DB password needed). Check after 0026: `select code from ad_reward_rules` returns `extra_full_paper`.
2. **Auth → URL configuration** (done). Site URL `https://tabbyprep.in`. Redirect URLs: `https://tabbyprep.in/**`, `https://projectx-staging-a7k2.web.app/**`, `https://projectx-web-*.run.app/**`, `http://localhost:3000/**`.
   The `/**` patterns already cover the Google return URL (`/login/?oauth=1&next=…`).
3. **Auth → providers.** Email and Google on. **Sign-in hardening (2026-11-28, open: needs the dashboard).** Today email sign-ups are
   auto-confirmed (`mailer_autoconfirm: true`), so anyone can register an address they do not own, and Supabase would link that
   person's later Google sign-in to the attacker's password account (security audit 2026-11-22, finding 1). In this order:
   1. **Custom SMTP** (Authentication → Emails → SMTP settings). Free options: Resend (3,000/month) or Brevo (300/day). Verify the
      `tabbyprep.in` domain with the provider (SPF/DKIM records at GoDaddy DNS), then enter host, port, user, the provider's SMTP
      password/API key and sender `no-reply@tabbyprep.in`. The owner enters the password; it never goes in git or chat.
      **Done 2026-12-31:** `tabbyprep.in` is verified at Resend (region Tokyo, link tracking off) with three GoDaddy records: TXT
      `resend._domainkey`, CNAME `rsend`, CNAME `send`. Do not delete them. SMTP: host `smtp.resend.com`, port 465, user `resend`.
      Raise Authentication → Rate limits → emails per hour to at least 30. Turn **link/click tracking off** at the provider (it
      rewrites the links). `_dmarc.tabbyprep.in` already says `p=quarantine`, so unverified mail lands in spam: verify the domain first.
      **Reset password email:** paste `supabase/templates/recovery.html` into Authentication → Emails → Templates → Reset password,
      subject `Reset your TabbyPrep password`. Its link opens `/reset-password/#token_hash=…` directly, so mail scanners do not use
      the one-time link up (Supabase's default template also works, without that protection). Then build the web with
      `_AUTH_PASSWORD_RESET=on` and test with an address that is not a Supabase team member.
   2. **Confirm email ON** (Authentication → Sign In / Providers → Email). Only after step 1: the built-in sender delivers only to
      team addresses, so real sign-ups would get stuck. The web already handles it (`emailSignUp` → "Check your email"), and the
      redirect `https://tabbyprep.in/onboarding/` is covered by the `https://tabbyprep.in/**` allow-list. Also turn on
      **Secure email change**.
   3. **Password policy** (done 2026-11-28): minimum length **8**, requirements **letters and digits**. This matches the sign-up form,
      which since PR #69 also rejects common passwords and passwords containing the email name (`src/lib/auth/password.ts`).
   4. **Leaked-password protection** (HaveIBeenPwned check) is a Pro-plan feature; the project is on Free, so it stays off
      (Supabase advisor warning `auth_leaked_password_protection`).
   5. Check: `curl -s https://gardheietftxyforposh.supabase.co/auth/v1/settings -H "apikey: <publishable key>"` shows
      `"mailer_autoconfirm": false`; sign up with a fresh address → email arrives → link lands on `/onboarding/`.
   **Google** (on since 2026-11-19; the button is behind the build flag `NEXT_PUBLIC_AUTH_GOOGLE=on`, Cloud Build substitution
   `_AUTH_GOOGLE=on`; the steps below are how it was set up):
   1. Google Cloud Console → APIs & Services → OAuth consent screen: External, app name "Tabby", support email, the production
      domain under authorised domains; scopes `email`, `profile`, `openid` only. Publish it (testing mode limits sign-in to test users).
   2. Credentials → Create credentials → OAuth client ID → *Web application*.
      Authorised JavaScript origins: the production web origin (and `http://localhost:3000` for local testing).
      Authorised redirect URI: **`https://gardheietftxyforposh.supabase.co/auth/v1/callback`** (Supabase's, not the web app's).
   3. Supabase → Authentication → Sign In / Providers → Google: enable, paste the client ID and client secret, save.
   4. Check: `curl -s https://gardheietftxyforposh.supabase.co/auth/v1/settings -H "apikey: <publishable key>"` shows
      `"google": true`. Then rebuild the web with `_AUTH_GOOGLE=on`: the login page shows the Google button; signing in
      returns to `/login/?oauth=1` and continues to the dashboard (new accounts go through onboarding; the profile name is
      filled from the Google account if empty).
4. **JWT signing keys.** Asymmetric keys (the API verifies through JWKS, `AUTH_MODE=jwks`). Nothing to copy.
5. **API keys.** Copy the **publishable** key (`sb_publishable_…`) for the web build. Never use the secret/service-role key in the web app.
6. **First admin.** After the admin signs up, run in the SQL editor: `insert into public.user_roles (user_id, role) select id, 'ADMIN' from auth.users where email = '<admin email>' on conflict do nothing;`
   Then `/admin/` (system overview, PR #69) and `/admin/questions/` open for that account. Done for the owner's account on 2026-11-28.
7. **Backups.** Payments are live and orders are financial records: confirm daily backups (or PITR on a paid plan) in Supabase → Database → Backups, and take one before each migration.

## 2. Google Cloud Run API

Project `projectx-staging-a7k2`, service `projectx-api`. Runbook: `docs/DEPLOYMENT_GCP.md`. Deploy with `infra/gcp/deploy-api-staging.sh`, which sets all of the below.

1. **Secrets (Secret Manager) → env:** `DATABASE_URL` (transaction pooler, :6543), `SIGNING_SECRET`, `IP_HASH_SECRET`, `WEB_REVALIDATE_SECRET`, and for billing `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (stored with `infra/gcp/set-razorpay-secrets.ps1`).
2. **Plain env:** `APP_ENV=production|staging`, `AUTH_MODE=jwks`, `SUPABASE_URL=https://gardheietftxyforposh.supabase.co`, `DB_DRIVER=postgres`, `STORAGE_DRIVER=gcs` + 3 bucket names,
   `CORS_ALLOWED_ORIGINS` (tabbyprep.in, www, web.app, run.app web URL, localhost), `WEB_REVALIDATE_URL=<run.app web URL>/api/revalidate/`,
   `WEB_BASE_URL=https://tabbyprep.in` (parent payment links), `FREE_FULL_PAPERS_PER_MONTH=2` (default). `BILLING_ALLOW_LIVE=true` is set
   automatically by the deploy script while live keys are stored (the API refuses live keys without it). Optional `REWARDED_ADS_ENABLED=true`.
3. **CPU allocation.** Default (throttled) CPU is fine: the server waits for each request's background work before releasing the response (`DEPLOYMENT_GCP.md`, hardening).
4. **Redeploy from `main`** (after migration 0026, done 2026-11-20) adds `/entitlements`, `/rewards/*`, `/admin/classify/*` and checkout verify.
   Checks: `GET /api/v1/billing/plans` returns 4 plans and `payments_enabled: true`; `GET /api/v1/entitlements` returns 200.
5. **Cold starts.** Scales to zero; the first request after idle takes about 2 s (precompiled `dist/server.mjs`). `--min-instances=1` removes it (small cost).
6. Budget alert ≈ ₹450 stays the safety net.

## 3. Web app on Cloud Run

Hosting decision (2026-11-16): Cloud Run, served through Firebase Hosting.
Full runbook: **`docs/DEPLOY_WEB_CLOUD_RUN.md`** (`Dockerfile.web`, `cloudbuild.web.yaml`, build-time `NEXT_PUBLIC_*` substitutions,
`REVALIDATE_SECRET` from Secret Manager). Build-time values: `NEXT_PUBLIC_DATA_SOURCE=api`, `NEXT_PUBLIC_API_BASE_URL`,
`NEXT_PUBLIC_AUTH_MODE=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`,
`NEXT_PUBLIC_ALLOW_INDEXING=false` (true only at launch), `NEXT_PUBLIC_AUTH_GOOGLE=on`, `NEXT_PUBLIC_AUTH_PASSWORD_RESET=on` (only after custom SMTP, §1.3; until then the login page links to Contact), ad settings in `docs/MONETIZATION_HANDOVER.md` §5.
Never set `DEV_TEST_JWT_SECRET` or `NEXT_PUBLIC_AUTH_MODE=dev` in a deployed build. After each web deploy, release Firebase Hosting
(`infra/gcp/firebase-hosting.sh deploy`) to clear its CDN.

## 4. Razorpay (owner: the user, **Live** since 2026-11-19)

1. Account activated (KYC done), website `https://tabbyprep.in/` approved. Live API keys generated; stored with
   `infra/gcp/set-razorpay-secrets.ps1` (run it yourself; values never in chat or git), then redeploy the API.
2. Webhooks are separate per mode. Both Test and Live have one at
   `https://projectx-api-989800061583.asia-south1.run.app/api/v1/billing/webhooks/razorpay` with `order.paid`, `payment.captured`,
   `payment.failed`, `refund.processed`; the Live one must use the secret stored in `razorpay-webhook-secret`.
3. Verified in Test mode (2026-11-19): purchase → webhook granted Plus; a duplicate `order.paid` was ignored. To do: one real ₹29
   Launch Pass purchase and refund in Live mode.
4. Back to Test mode: re-run the script with test keys and redeploy (or route traffic to revision `projectx-api-00013-qtl`).
5. Legal pages required by Razorpay are final (`src/lib/legal.ts`).

## 5. GitHub (owner: the user)

1. The `scraper` workflow runs on pushes to `scraper`. Its **daily schedule starts once `.github/workflows/scraper.yml` is on `main`** (merge the PR).
2. Optional ingest job (off by default): repo variables `PXW_INGEST_ENABLED=true`, `GCS_PROJECT`, `GCS_BUCKET_SOURCE_DOCS`, `GCS_BUCKET_PUBLIC_ASSETS`, `GCS_BUCKET_USER_UPLOADS`; secrets `PXW_DATABASE_URL` and `GCP_SA_KEY` (JSON key of a service account with objectAdmin on the buckets). It still refuses unapproved sources.

## 6. Credentials checklist

| Credential | Where it lives | Who |
|---|---|---|
| Supabase DB password / pooler URI | Secret Manager `database-url` | Team |
| Supabase publishable key | Cloud Build substitution for the web image (+ local `.env.local`, git-ignored) | Team |
| Signing / IP-hash / revalidate secrets (≥ 32 chars) | Secret Manager (API + web `REVALIDATE_SECRET`) | Team |
| Razorpay live key id / secret / webhook secret | Secret Manager `razorpay-key-id`, `razorpay-key-secret`, `razorpay-webhook-secret` | User (script) |
| GCP service-account key (optional ingest) | GitHub secret `GCP_SA_KEY` | Team |
| gcloud login on this workstation | `gcloud auth login` (works from PowerShell) | User |
