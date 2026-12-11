-- 0037: Referrals ("invite a friend, you both get Tabby Plus days").
-- Separate module, same pattern as billing (0018): written only by the API with the service role, RLS on, no client grants.
--
-- Rules encoded here (the rest live in apps/api/src/referrals/service.ts and its config):
--   * Every student has at most one referral code; a code is short, upper-case and unambiguous.
--   * An account can be referred at most once, ever (unique referee_id), and only while it is new (API rule).
--   * One normalised email can be a referee once (unique referee_email_norm): blocks Gmail dot / "+tag" farming.
--   * Rewards are ordinary billing_entitlements rows with source REFERRAL, so they stack after any paid pass and can be
--     revoked with the existing revoke logic. A referral row points at the entitlements it created.
--   * No cron: a pending referral is checked when either student opens their referral status (or an admin runs a sweep).

alter type billing_entitlement_source add value if not exists 'REFERRAL';

create table referral_codes (
  user_id uuid primary key references auth.users on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6,12}$'),
  created_at timestamptz not null default now()
);

create table referrals (
  id uuid primary key default gen_random_uuid(),
  -- Kept (set null) if the referrer deletes their account, so the referee still cannot be referred a second time.
  referrer_id uuid references auth.users on delete set null,
  referee_id uuid not null unique references auth.users on delete cascade,
  code text not null,
  referee_email_norm text,
  status text not null default 'PENDING' check (status in ('PENDING', 'QUALIFIED', 'REJECTED')),
  -- What the referrer got when the friend qualified: GRANTED, or CAPPED when the referrer was over the monthly/yearly cap.
  referrer_reward text check (referrer_reward in ('GRANTED', 'CAPPED')),
  referrer_entitlement_id uuid references billing_entitlements on delete set null,
  referee_entitlement_id uuid references billing_entitlements on delete set null,
  created_at timestamptz not null default now(),
  qualified_at timestamptz,
  rejected_at timestamptz,
  reject_reason text check (char_length(reject_reason) <= 200),
  -- A qualified referral that an admin later rejects keeps its qualified_at (history), so only one direction is checked.
  check (status <> 'QUALIFIED' or qualified_at is not null),
  check ((status = 'REJECTED') = (rejected_at is not null))
);
create unique index referrals_referee_email_uidx on referrals (referee_email_norm) where referee_email_norm is not null;
create index referrals_referrer_idx on referrals (referrer_id, created_at desc);
create index referrals_pending_idx on referrals (created_at) where status = 'PENDING';

do $$
declare t text;
begin
  foreach t in array array['referral_codes', 'referrals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
