-- Unrevealed counts per founder, optionally only for one playbook item (experiment entries).
drop function if exists ft_unrevealed_counts(uuid, text);

create or replace function ft_unrevealed_counts(p_team uuid, p_category text, p_item uuid default null)
returns table (user_id uuid, open_count int) language sql stable security definer set search_path = public as $$
  select m.user_id, count(e.id)::int
  from ft_team_members m
  left join ft_journal_entries e
    on e.team_id = m.team_id and e.user_id = m.user_id and e.category = p_category and e.revealed_at is null
   and (p_item is null or e.playbook_item_id = p_item)
  where m.team_id = p_team and ft_is_member(p_team)
  group by m.user_id;
$$;

notify pgrst, 'reload schema';
