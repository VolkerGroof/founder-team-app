-- Playbook revamp: three chapters (Mission, Collab, Truth game), agreements that every founder accepts,
-- situations per agreement, experiment/habit + active/inactive. Starts the playbook from scratch.

-- 1) Start from scratch
delete from ft_poker;
delete from ft_playbook_answers;
delete from ft_playbook_reveals;
delete from ft_playbook_items;

-- 2) Chapters instead of play/lead
alter table ft_playbook_items drop constraint if exists ft_playbook_items_playbook_check;
alter table ft_playbook_items rename column playbook to chapter;
alter table ft_playbook_items add constraint ft_playbook_items_chapter_check check (chapter in ('mission', 'collab', 'truth'));

alter table ft_playbook_answers drop constraint if exists ft_playbook_answers_playbook_check;
alter table ft_playbook_answers rename column playbook to chapter;

alter table ft_playbook_reveals rename column playbook to chapter;

alter table ft_poker drop constraint if exists ft_poker_playbook_check;
alter table ft_poker rename column playbook to chapter;
alter table ft_poker add column if not exists session_id uuid references ft_sessions(id) on delete cascade;

-- 3) Status: experiment (in daily journal run) or habit; plus active / inactive
alter table ft_playbook_items drop constraint if exists ft_playbook_items_status_check;
alter table ft_playbook_items add constraint ft_playbook_items_status_check check (status in ('experiment', 'habit'));
alter table ft_playbook_items add column if not exists active boolean not null default true;

alter table ft_playbook_item_versions add column if not exists active boolean not null default true;
alter table ft_playbook_item_versions drop constraint if exists ft_playbook_item_versions_status_check;

create or replace function ft_playbook_version()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.title = old.title and new.body = old.body and new.status = old.status and new.active = old.active then
    return new;
  end if;
  new.updated_at := now();
  insert into ft_playbook_item_versions (item_id, team_id, title, body, status, active, changed_by)
  values (new.id, new.team_id, new.title, new.body, new.status, new.active, auth.uid());
  return new;
end $$;

create or replace function ft_answer_status(p_team uuid, p_playbook text)
returns table (user_id uuid, question_key text) language sql stable security definer set search_path = public as $$
  select a.user_id, a.question_key from ft_playbook_answers a
  where a.team_id = p_team and a.chapter = p_playbook and trim(a.answer) <> '' and ft_is_member(p_team);
$$;

-- 4) Acceptance: an agreement counts once every founder has accepted it. Editing the text resets it.
create table if not exists ft_item_acceptances (
  item_id uuid not null references ft_playbook_items(id) on delete cascade,
  team_id uuid not null references ft_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  accepted_at timestamptz not null default now(),
  primary key (item_id, user_id)
);
alter table ft_item_acceptances enable row level security;
create policy "item acc read" on ft_item_acceptances for select using (ft_is_member(team_id));
create policy "item acc insert" on ft_item_acceptances for insert with check (user_id = auth.uid() and ft_is_member(team_id));
create policy "item acc delete" on ft_item_acceptances for delete using (user_id = auth.uid());

create or replace function ft_item_accept_reset()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.title = old.title and new.body = old.body then
    return new;
  end if;
  delete from ft_item_acceptances where item_id = new.id;
  if auth.uid() is not null then
    insert into ft_item_acceptances (item_id, team_id, user_id) values (new.id, new.team_id, auth.uid()) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger ft_item_accept_reset after insert or update on ft_playbook_items for each row execute function ft_item_accept_reset();

-- 5) Situations: what the agreement looks like in a specific situation
create table if not exists ft_item_situations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references ft_playbook_items(id) on delete cascade,
  team_id uuid not null references ft_teams(id) on delete cascade,
  title text not null,
  description text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table ft_item_situations enable row level security;
create policy "situations all" on ft_item_situations for all using (ft_is_member(team_id)) with check (ft_is_member(team_id));

create table if not exists ft_situation_acceptances (
  situation_id uuid not null references ft_item_situations(id) on delete cascade,
  team_id uuid not null references ft_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  accepted_at timestamptz not null default now(),
  primary key (situation_id, user_id)
);
alter table ft_situation_acceptances enable row level security;
create policy "sit acc read" on ft_situation_acceptances for select using (ft_is_member(team_id));
create policy "sit acc insert" on ft_situation_acceptances for insert with check (user_id = auth.uid() and ft_is_member(team_id));
create policy "sit acc delete" on ft_situation_acceptances for delete using (user_id = auth.uid());

create or replace function ft_situation_accept_reset()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.title = old.title and new.description = old.description then
    return new;
  end if;
  delete from ft_situation_acceptances where situation_id = new.id;
  if auth.uid() is not null then
    insert into ft_situation_acceptances (situation_id, team_id, user_id) values (new.id, new.team_id, auth.uid()) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger ft_situation_accept_reset after insert or update on ft_item_situations for each row execute function ft_situation_accept_reset();

-- 6) New session type: delegation poker
alter table ft_sessions drop constraint if exists ft_sessions_type_check;
alter table ft_sessions add constraint ft_sessions_type_check check (type in (
  'weekly_hygiene', 'honest_sharing', 'open_selfwork', 'feedback', 'self', 'deciding', 'playbook_setup',
  'insult_resolution', 'delegation_poker'
));

-- 7) Realtime for the new tables
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['ft_item_acceptances', 'ft_item_situations', 'ft_situation_acceptances'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

notify pgrst, 'reload schema';
