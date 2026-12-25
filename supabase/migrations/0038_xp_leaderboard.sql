-- 0038: Server-side XP, the leaderboard, and "seen this release" on the profile.
--
-- Until now XP was worked out in the browser from daily totals (10 per correct answer, 2 per wrong one), so repeating the
-- same question earned it again and old practice dropped out of the total. From here the database awards it, once.
--
--   xp_events       what was earned, one row per award. The primary key is the idempotency rule: a question can pay each
--                   kind once per student, a day's goal once, a paper once.
--   user_xp         running total per student (all-time board, levels).
--   user_xp_weekly  running total per student and week, Monday to Sunday IST (weekly board).
--
-- The rules are mirrored in packages/contracts/src/domain/xp.ts (what the API and the web say about XP);
-- supabase/tests/xp.test.ts fails if the two disagree.
--   CORRECT   +10  first answer to a question, and it is right
--   ATTEMPT   +2   first answer to a question, and it is wrong
--   FIXED     +15  right on a question whose last answer was wrong on an earlier day
--   GOAL_DAY  +20  ten XP-earning answers in one day
--   PAPER     +50  a full paper finished with at least half of it answered, once per paper
--   OPENING        what the student already had when this went live
-- Not paid: repeats, answers given in under 4 seconds, and question XP past 1,500 in a day.
-- Days and weeks are IST for everyone: a profile's timezone is editable, so it must not decide a ranking.
--
-- Rollback: drop trigger attempts_xp on attempts; drop trigger practice_sessions_xp on practice_sessions;
-- drop table xp_events, user_xp, user_xp_weekly; drop the app_private.xp_* functions;
-- alter table profiles drop column leaderboard_visibility, drop column last_seen_release.
-- No existing column or row is changed.

create table xp_events (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('CORRECT', 'ATTEMPT', 'FIXED', 'GOAL_DAY', 'PAPER', 'OPENING')),
  -- question id, IST date, paper id, or 'opening'
  ref text not null,
  xp int not null check (xp > 0),
  day date not null,
  attempt_id uuid,
  session_id uuid,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);
create index xp_events_user_day_idx on xp_events (user_id, day);
create index xp_events_attempt_idx on xp_events (attempt_id) where attempt_id is not null;
create index xp_events_session_idx on xp_events (session_id) where session_id is not null;

create table user_xp (
  user_id uuid primary key references auth.users on delete cascade,
  total_xp int not null default 0 check (total_xp >= 0),
  -- When the current total was reached: earlier wins the display order inside a tie.
  reached_at timestamptz not null default now()
);
create index user_xp_rank_idx on user_xp (total_xp desc, reached_at, user_id);

create table user_xp_weekly (
  week_start date not null,
  user_id uuid not null references auth.users on delete cascade,
  xp int not null default 0 check (xp >= 0),
  reached_at timestamptz not null default now(),
  primary key (week_start, user_id)
);
create index user_xp_weekly_rank_idx on user_xp_weekly (week_start, xp desc, reached_at, user_id);
create index user_xp_weekly_user_idx on user_xp_weekly (user_id);

-- ALIAS: ranked under a made-up name (the default: many students are minors and display names are often full names).
-- NAME: first name and last initial. HIDDEN: not on the board at all.
alter table profiles
  add column leaderboard_visibility text not null default 'ALIAS' check (leaderboard_visibility in ('ALIAS', 'NAME', 'HIDDEN')),
  add column last_seen_release text check (length(last_seen_release) <= 40);
grant update (leaderboard_visibility, last_seen_release) on profiles to authenticated;

