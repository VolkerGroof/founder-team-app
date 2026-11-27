-- Self-development recaps: learnings and gains per reflection item (strictly personal)
create table if not exists ft_reflection_learnings (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references ft_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reflection_item_id uuid not null references ft_reflection_items(id) on delete cascade,
  learnings text not null default '',
  gains text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ft_reflection_learnings_item on ft_reflection_learnings (reflection_item_id, created_at);

alter table ft_reflection_learnings enable row level security;
create policy "learnings own" on ft_reflection_learnings for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and ft_is_member(team_id));

-- Live updates on the Self-development page
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['ft_reflection_items', 'ft_reflection_learnings'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

notify pgrst, 'reload schema';
