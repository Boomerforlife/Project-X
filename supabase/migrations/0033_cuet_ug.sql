-- 0033: CUET UG on the shared exam engine (additive; nothing existing changes behaviour).
--
--  1. subjects.code: the PCMB-only CHECK becomes a format check, so an exam can have its own subjects (CUET has 37
--     test papers). Existing rows already satisfy it. Subjects gain the exam body's paper code and a category.
--  2. syllabus_versions: every imported syllabus is a versioned, sourced snapshot. A subject points at its current one.
--     `official_year` is the year of the exam body's document; `target_year` the exam students are preparing for. When
--     target_year > official_year the syllabus is a provisional baseline (e.g. CUET UG 2027 before NTA publishes it).
--  3. exam_test_configs: the official test pattern per exam (optionally per subject) as data, so a pattern change is a
--     new row, not a code change. Question marks are copied onto each question at import (grading stays per question).
--  4. mock_tests (+ questions): subject mock tests composed from published questions. A mock session is an ordinary
--     practice session (mode MIXED) carrying mock_test_id, so the existing attempt triggers grade and score it.
--  5. user_exam_subjects: the subjects a student is preparing for within an exam (CUET subject selection).
--  6. product_family on exams, billing plans and entitlements (default STUDENT). Tabby Plus is the student family pass
--     (JEE, NEET, CUET). A future professional exam gets its own family, so neither pass unlocks the other.
--     Every existing row is STUDENT, so access is unchanged.
-- New tables follow 0012: RLS on, no client grants (the API uses the service role).

-- ---- 1. subjects ---------------------------------------------------------------------------------------------------
alter table public.subjects drop constraint if exists subjects_code_check;
alter table public.subjects add constraint subjects_code_format check (code ~ '^[A-Z][A-Z0-9_]{1,31}$');
alter table public.subjects
  add column if not exists official_code text check (official_code ~ '^[0-9]{3}$'),
  add column if not exists category text check (category in ('LANGUAGE', 'DOMAIN', 'GENERAL')),
  add column if not exists description text check (length(description) <= 2000);

-- ---- 6. product families -------------------------------------------------------------------------------------------
alter table public.exams
  add column if not exists product_family text not null default 'STUDENT' check (product_family in ('STUDENT', 'PROFESSIONAL'));
alter table public.billing_plans
  add column if not exists product_family text not null default 'STUDENT' check (product_family in ('STUDENT', 'PROFESSIONAL'));
alter table public.billing_entitlements
  add column if not exists product_family text not null default 'STUDENT' check (product_family in ('STUDENT', 'PROFESSIONAL'));

-- Tabby Plus = the student family pass. Same result as before for every existing row (all STUDENT).
create or replace function app_private.plus_until(p_user uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select max(e.ends_at) from public.billing_entitlements e
   where e.user_id = p_user and e.revoked_at is null and e.product_family = 'STUDENT'
$$;
revoke all on function app_private.plus_until(uuid) from public, anon, authenticated;

-- ---- 2. syllabus versions ------------------------------------------------------------------------------------------
create table public.syllabus_versions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams,
  subject_id uuid not null references public.subjects,
  label text not null check (label ~ '^[A-Z0-9][A-Z0-9-]{2,40}$'),
  official_year smallint not null check (official_year between 2000 and 2100),
  target_year smallint not null check (target_year between 2000 and 2100),
  is_provisional boolean generated always as (target_year > official_year) stored,
  source_url text check (source_url ~ '^https://'),
  source_title text check (length(source_title) <= 300),
  verified boolean not null default false,
  notes text check (length(notes) <= 4000),
  units jsonb not null check (jsonb_typeof(units) = 'array'),
  imported_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  unique (subject_id, label),
  constraint syllabus_versions_years check (target_year >= official_year)
);
create index syllabus_versions_exam_idx on public.syllabus_versions (exam_id, subject_id);
alter table public.syllabus_versions enable row level security;
revoke all on public.syllabus_versions from anon, authenticated;

alter table public.subjects add column if not exists current_syllabus_id uuid references public.syllabus_versions on delete set null;

-- ---- 3. test configuration -----------------------------------------------------------------------------------------
create table public.exam_test_configs (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams,
  subject_id uuid references public.subjects,           -- null = the exam-wide default
  year smallint not null check (year between 2000 and 2100),
  label text not null check (length(label) between 1 and 120),
  questions_per_test smallint not null check (questions_per_test between 1 and 300),
  questions_to_attempt smallint check (questions_to_attempt between 1 and 300),
  duration_min smallint not null check (duration_min between 1 and 360),
  marks_correct numeric(5,2) not null check (marks_correct > 0),
  marks_wrong numeric(5,2) not null check (marks_wrong >= 0),   -- deducted, stored positive (as questions.negative_marks)
  max_subjects smallint check (max_subjects between 1 and 20),
  instructions jsonb not null default '[]' check (jsonb_typeof(instructions) = 'array'),
  source_url text check (source_url ~ '^https://'),
  verified boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (exam_id, subject_id, year)
);
create trigger exam_test_configs_set_updated_at before update on public.exam_test_configs
  for each row execute function app_private.set_updated_at();
alter table public.exam_test_configs enable row level security;
revoke all on public.exam_test_configs from anon, authenticated;

