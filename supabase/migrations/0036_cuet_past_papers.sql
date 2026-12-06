-- 0036: full CUET UG previous-year papers, the JEE way (0028, 0029). Additive; changes no existing question rows.
--
-- CUET papers come from NTA's response-sheet layout with NTA's own final keys, but no unit is printed on a question.
-- Until a person (or a confident rule) sets its unit, a CUET PYQ is published for its full paper only: each CUET
-- subject gets one hidden chapter, "Not yet tagged" (is_active = false), exactly like the JEE Main subjects in 0028.
-- The publication guard (chapter required) is unchanged; inactive chapters stay out of every public list, count,
-- search and non-paper practice set.

insert into public.chapters (subject_id, slug, segment, name, unit_number, class_level, description, is_active, sort_order)
select s.id, s.slug || '-not-yet-tagged', 'not-yet-tagged', 'Not yet tagged', null, null,
       'Previous-year questions published for full papers only, until a person sets their unit.', false, 999
  from public.subjects s
  join public.exams e on e.id = s.exam_id
 where e.slug = 'cuet-ug'
on conflict (slug) do nothing;

-- Marks of a past-paper question follow its exam's published pattern (exam_test_configs, 0034). Promotion inserts
-- questions with the column defaults (+4/-1, JEE Main); a CUET UG paper is +5/-1. On insert of a PYQ that belongs to a
-- paper, the pattern for its subject (else the exam-wide one) of the same year is used, else the exam's latest pattern.
-- Exams without a configured pattern (JEE Main, JEE Advanced, NEET) are untouched. The per-paper numerical rule (0029,
-- trigger questions_paper_marking) runs after this one, so a paper's own rule still wins.
create or replace function app_private.questions_exam_pattern_marking() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c public.exam_test_configs;
begin
  if new.origin = 'PYQ' and new.paper_id is not null then
    select t.* into c from public.exam_test_configs t
     where t.exam_id = new.exam_id and t.is_active and (t.subject_id = new.subject_id or t.subject_id is null)
     order by (t.year = new.year) desc, (t.subject_id is not null) desc, t.year desc
     limit 1;
    if found then
      new.marks := c.marks_correct;
      new.negative_marks := c.marks_wrong;
    end if;
  end if;
  return new;
end $$;
revoke all on function app_private.questions_exam_pattern_marking() from public, anon, authenticated;
drop trigger if exists questions_exam_pattern_marking on public.questions;
create trigger questions_exam_pattern_marking
  before insert on public.questions
  for each row execute function app_private.questions_exam_pattern_marking();

-- How many questions the exam body set in a paper, from its official answer key (null = not recorded). A paper is
-- offered as a full paper only when at least 90% of these are published, so a source copy that lost pages is never
-- presented as complete (the API's complete-paper rule otherwise only compares a paper with itself).
alter table public.exam_papers
  add column if not exists expected_questions smallint check (expected_questions is null or expected_questions between 1 and 1000);
comment on column public.exam_papers.expected_questions is
  'Questions in the paper per the exam body''s official key; full-paper listing needs 90% of them published.';
