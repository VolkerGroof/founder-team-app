-- Closed beta: public access requests, admin approval, single-use invite codes.

-- 1) Admins (can see and approve requests)
create table if not exists ft_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table ft_admins enable row level security;
drop policy if exists "admins read self" on ft_admins;
create policy "admins read self" on ft_admins for select using (user_id = auth.uid());

create or replace function ft_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from ft_admins where user_id = auth.uid());
$$;

-- The app owner is the first admin
insert into ft_admins (user_id)
select id from auth.users where lower(email) = lower('volker@groof.io')
on conflict do nothing;

-- 2) Beta requests from the public website
create table if not exists ft_beta_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  company text not null default '',
  founders int,
  message text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  invite_code text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
alter table ft_beta_requests enable row level security;
drop policy if exists "anyone can request" on ft_beta_requests;
create policy "anyone can request" on ft_beta_requests for insert to anon, authenticated
  with check (status = 'pending' and invite_code is null and decided_at is null);
drop policy if exists "admins read requests" on ft_beta_requests;
create policy "admins read requests" on ft_beta_requests for select using (ft_is_admin());
drop policy if exists "admins update requests" on ft_beta_requests;
create policy "admins update requests" on ft_beta_requests for update using (ft_is_admin());
drop policy if exists "admins delete requests" on ft_beta_requests;
create policy "admins delete requests" on ft_beta_requests for delete using (ft_is_admin());

-- 3) Single-use invite codes
create table if not exists ft_invites (
  code text primary key,
  request_id uuid references ft_beta_requests(id) on delete set null,
  email text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz,
  team_id uuid references ft_teams(id) on delete set null
);
alter table ft_invites enable row level security;
drop policy if exists "admins manage invites" on ft_invites;
create policy "admins manage invites" on ft_invites for all using (ft_is_admin()) with check (ft_is_admin());

create or replace function ft_new_invite_code()
returns text language plpgsql as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text := 'BETA-';
  i int;
begin
  for i in 1..6 loop
    c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return c;
end $$;

-- Create an invite (optionally for a request). Admins only.
create or replace function ft_create_invite(p_email text, p_request uuid default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not ft_is_admin() then raise exception 'Not allowed'; end if;
  loop
    v_code := ft_new_invite_code();
    exit when not exists (select 1 from ft_invites where code = v_code);
  end loop;
  insert into ft_invites (code, request_id, email, created_by) values (v_code, p_request, coalesce(p_email, ''), auth.uid());
  if p_request is not null then
    update ft_beta_requests set status = 'approved', invite_code = v_code, decided_at = now() where id = p_request;
  end if;
  return v_code;
end $$;

-- Is this invite code valid and unused? (callable from the public sign-up page)
create or replace function ft_check_invite(p_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from ft_invites where code = upper(trim(p_code)) and used_at is null);
$$;

-- 4) Creating a teamspace now needs a valid, unused invite code (admins can create without one)
drop function if exists ft_create_team(text, text);
create or replace function ft_create_team(p_name text, p_invite_code text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_code text;
  v_invite text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Team name is required'; end if;
  select code into v_invite from ft_invites
    where code = upper(trim(coalesce(p_invite_code, ''))) and used_at is null
    for update;
  if v_invite is null and not ft_is_admin() then
    raise exception 'This invite code is not valid or has already been used';
  end if;
  loop
    v_code := ft_new_code();
    exit when not exists (select 1 from ft_teams where join_code = v_code);
  end loop;
  insert into ft_teams (name, join_code, created_by) values (trim(p_name), v_code, auth.uid()) returning id into v_team;
  insert into ft_team_members (team_id, user_id) values (v_team, auth.uid());
  if v_invite is not null then
    update ft_invites set used_by = auth.uid(), used_at = now(), team_id = v_team where code = v_invite;
  end if;
  return v_team;
end $$;

notify pgrst, 'reload schema';