-- ---- 4. mock tests -------------------------------------------------------------------------------------------------
create table public.mock_tests (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams,
  subject_id uuid not null references public.subjects,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  title text not null check (length(title) between 3 and 160),
  description text check (length(description) <= 2000),
  duration_min smallint not null check (duration_min between 1 and 360),
  marks_correct numeric(5,2) not null check (marks_correct > 0),
  marks_wrong numeric(5,2) not null check (marks_wrong >= 0),
  instructions jsonb not null default '[]' check (jsonb_typeof(instructions) = 'array'),
  access_tier public.access_tier not null default 'FREE',
  publication_status public.publication_status not null default 'DRAFT',
  syllabus_version_id uuid references public.syllabus_versions on delete set null,
  sort_order int not null default 0,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index mock_tests_exam_subject_idx on public.mock_tests (exam_id, subject_id, publication_status);
create trigger mock_tests_set_updated_at before update on public.mock_tests
  for each row execute function app_private.set_updated_at();

create table public.mock_test_questions (
  mock_test_id uuid not null references public.mock_tests on delete cascade,
  position smallint not null check (position between 1 and 300),
  question_id uuid not null references public.questions,
  primary key (mock_test_id, position),
  unique (mock_test_id, question_id)
);
create index mock_test_questions_question_idx on public.mock_test_questions (question_id);

alter table public.mock_tests enable row level security;
alter table public.mock_test_questions enable row level security;
revoke all on public.mock_tests, public.mock_test_questions from anon, authenticated;

-- A mock's questions must be its own exam and subject.
create or replace function app_private.mock_test_questions_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m public.mock_tests; q record;
begin
  select * into m from public.mock_tests where id = new.mock_test_id;
  select exam_id, subject_id into q from public.questions where id = new.question_id;
  if q.exam_id is distinct from m.exam_id or q.subject_id is distinct from m.subject_id then
    raise exception 'MOCK_QUESTION_MISMATCH: question % is not in the mock''s exam and subject', new.question_id;
  end if;
  if m.publication_status = 'PUBLISHED' then
    raise exception 'MOCK_PUBLISHED: unpublish the mock before changing its questions';
  end if;
  return new;
end $$;
revoke all on function app_private.mock_test_questions_check() from public, anon, authenticated;
create trigger mock_test_questions_check before insert or update on public.mock_test_questions
  for each row execute function app_private.mock_test_questions_check();

-- A mock is published only with at least one question and every question PUBLISHED with an answer key.
create or replace function app_private.mock_tests_publication_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n int; bad int;
begin
  if new.publication_status <> 'PUBLISHED' then
    new.published_at := null;
    return new;
  end if;
  select count(*), count(*) filter (where q.publication_status <> 'PUBLISHED' or q.answer_key is null)
    into n, bad
    from public.mock_test_questions mq join public.questions q on q.id = mq.question_id
   where mq.mock_test_id = new.id;
  if n = 0 then raise exception 'PUBLISH_REQUIREMENTS_NOT_MET: mock test has no questions'; end if;
  if bad > 0 then raise exception 'PUBLISH_REQUIREMENTS_NOT_MET: % question(s) are not published', bad; end if;
  if tg_op = 'INSERT' or old.publication_status <> 'PUBLISHED' then new.published_at := now(); end if;
  return new;
end $$;
revoke all on function app_private.mock_tests_publication_guard() from public, anon, authenticated;
create trigger mock_tests_publication_guard before insert or update on public.mock_tests
  for each row execute function app_private.mock_tests_publication_guard();

-- Unpublishing or archiving a question takes down every published mock that contains it (never a mock with holes).
create or replace function app_private.questions_unpublish_mocks() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.publication_status = 'PUBLISHED' and new.publication_status <> 'PUBLISHED' then
    update public.mock_tests m set publication_status = 'DRAFT'
     where m.publication_status = 'PUBLISHED'
       and exists (select 1 from public.mock_test_questions mq where mq.mock_test_id = m.id and mq.question_id = new.id);
  end if;
  return null;
end $$;
revoke all on function app_private.questions_unpublish_mocks() from public, anon, authenticated;
create trigger questions_unpublish_mocks after update of publication_status on public.questions
  for each row execute function app_private.questions_unpublish_mocks();

alter table public.practice_sessions add column if not exists mock_test_id uuid references public.mock_tests;
create index if not exists practice_sessions_mock_idx on public.practice_sessions (mock_test_id) where mock_test_id is not null;

-- ---- 5. subject selection ------------------------------------------------------------------------------------------
create table public.user_exam_subjects (
  user_id uuid not null references auth.users on delete cascade,
  exam_id uuid not null references public.exams,
  subject_id uuid not null references public.subjects,
  created_at timestamptz not null default now(),
  primary key (user_id, subject_id)
);
create index user_exam_subjects_exam_idx on public.user_exam_subjects (exam_id, subject_id);
alter table public.user_exam_subjects enable row level security;
revoke all on public.user_exam_subjects from anon, authenticated;

create or replace function app_private.user_exam_subjects_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.subjects s where s.id = new.subject_id and s.exam_id = new.exam_id) then
    raise exception 'SUBJECT_EXAM_MISMATCH';
  end if;
  return new;
end $$;
revoke all on function app_private.user_exam_subjects_check() from public, anon, authenticated;
create trigger user_exam_subjects_check before insert or update on public.user_exam_subjects
  for each row execute function app_private.user_exam_subjects_check();

-- ---- CUET UG exam row ----------------------------------------------------------------------------------------------
-- Active so its pages and practice work; the web lists only exams it knows, so JEE/NEET screens are unaffected.
insert into public.exams (code, slug, name, short_name, description, is_active, sort_order, product_family) values
  ('CUET_UG', 'cuet-ug', 'CUET UG', 'CUET UG',
   'Common University Entrance Test (UG), conducted by the National Testing Agency for undergraduate admission to participating universities.',
   true, 4, 'STUDENT')
on conflict (slug) do update
  set name = excluded.name, short_name = excluded.short_name, description = excluded.description,
      product_family = excluded.product_family;
