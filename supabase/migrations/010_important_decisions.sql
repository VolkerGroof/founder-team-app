-- New playbook chapter "Important Decisions" and the kind of decision behind an item.
alter table ft_playbook_items drop constraint if exists ft_playbook_items_chapter_check;
alter table ft_playbook_items add constraint ft_playbook_items_chapter_check
  check (chapter in ('mission', 'collab', 'truth', 'decisions'));

-- agreed = new solution everyone agrees on, disagree_commit = time-limited disagree & commit, spike = spike experiment
alter table ft_playbook_items add column if not exists decision_type text
  check (decision_type in ('agreed', 'disagree_commit', 'spike'));

notify pgrst, 'reload schema';