do $$
declare t text;
begin
  foreach t in array array['xp_events', 'user_xp', 'user_xp_weekly'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Writes one award and moves both running totals. False when this award was already made.
create or replace function app_private.xp_award(p_user uuid, p_kind text, p_ref text, p_xp int, p_at timestamptz, p_attempt uuid, p_session uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (p_at at time zone 'Asia/Kolkata')::date;
begin
  insert into public.xp_events (user_id, kind, ref, xp, day, attempt_id, session_id, created_at)
  values (p_user, p_kind, p_ref, p_xp, v_day, p_attempt, p_session, p_at)
  on conflict do nothing;
  if not found then return false; end if;

  insert into public.user_xp (user_id, total_xp, reached_at) values (p_user, p_xp, p_at)
  on conflict (user_id) do update
    set total_xp = public.user_xp.total_xp + excluded.total_xp,
        reached_at = greatest(public.user_xp.reached_at, excluded.reached_at);
  insert into public.user_xp_weekly (week_start, user_id, xp, reached_at)
  values (date_trunc('week', v_day::timestamp)::date, p_user, p_xp, p_at)
  on conflict (week_start, user_id) do update
    set xp = public.user_xp_weekly.xp + excluded.xp,
        reached_at = greatest(public.user_xp_weekly.reached_at, excluded.reached_at);
  return true;
end $$;

create or replace function app_private.xp_on_attempt() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (new.submitted_at at time zone 'Asia/Kolkata')::date;
  v_seen boolean;
  v_solved boolean;
  v_last timestamptz;
  v_kind text;
  v_xp int;
  v_today_xp int;
  v_today_n int;
begin
  if new.time_spent_ms is not null and new.time_spent_ms < 4000 then return null; end if;

  -- One award at a time per student, so two answers sent together cannot both be "the first".
  insert into public.user_xp (user_id, reached_at) values (new.user_id, new.submitted_at) on conflict (user_id) do nothing;
  perform 1 from public.user_xp x where x.user_id = new.user_id for update;

  select count(*) > 0, coalesce(bool_or(a.is_correct), false), max(a.submitted_at)
    into v_seen, v_solved, v_last
    from public.attempts a
   where a.user_id = new.user_id and a.question_id = new.question_id and a.id <> new.id;

  if not v_seen then
    if new.is_correct then v_kind := 'CORRECT'; v_xp := 10; else v_kind := 'ATTEMPT'; v_xp := 2; end if;
  elsif new.is_correct and not v_solved and (v_last at time zone 'Asia/Kolkata')::date < v_day then
    v_kind := 'FIXED'; v_xp := 15;
  else
    return null;
  end if;

  select coalesce(sum(e.xp), 0), count(*) into v_today_xp, v_today_n
    from public.xp_events e
   where e.user_id = new.user_id and e.day = v_day and e.kind in ('CORRECT', 'ATTEMPT', 'FIXED');
  if v_today_xp + v_xp > 1500 then return null; end if;

  if app_private.xp_award(new.user_id, v_kind, new.question_id::text, v_xp, new.submitted_at, new.id, new.session_id) and v_today_n + 1 >= 10 then
    perform app_private.xp_award(new.user_id, 'GOAL_DAY', v_day::text, 20, new.submitted_at, new.id, new.session_id);
  end if;
  return null;
exception when others then
  -- XP must never cost a student their answer.
  raise warning 'xp_on_attempt failed for attempt %: %', new.id, sqlerrm;
  return null;
end $$;

create or replace function app_private.xp_on_session() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.attempted_count * 2 >= cardinality(new.question_ids) then
    perform app_private.xp_award(new.user_id, 'PAPER', new.paper_id::text, 50, coalesce(new.completed_at, now()), null, new.id);
  end if;
  return null;
exception when others then
  raise warning 'xp_on_session failed for session %: %', new.id, sqlerrm;
  return null;
end $$;

revoke all on function app_private.xp_award(uuid, text, text, int, timestamptz, uuid, uuid) from public, anon, authenticated;
revoke all on function app_private.xp_on_attempt() from public, anon, authenticated;
revoke all on function app_private.xp_on_session() from public, anon, authenticated;

-- Opening balances: exactly what the app has been showing (10 per correct, 2 per wrong), over all recorded practice.
insert into xp_events (user_id, kind, ref, xp, day)
select d.user_id, 'OPENING', 'opening', sum(10 * d.correct_count + 2 * (d.attempts_count - d.correct_count))::int, (now() at time zone 'Asia/Kolkata')::date
  from daily_activity d
 group by d.user_id
having sum(10 * d.correct_count + 2 * (d.attempts_count - d.correct_count)) > 0;

insert into user_xp (user_id, total_xp, reached_at)
select e.user_id, e.xp, coalesce((select max(d.last_attempt_at) from daily_activity d where d.user_id = e.user_id), now())
  from xp_events e where e.kind = 'OPENING';

-- This week's practice so far counts on the first weekly board, by the same formula.
insert into user_xp_weekly (week_start, user_id, xp, reached_at)
select date_trunc('week', now() at time zone 'Asia/Kolkata')::date, a.user_id,
       sum(case when a.is_correct then 10 else 2 end)::int, max(a.submitted_at)
  from attempts a
 where a.submitted_at >= (date_trunc('week', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')
 group by a.user_id;

-- Triggers fire in name order: after attempts_after_insert (counters, session completion), before attempts_zz_paper_score.
create trigger attempts_xp
  after insert on attempts
  for each row execute function app_private.xp_on_attempt();

create trigger practice_sessions_xp
  after update of status on practice_sessions
  for each row
  when (new.status = 'COMPLETED' and old.status is distinct from new.status and new.mode = 'PYQ_PAPER' and new.paper_id is not null)
  execute function app_private.xp_on_session();
