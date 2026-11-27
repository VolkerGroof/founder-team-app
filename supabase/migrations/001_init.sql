-- Groof Founder Team App — initial schema
-- All objects are prefixed with ft_ so they never collide with other apps in the same Supabase project.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Settings (not readable by clients)
-- ---------------------------------------------------------------------------
create table ft_settings (
  key text primary key,
  value text not null
);
alter table ft_settings enable row level security;
insert into ft_settings (key, value) values ('alpha_code', 'GROOF-U2EDX9');

-- ---------------------------------------------------------------------------
-- Profiles, teams, membership
-- ---------------------------------------------------------------------------
create table ft_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create table ft_teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  join_code text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table ft_team_members (
  team_id uuid not null references ft_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index on ft_team_members (user_id);

create or replace function ft_is_member(p_team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from ft_team_members where team_id = p_team and user_id = auth.uid());
$$;

create or replace function ft_shares_team(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from ft_team_members a join ft_team_members b on a.team_id = b.team_id
    where a.user_id = auth.uid() and b.user_id = p_user
  );
$$;

create or replace function ft_new_code()
returns text language plpgsql as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text := '';
  i int;
begin
  for i in 1..8 loop
    c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    if i = 4 then c := c || '-'; end if;
  end loop;
  return c;
end $$;

create or replace function ft_create_team(p_name text, p_alpha_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_code text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from ft_settings where key = 'alpha_code' and upper(trim(value)) = upper(trim(p_alpha_code))) then
    raise exception 'Invalid alpha invite code';
  end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Team name is required'; end if;
  loop
    v_code := ft_new_code();
    exit when not exists (select 1 from ft_teams where join_code = v_code);
  end loop;
  insert into ft_teams (name, join_code, created_by) values (trim(p_name), v_code, auth.uid()) returning id into v_team;
  insert into ft_team_members (team_id, user_id) values (v_team, auth.uid());
  return v_team;
end $$;

create or replace function ft_join_team(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into v_team from ft_teams where join_code = upper(trim(p_code));
  if v_team is null then raise exception 'No teamspace found for this code'; end if;
  insert into ft_team_members (team_id, user_id) values (v_team, auth.uid()) on conflict do nothing;
  return v_team;
end $$;

create or replace function ft_regenerate_code(p_team uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not ft_is_member(p_team) then raise exception 'Not a member of this team'; end if;
  loop
    v_code := ft_new_code();
    exit when not exists (select 1 from ft_teams where join_code = v_code);
  end loop;
  update ft_teams set join_code = v_code where id = p_team;
  return v_code;
end $$;

alter table ft_profiles enable row level security;
create policy "profiles read" on ft_profiles for select using (id = auth.uid() or ft_shares_team(id));
create policy "profiles insert" on ft_profiles for insert with check (id = auth.uid());
create policy "profiles update" on ft_profiles for update using (id = auth.uid());

alter table ft_teams enable row level security;
create policy "teams read" on ft_teams for select using (ft_is_member(id));
create policy "teams update" on ft_teams for update using (ft_is_member(id));
create policy "teams delete" on ft_teams for delete using (ft_is_member(id));

alter table ft_team_members enable row level security;
create policy "members read" on ft_team_members for select using (ft_is_member(team_id));
create policy "members delete" on ft_team_members for delete using (ft_is_member(team_id));

-- ---------------------------------------------------------------------------
-- Playbooks
-- ---------------------------------------------------------------------------
create table ft_playbook_items (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references ft_teams(id) on delete cascade,
  playbook text not null check (playbook in ('play', 'lead')),
  title text not null,
  body text not null default '',
  status text not null default 'experiment' check (status in ('draft', 'experiment', 'habit', 'deactivated')),
  source_question_key text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on ft_playbook_items (team_id);

create table ft_playbook_item_versions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references ft_playbook_items(id) on delete cascade,
  team_id uuid not null references ft_teams(id) on delete cascade,
  title text not null,
  body text not null,
  status text not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);
create index on ft_playbook_item_versions (item_id);

create or replace function ft_playbook_version()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.title = old.title and new.body = old.body and new.status = old.status then
    return new;
  end if;
  new.updated_at := now();
  insert into ft_playbook_item_versions (item_id, team_id, title, body, status, changed_by)
  values (new.id, new.team_id, new.title, new.body, new.status, auth.uid());
  return new;
end $$;
create trigger ft_playbook_version_ins after insert on ft_playbook_items for each row execute function ft_playbook_version();
create trigger ft_playbook_version_upd before update on ft_playbook_items for each row execute function ft_playbook_version();

create table ft_playbook_answers (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references ft_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  playbook text not null check (playbook in ('play', 'lead')),
  question_key text not null,
  answer text not null default '',
  updated_at timestamptz not null default now(),
  unique (team_id, user_id, playbook, question_key)
);

create table ft_playbook_reveals (
  team_id uuid not null references ft_teams(id) on delete cascade,
  playbook text not null,
  question_key text not null,
  revealed_at timestamptz not null default now(),
  primary key (team_id, playbook, question_key)
);

alter table ft_playbook_items enable row level security;
create policy "items all" on ft_playbook_items for all using (ft_is_member(team_id)) with check (ft_is_member(team_id));

alter table ft_playbook_item_versions enable row level security;
create policy "versions read" on ft_playbook_item_versions for select using (ft_is_member(team_id));

alter table ft_playbook_reveals enable row level security;
create policy "reveals all" on ft_playbook_reveals for all using (ft_is_member(team_id)) with check (ft_is_member(team_id));

alter table ft_playbook_answers enable row level security;
create policy "answers read" on ft_playbook_answers for select using (
  user_id = auth.uid()
  or (ft_is_member(team_id) and exists (
    select 1 from ft_playbook_reveals r
    where r.team_id = ft_playbook_answers.team_id and r.playbook = ft_playbook_answers.playbook
      and r.question_key = ft_playbook_answers.question_key))
);
create policy "answers write" on ft_playbook_answers for insert with check (user_id = auth.uid() and ft_is_member(team_id));
create policy "answers update" on ft_playbook_answers for update using (user_id = auth.uid());
create policy "answers delete" on ft_playbook_answers for delete using (user_id = auth.uid());

-- Who has answered which question (without revealing content)
create or replace function ft_answer_status(p_team uuid, p_playbook text)
returns table (user_id uuid, question_key text) language sql stable security definer set search_path = public as $$
  select a.user_id, a.question_key from ft_playbook_answers a
  where a.team_id = p_team and a.playbook = p_playbook and trim(a.answer) <> '' and ft_is_member(p_team);
$$;

-- ---------------------------------------------------------------------------
-- Poker tools (delegation poker, tolerance poker)
-- ---------------------------------------------------------------------------
create table ft_poker (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references ft_teams(id) on delete cascade,
  kind text not null check (kind in ('delegation', 'tolerance')),
  playbook text check (playbook in ('play', 'lead')),
  topic text not null,
  context text not null default '',
  round int not null default 1,
  revealed boolean not null default false,
  agreed_value int,
  playbook_item_id uuid references ft_playbook_items(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on ft_poker (team_id);

create table ft_poker_votes (
  poker_id uuid not null references ft_poker(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  round int not null,
  value int not null,
  primary key (poker_id, user_id, round)
);

create or replace function ft_poker_team(p_poker uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select team_id from ft_poker where id = p_poker;
$$;

alter table ft_poker enable row level security;
create policy "poker all" on ft_poker for all using (ft_is_member(team_id)) with check (ft_is_member(team_id));

alter table ft_poker_votes enable row level security;
create policy "poker votes read" on ft_poker_votes for select using (
  user_id = auth.uid()
  or exists (
    select 1 from ft_poker p where p.id = poker_id and ft_is_member(p.team_id)
      and (ft_poker_votes.round < p.round or (ft_poker_votes.round = p.round and p.revealed)))
);
create policy "poker votes insert" on ft_poker_votes for insert with check (user_id = auth.uid() and ft_is_member(ft_poker_team(poker_id)));
create policy "poker votes update" on ft_poker_votes for update using (user_id = auth.uid());
create policy "poker votes delete" on ft_poker_votes for delete using (user_id = auth.uid());

create or replace function ft_poker_voters(p_poker uuid)
returns table (user_id uuid) language sql stable security definer set search_path = public as $$
  select v.user_id from ft_poker_votes v join ft_poker p on p.id = v.poker_id
  where v.poker_id = p_poker and v.round = p.round and ft_is_member(p.team_id);
$$;

-- ---------------------------------------------------------------------------
-- Reflection items (strictly personal)
-- ---------------------------------------------------------------------------
create table ft_reflection_items (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references ft_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question text not null,
  source text not null default 'freestyle' check (source in ('team_play', 'leader_play', 'freestyle')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  retired_at timestamptz
);
alter table ft_reflection_items enable row level security;
create policy "reflection items own" on ft_reflection_items for all using (user_id = auth.uid()) with check (user_id = auth.uid() and ft_is_member(team_id));

-- ---------------------------------------------------------------------------
-- Journal
-- ---------------------------------------------------------------------------
create table ft_sessions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references ft_teams(id) on delete cascade,
  type text not null check (type in ('weekly_hygiene', 'honest_sharing', 'open_selfwork', 'feedback', 'self', 'deciding', 'playbook_setup')),
  title text not null,
  topic text not null default '',
  playbook text check (playbook in ('play', 'lead')),
  scheduled_at timestamptz not null,
  duration_min int not null default 60,
  series_id uuid,
  recurrence text not null default 'none' check (recurrence in ('none', 'weekly', 'biweekly', 'monthly', 'six_weeks')),
  is_private boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'done')),
  state jsonb not null default '{}'::jsonb,
  outcome jsonb,
  created_at timestamptz not null default now()
);
create index on ft_sessions (team_id, scheduled_at);

create table ft_journal_entries (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references ft_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null default current_date,
  category text not null check (category in ('praise', 'experiment', 'tension', 'news', 'personal')),
  body text not null default '',
  noticed text not null default '',
  effect text not null default '',
  wish text not null default '',
  about_user_id uuid references auth.users(id) on delete set null,
  playbook_item_id uuid references ft_playbook_items(id) on delete set null,
  reflection_item_id uuid references ft_reflection_items(id) on delete set null,
  is_learning boolean not null default false,
  context_label text not null default '',
  revealed_at timestamptz,
  revealed_session_id uuid references ft_sessions(id) on delete set null,
  resolved boolean not null default false,
  resolution text not null default '',
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on ft_journal_entries (team_id, user_id, entry_date);

alter table ft_journal_entries enable row level security;
create policy "journal own" on ft_journal_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid() and ft_is_member(team_id));
create policy "journal revealed read" on ft_journal_entries for select using (revealed_at is not null and ft_is_member(team_id));

create or replace function ft_resolve_tension(p_entry uuid, p_resolution text)
returns void language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  select team_id into v_team from ft_journal_entries where id = p_entry and revealed_at is not null;
  if v_team is null or not ft_is_member(v_team) then raise exception 'Not allowed'; end if;
  update ft_journal_entries set resolved = true, resolution = coalesce(p_resolution, ''), resolved_at = now() where id = p_entry;
end $$;

-- ---------------------------------------------------------------------------
-- Sessions
-- ---------------------------------------------------------------------------
create or replace function ft_session_team(p_session uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select team_id from ft_sessions where id = p_session;
$$;

alter table ft_sessions enable row level security;
create policy "sessions read" on ft_sessions for select using (ft_is_member(team_id) and (not is_private or created_by = auth.uid()));
create policy "sessions insert" on ft_sessions for insert with check (ft_is_member(team_id) and created_by = auth.uid());
create policy "sessions update" on ft_sessions for update using (ft_is_member(team_id) and (not is_private or created_by = auth.uid()));
create policy "sessions delete" on ft_sessions for delete using (ft_is_member(team_id) and (not is_private or created_by = auth.uid()));

create or replace function ft_patch_session_state(p_session uuid, p_patch jsonb)
returns jsonb language sql security invoker set search_path = public as $$
  update ft_sessions set state = state || p_patch where id = p_session returning state;
$$;

-- Shared Deciding
create table ft_decision_inputs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references ft_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  situation text not null default '',
  factors text not null default '',
  proposals text not null default '',
  rationale text not null default '',
  updated_at timestamptz not null default now(),
  unique (session_id, user_id)
);

create or replace function ft_inputs_visible(p_session uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from ft_sessions s where s.id = p_session and ft_is_member(s.team_id)
      and (now() >= s.scheduled_at - interval '14 hours' or s.status <> 'scheduled'));
$$;

alter table ft_decision_inputs enable row level security;
create policy "inputs read" on ft_decision_inputs for select using (user_id = auth.uid() or ft_inputs_visible(session_id));
create policy "inputs insert" on ft_decision_inputs for insert with check (user_id = auth.uid() and ft_is_member(ft_session_team(session_id)));
create policy "inputs update" on ft_decision_inputs for update using (user_id = auth.uid());

create or replace function ft_input_authors(p_session uuid)
returns table (user_id uuid) language sql stable security definer set search_path = public as $$
  select i.user_id from ft_decision_inputs i where i.session_id = p_session and ft_is_member(ft_session_team(p_session));
$$;

create table ft_decision_comments (
  id uuid primary key default gen_random_uuid(),
  input_id uuid not null references ft_decision_inputs(id) on delete cascade,
  session_id uuid not null references ft_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
alter table ft_decision_comments enable row level security;
create policy "comments read" on ft_decision_comments for select using (ft_inputs_visible(session_id));
create policy "comments insert" on ft_decision_comments for insert with check (user_id = auth.uid() and ft_inputs_visible(session_id));
create policy "comments delete" on ft_decision_comments for delete using (user_id = auth.uid());

create table ft_decision_alternatives (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references ft_sessions(id) on delete cascade,
  round int not null default 1,
  text text not null,
  is_status_quo boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table ft_decision_alternatives enable row level security;
create policy "alternatives all" on ft_decision_alternatives for all
  using (ft_is_member(ft_session_team(session_id))) with check (ft_is_member(ft_session_team(session_id)));

create table ft_decision_rounds (
  session_id uuid not null references ft_sessions(id) on delete cascade,
  round int not null,
  votes_revealed boolean not null default false,
  primary key (session_id, round)
);
alter table ft_decision_rounds enable row level security;
create policy "rounds all" on ft_decision_rounds for all
  using (ft_is_member(ft_session_team(session_id))) with check (ft_is_member(ft_session_team(session_id)));

create table ft_decision_votes (
  alternative_id uuid not null references ft_decision_alternatives(id) on delete cascade,
  session_id uuid not null references ft_sessions(id) on delete cascade,
  round int not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  points int not null check (points between 0 and 10),
  explanation text not null default '',
  primary key (alternative_id, user_id)
);
alter table ft_decision_votes enable row level security;
create policy "votes read" on ft_decision_votes for select using (
  user_id = auth.uid()
  or exists (select 1 from ft_decision_rounds r where r.session_id = ft_decision_votes.session_id
             and r.round = ft_decision_votes.round and r.votes_revealed and ft_is_member(ft_session_team(r.session_id)))
);
create policy "votes insert" on ft_decision_votes for insert with check (user_id = auth.uid() and ft_is_member(ft_session_team(session_id)));
create policy "votes update" on ft_decision_votes for update using (user_id = auth.uid());
create policy "votes delete" on ft_decision_votes for delete using (user_id = auth.uid());

create or replace function ft_decision_voters(p_session uuid, p_round int)
returns table (user_id uuid) language sql stable security definer set search_path = public as $$
  select distinct v.user_id from ft_decision_votes v
  where v.session_id = p_session and v.round = p_round and ft_is_member(ft_session_team(p_session));
$$;

create table ft_decision_acceptances (
  session_id uuid not null references ft_sessions(id) on delete cascade,
  round int not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  accepted boolean not null,
  primary key (session_id, round, user_id)
);
alter table ft_decision_acceptances enable row level security;
create policy "acceptances read" on ft_decision_acceptances for select using (ft_is_member(ft_session_team(session_id)));
create policy "acceptances write" on ft_decision_acceptances for insert with check (user_id = auth.uid() and ft_is_member(ft_session_team(session_id)));
create policy "acceptances update" on ft_decision_acceptances for update using (user_id = auth.uid());
create policy "acceptances delete" on ft_decision_acceptances for delete using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['ft_sessions', 'ft_journal_entries', 'ft_poker', 'ft_poker_votes', 'ft_playbook_items',
      'ft_playbook_reveals', 'ft_playbook_answers', 'ft_decision_inputs', 'ft_decision_comments',
      'ft_decision_alternatives', 'ft_decision_rounds', 'ft_decision_votes', 'ft_decision_acceptances', 'ft_team_members']
    loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
