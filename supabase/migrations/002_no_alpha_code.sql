-- Teamspaces are created in one step at sign-up; access is controlled by the hidden alpha URL,
-- so the alpha invite code is no longer required.
create or replace function ft_create_team(p_name text, p_alpha_code text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
  v_code text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Team name is required'; end if;
  loop
    v_code := ft_new_code();
    exit when not exists (select 1 from ft_teams where join_code = v_code);
  end loop;
  insert into ft_teams (name, join_code, created_by) values (trim(p_name), v_code, auth.uid()) returning id into v_team;
  insert into ft_team_members (team_id, user_id) values (v_team, auth.uid());
  return v_team;
end $$;

notify pgrst, 'reload schema';
