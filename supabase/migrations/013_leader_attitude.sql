-- Leader Attitude test (part of the Team Leader Test) and goals for reflection items.
alter table ft_skill_tests drop constraint if exists ft_skill_tests_test_check;
alter table ft_skill_tests add constraint ft_skill_tests_test_check check (test in ('player', 'leader', 'leader_attitude'));

-- The goal that comes with a proposed reflection item (e.g. from the Leader Attitude test)
alter table ft_reflection_items add column if not exists goal text not null default '';

notify pgrst, 'reload schema';
