-- 0032: one-month study plans (2026-11-29).
-- Plans now come in three lengths: one week, two weeks and one month (30 days). 0024 allowed only 7 and 14 days.
-- Widening the check is additive: every existing row (7 or 14) still satisfies it, so it validates instantly.

alter table study_plans drop constraint if exists study_plans_days_check;
alter table study_plans
  add constraint study_plans_days_check check (days in (7, 14, 30));
