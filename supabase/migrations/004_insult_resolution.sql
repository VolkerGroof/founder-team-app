-- New session type: Insult Resolution
alter table ft_sessions drop constraint if exists ft_sessions_type_check;
alter table ft_sessions add constraint ft_sessions_type_check check (type in (
  'weekly_hygiene', 'honest_sharing', 'open_selfwork', 'feedback', 'self', 'deciding', 'playbook_setup', 'insult_resolution'
));

notify pgrst, 'reload schema';
