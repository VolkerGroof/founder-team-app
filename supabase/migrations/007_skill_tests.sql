-- Skill tests (Team Player / Team Leader) as self test or peer review.
-- A self test has subject = reviewer. A peer review request creates one row per co-founder (same request_id).
create table if not exists ft_skill_tests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references ft_teams(id) on delete cascade,
  subject_id uuid not null references auth.users(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete cascade,
  test text not null check (test in ('player', 'leader')),
  request_id uuid,
  answers jsonb not null default '{}'::jsonb,
  status text not null default 'requested' check (status in ('requested', 'done', 'declined')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists ft_skill_tests_subject on ft_skill_tests (subject_id, created_at);
create index if not exists ft_skill_tests_reviewer on ft_skill_tests (reviewer_id, status);

alter table ft_skill_tests enable row level security;
create policy "skill tests read" on ft_skill_tests for select
  using (subject_id = auth.uid() or reviewer_id = auth.uid());
create policy "skill tests insert" on ft_skill_tests for insert
  with check (subject_id = auth.uid() and ft_is_member(team_id) and (reviewer_id = auth.uid() or ft_is_member(team_id)));
create policy "skill tests update" on ft_skill_tests for update
  using (reviewer_id = auth.uid());
create policy "skill tests delete" on ft_skill_tests for delete
  using (subject_id = auth.uid());

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'ft_skill_tests') then
    alter publication supabase_realtime add table public.ft_skill_tests;
  end if;
end $$;

notify pgrst, 'reload schema';
