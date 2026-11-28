# Marketing automation plan (Instagram Reels + YouTube Shorts)

Status: reel production is built (`marketing/reels`). Publishing/scheduling is a plan only; it needs credentials from the owner.

## Flow
`pick question -> script (LLM draft) -> HUMAN APPROVAL -> render -> manifest.json (status: ready) -> scheduler -> publish -> record post IDs/metrics`

1. **Picker** (SQL, read-only): next PUBLISHED, verified, indexable PYQ not in `reel_log`, rotating subject/exam. Keep the log in a small table or a JSON file in the repo/GCS.
2. **Script draft**: Claude API fills the spec JSON; the human reviews every script and answer derivation before render (educational accuracy gate; never auto-publish unreviewed math).
3. **Render**: `build-reel.mjs` on Cloud Run Job (Chromium + Node + Python image) or locally; upload MP4 + cover to a GCS bucket with a public/signed URL.
4. **Scheduler**: Cloud Scheduler (daily) -> Cloud Run job that picks `manifest.json` files with `status: approved` and `publishAt` due.
5. **Publish**: 
   - **YouTube**: Data API v3 `videos.insert` with `status.privacyStatus=private` + `status.publishAt` (native scheduling); vertical <=3 min is treated as a Short. Gotchas: ~1600 quota units per upload (10k/day default); API projects created after 2020 that are not audited force uploads to private until an audit passes.
   - **Instagram**: Graph API Content Publishing (`POST /{ig-user-id}/media` with `media_type=REELS`, `video_url`, `caption`; then `/media_publish`). Needs a Business/Creator account linked to a Facebook Page, a Meta app with `instagram_content_publish`, and a publicly fetchable `video_url`. It has no native scheduling for Reels, so our scheduler fires at the post time. Captions can't hold clickable links (use "link in bio" + Story link sticker; Stories link stickers can't be set via API, so that step stays manual).
6. **Feedback loop** (later): pull insights, record which hooks perform, feed the picker.

## Credentials needed later (store in Secret Manager, never in the repo)
- Instagram: IG user ID, long-lived access token, Meta app ID/secret.
- YouTube: Google Cloud OAuth client + refresh token for the channel.

## Open decisions
- Posting cadence and times (IST evening slots usually work for students; test).
- Voice licensing (edge-tts is unofficial; consider a commercial TTS before scale) and Remotion company license.
- Whether tabbyprep.in public pages are live before the first post (they were not reachable from the dev machine on 2026-11-21).
