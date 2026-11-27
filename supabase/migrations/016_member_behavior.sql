-- Team Member Behavior test (part of the Team Member Test).
alter table ft_skill_tests drop constraint if exists ft_skill_tests_test_check;
alter table ft_skill_tests add constraint ft_skill_tests_test_check
  check (test in ('player', 'leader', 'leader_attitude', 'leader_skills', 'member_attitude', 'member_behavior'));

notify pgrst, 'reload schema';
