-- The company name from the beta request travels with the invite code and becomes the team name.
alter table ft_invites add column if not exists team_name text not null default '';

update ft_invites i set team_name = r.company
from ft_beta_requests r
where i.request_id = r.id and i.team_name = '';

drop function if exists ft_create_invite(text, uuid);
create or replace function ft_create_invite(p_email text, p_request uuid default null, p_team_name text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_team text := coalesce(trim(p_team_name), '');
begin
  if not ft_is_admin() then raise exception 'Not allowed'; end if;
  if p_request is not null and v_team = '' then
    select company into v_team from ft_beta_requests where id = p_request;
  end if;
  loop
    v_code := ft_new_invite_code();
    exit when not exists (select 1 from ft_invites where code = v_code);
  end loop;
  insert into ft_invites (code, request_id, email, team_name, created_by)
  values (v_code, p_request, coalesce(p_email, ''), coalesce(v_team, ''), auth.uid());
  if p_request is not null then
    update ft_beta_requests set status = 'approved', invite_code = v_code, decided_at = now() where id = p_request;
  end if;
  return v_code;
end $$;

-- Public: is the code valid, and which team name belongs to it?
create or replace function ft_invite_info(p_code text)
returns table (valid boolean, team_name text) language sql stable security definer set search_path = public as $$
  select true, i.team_name from ft_invites i where i.code = upper(trim(p_code)) and i.used_at is null
  union all
  select false, ''::text where not exists (select 1 from ft_invites where code = upper(trim(p_code)) and used_at is null)
  limit 1;
$$;

notify pgrst, 'reload schema';
