# Data requests: access, correction, deletion (operator runbook)

Students (or a parent or guardian) write to hello@tabbyprep.in. There is no self-serve deletion. Targets shown on the
site: acknowledge within 48 hours, resolve within 15 days (grievances); delete accounts within 30 days.

## 1. Check who is asking

- Prefer a mail from the account's own address. Otherwise reply to the account address and wait for confirmation.
- Parent or guardian: ask for the child's account email and their relationship. Ask only for what you need.
- Keep a private request log (date received, type, date closed). Never keep it in this repository.
- Find the user id: Supabase dashboard, Authentication, Users (`auth.users.id`).

## 2. Where user data lives

| Table | Link | On deleting the auth user |
|---|---|---|
| auth.users (email, sign-in metadata: name, photo link) | `id` | deleted |
| profiles (name, timezone, goals, leaderboard alias, accepted Terms version and time) | `id` | cascade |
| user_roles, user_exam_preferences, user_exam_subjects | `user_id` | cascade |
| practice_sessions, attempts, bookmarks, mistakes | `user_id` | cascade |
| daily_activity, streaks, user_chapter_stats, goals, user_family_status | `user_id` | cascade |
| study_plans | `user_id` | cascade |
| xp_events, user_xp, user_xp_weekly | `user_id` | cascade |
| ad_reward_claims | `user_id` | cascade |
| referral_codes | `user_id` | cascade |
| referrals (holds `referee_email_norm`) | `referee_id` | cascade |
| referrals | `referrer_id` | kept, id set to null |
| billing_payment_links, billing_entitlements, billing_promo_redemptions, billing_full_paper_usage | `user_id` | cascade |
| billing_orders | `user_id` | **kept**, id set to null (accounting record) |
| billing_events (webhook record, no user id; match by order or payment id) | | kept |
| doubts (also question reports; `body`, `ip_hash`) | `user_id` | **kept**, id set to null: delete by hand first |
| user_uploads | `user_id` | row cascades; **the file in Cloud Storage does not** |
| audit_log (`actor_id`, `ip_hash`, `details`) | `actor_id` | **kept**: append-only |

Staff accounts can also appear in content tables (`created_by`, `reviewed_by`, `review_events`). `review_events` is
append-only, so deleting a staff account needs a separate decision.

Before acting, check for new tables: search `supabase/migrations` for `user_id` and `references auth.users`.

## 3. Access

Export the rows above for the user id (read-only queries), plus uploaded files. Do not include other people's data (for
referrals, give the student's own side only). List the providers from the Privacy Policy. Send only to the verified
address.

## 4. Correction

Name, goals and exam choices can be changed by the student in the app. Anything else: fix the single row by hand and
note it in the request log.

## 5. Deletion (within 30 days)

1. Record the order ids and receipts if the account has purchases (they are kept for accounting). Settle any refund
   first.
2. Files: list `r2_key` from `user_uploads` for the user, then delete those objects (all under `u/<user id>/`) from the
   bucket named in `GCS_BUCKET_USER_UPLOADS`. Check for old object versions or soft delete on the bucket.
3. `delete from public.doubts where user_id = '<user id>';` (guest reports have no user id; delete them only if the
   requester identifies them).
4. Delete the user in Supabase (Authentication, Users, Delete). This runs the cascades above.
5. Verify: no rows left for the id in the cascade tables.
6. Reply: account deleted; payment and tax records, security and audit records, and backups can remain longer. Also
   delete or archive their support mail when it is no longer needed.

Backups expire on the provider's schedule. If a backup is ever restored, repeat the deletions in the request log.

## 6. One-off: trim old payment webhook records

Older `billing_events.payload` rows hold the full webhook. This trims them to the fields `redactRazorpayEvent`
(`apps/api/src/billing/service.ts`) keeps today. Owners run it, once, on production, after the API with that function is
deployed. Keep the key list in step with `KEPT_FIELDS`.

```sql
begin;

create function pg_temp.redact(ev jsonb) returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'event', ev -> 'event',
    'created_at', ev -> 'created_at',
    'payload', coalesce((
      select jsonb_object_agg(p.key, jsonb_build_object('entity', coalesce((
               select jsonb_object_agg(f.key, f.value)
                 from jsonb_each(p.value -> 'entity') f
                where f.key in ('id','entity','amount','currency','status','order_id','payment_id','payment_link_id',
                                'captured','amount_refunded','refund_status','error_code','error_reason','created_at')
             ), '{}'::jsonb)))
        from jsonb_each(case when jsonb_typeof(ev -> 'payload') = 'object' then ev -> 'payload' else '{}'::jsonb end) p
       where jsonb_typeof(p.value -> 'entity') = 'object'
    ), '{}'::jsonb));
$$;

-- Preview first.
select count(*) as rows_to_change from public.billing_events where payload is distinct from pg_temp.redact(payload);
select id, type, payload as before, pg_temp.redact(payload) as after
  from public.billing_events where payload is distinct from pg_temp.redact(payload) limit 5;

-- Only after the preview looks right:
update public.billing_events set payload = pg_temp.redact(payload) where payload is distinct from pg_temp.redact(payload);

-- Check the row count matches, then: commit;   (anything unexpected: rollback;)
```
