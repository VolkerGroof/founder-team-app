-- How many entries of a category each founder has not revealed yet (count only, never content).
-- Used by the Weekly Hygiene praise step: "Next" only once everyone has revealed everything.
create or replace function ft_unrevealed_counts(p_team uuid, p_category text)
returns table (user_id uuid, open_count int) language sql stable security definer set search_path = public as $$
  select m.user_id, count(e.id)::int
  from ft_team_members m
  left join ft_journal_entries e
    on e.team_id = m.team_id and e.user_id = m.user_id and e.category = p_category and e.revealed_at is null
  where m.team_id = p_team and ft_is_member(p_team)
  group by m.user_id;
$$;

notify pgrst, 'reload schema';
