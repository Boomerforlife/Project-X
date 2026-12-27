-- 0040: Accelerated Learning. Predicted practice papers, recurring question patterns, and the sign-up declaration.
--
-- Additive: API builds from before it keep working while no PREDICTED paper exists. Load the predicted papers only AFTER
-- the API that knows `paper_only` is serving (an older API would list them among previous-year papers and in practice).
-- Rollback: delete the predicted papers' questions, solutions and exam_papers rows, then
--   drop table question_pattern_questions, question_patterns;
--   alter table questions drop column paper_only, drop column topic_label, drop column estimated_time_sec;
--   alter table exam_papers drop column kind, drop column access_tier, drop column summary;
--   alter table profiles drop column consent_basis, drop column terms_version, drop column terms_accepted_at;
--   and re-create app_private.questions_assign_family() from 0027.

-- ---- predicted papers -------------------------------------------------------------------------------------------------
alter table exam_papers
  add column kind text not null default 'PYQ' check (kind in ('PYQ', 'PREDICTED')),
  -- PREMIUM: starting a session needs Tabby Plus. Its questions must be PREMIUM too (checked by the loader).
  add column access_tier access_tier not null default 'FREE',
  add column summary text check (char_length(summary) <= 400);

alter table questions
  -- Belongs to its paper only: never in chapter practice, search, question pages, counts, diagnostics or plans.
  add column paper_only boolean not null default false,
  add column topic_label text check (char_length(topic_label) between 1 and 80),
  add column estimated_time_sec smallint check (estimated_time_sec between 10 and 1200);

-- Same as 0027, except that a question of a predicted paper is marked paper_only and never joins a problem family.
create or replace function app_private.questions_assign_family() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.paper_id is not null and exists (select 1 from public.exam_papers p where p.id = new.paper_id and p.kind = 'PREDICTED') then
    new.paper_only := true;
    new.family_id := null;
    return new;
  end if;
  if new.family_id is null and new.chapter_id is not null and new.subject_id is not null and new.origin <> 'PYQ' and not new.paper_only then
    new.family_id := app_private.family_for(new.exam_id, new.subject_id, new.chapter_id, new.question_text, new.difficulty);
  end if;
  return new;
end $$;
revoke all on function app_private.questions_assign_family() from public, anon, authenticated;

-- ---- recurring question patterns -----------------------------------------------------------------------------------------
-- A pattern is a problem type that keeps coming back in a chapter. Counts, years and sittings are never stored: they are
-- computed from the linked official past questions, so they cannot drift from the question bank.
create table question_patterns (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references chapters on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 120),
  asks text not null,
  concepts jsonb not null default '[]' check (jsonb_typeof(concepts) = 'array'),
  formulas jsonb not null default '[]' check (jsonb_typeof(formulas) = 'array'),
  approach jsonb not null default '[]' check (jsonb_typeof(approach) = 'array'),
  traps jsonb not null default '[]' check (jsonb_typeof(traps) = 'array'),
  access_tier access_tier not null default 'PREMIUM',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index question_patterns_chapter_idx on question_patterns (chapter_id);
create trigger question_patterns_updated_at before update on question_patterns
  for each row execute function app_private.set_updated_at();

create table question_pattern_questions (
  -- One question, one pattern: a count never includes the same question twice.
  question_id uuid primary key references questions on delete cascade,
  pattern_id uuid not null references question_patterns on delete cascade,
  is_representative boolean not null default false
);
create index question_pattern_questions_pattern_idx on question_pattern_questions (pattern_id);

alter table question_patterns enable row level security;
alter table question_pattern_questions enable row level security;
revoke all on question_patterns, question_pattern_questions from anon, authenticated;

-- ---- sign-up declaration ---------------------------------------------------------------------------------------------------
-- What the student declared when they finished onboarding: 18 or over, or under 18 with a parent's or guardian's agreement,
-- and which version of the Terms and Privacy Policy they accepted. A self-declaration, NOT verifiable parental consent.
alter table profiles
  add column consent_basis text check (consent_basis in ('ADULT', 'GUARDIAN')),
  add column terms_version text check (char_length(terms_version) <= 20),
  add column terms_accepted_at timestamptz;
grant update (consent_basis, terms_version, terms_accepted_at) on profiles to authenticated;
