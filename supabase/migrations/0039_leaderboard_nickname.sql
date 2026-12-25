-- 0039: a nickname the student chooses for the leaderboard. NULL (the default) keeps the generated one ("Quiet Tabby 412").
-- Any text is allowed and two students may share one (owner decision 2026-12-26); only the length is bounded, for layout.
-- Additive: API builds from before it keep working.
-- Rollback (loses chosen nicknames): alter table profiles drop column leaderboard_alias;
alter table profiles
  add column leaderboard_alias text check (char_length(leaderboard_alias) between 1 and 30);
grant update (leaderboard_alias) on profiles to authenticated;
