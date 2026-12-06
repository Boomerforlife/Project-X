-- 0033: NEET Section B ("attempt any 10 of 15") in full-paper sessions.
--
-- exam_papers.counted_blocks: ranges of printed question numbers in which only the first `count` ATTEMPTED questions
-- (in question order) count towards a PYQ_PAPER session's score, as NTA evaluates them ("if more than ten are attempted,
-- the first ten attempted are evaluated"). Example (NEET 2021-2024, 200 questions):
--   [{"from":36,"to":50,"count":10},{"from":86,"to":100,"count":10},{"from":136,"to":150,"count":10},{"from":186,"to":200,"count":10}]
-- null = every attempt counts. Works together with numerical_counted_per_subject (0029): a question must pass both rules.
-- Ranges use the printed question number, not the subject: our Botany/Zoology subject follows the chapter, while NTA's
-- Section B is a block of the printed paper. Per-question scores are unchanged.

alter table public.exam_papers
  add column if not exists counted_blocks jsonb check (counted_blocks is null or jsonb_typeof(counted_blocks) = 'array');

update public.exam_papers p
   set counted_blocks = '[{"from":36,"to":50,"count":10},{"from":86,"to":100,"count":10},{"from":136,"to":150,"count":10},{"from":186,"to":200,"count":10}]'::jsonb
 where p.slug in ('neet-ug-2021-code-n2', 'neet-ug-2022-code-s3', 'neet-ug-2023-code-e2', 'neet-ug-2024-code-q1',
                  'neet-ug-2024-code-s4', 'neet-ug-2024-code-r3')
   and p.counted_blocks is null;

-- Replaces 0029's function: same trigger, both rules.
create or replace function app_private.attempts_zz_paper_score() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_cap smallint;
  v_blocks jsonb;
begin
  if new.session_id is null then return null; end if;
  select p.numerical_counted_per_subject, p.counted_blocks into v_cap, v_blocks
    from public.practice_sessions s join public.exam_papers p on p.id = s.paper_id
   where s.id = new.session_id and s.mode = 'PYQ_PAPER';
  if v_cap is null and v_blocks is null then return null; end if;
  update public.practice_sessions ps
     set score = (
       select coalesce(sum(x.score) filter (where (v_cap is null or x.question_type <> 'NUMERICAL' or x.rn <= v_cap)
                                              and (x.blk is null or x.brn <= x.bcount)), 0)
         from (select a.score, q.question_type,
                      row_number() over (partition by q.subject_id, q.question_type = 'NUMERICAL'
                                         order by a.score desc, a.submitted_at, a.id) as rn,
                      b.ord as blk,
                      b.cnt as bcount,
                      row_number() over (partition by b.ord
                                         order by case when q.question_number ~ '^[0-9]+$' then q.question_number::int end,
                                                  a.submitted_at, a.id) as brn
                 from public.attempts a
                 join public.questions q on q.id = a.question_id
                 left join lateral (
                   select e.ord, (e.value ->> 'count')::int as cnt
                     from jsonb_array_elements(coalesce(v_blocks, '[]'::jsonb)) with ordinality as e(value, ord)
                    where q.question_number ~ '^[0-9]+$'
                      and q.question_number::int between (e.value ->> 'from')::int and (e.value ->> 'to')::int
                    limit 1) b on true
                where a.session_id = new.session_id) x)
   where ps.id = new.session_id;
  return null;
end $$;
revoke all on function app_private.attempts_zz_paper_score() from public, anon, authenticated;
