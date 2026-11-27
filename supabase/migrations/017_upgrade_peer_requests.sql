-- Open peer review requests from the old placeholder tests become requests for both parts of the new tests:
-- Team Member Test = Team Member Attitude + Team Member Behavior, Team Leader Test = Leader Attitude + Team Leader Skills.

-- 1. Add the second part (behavior / skills) for every open old request
insert into ft_skill_tests (team_id, subject_id, reviewer_id, test, request_id, status, created_at)
select team_id, subject_id, reviewer_id,
       case test when 'player' then 'member_behavior' else 'leader_skills' end,
       coalesce(request_id, id), 'requested', created_at
from ft_skill_tests
where status = 'requested' and test in ('player', 'leader');

-- 2. Turn the old request itself into the first part (attitude)
update ft_skill_tests
set test = case test when 'player' then 'member_attitude' else 'leader_attitude' end,
    request_id = coalesce(request_id, id)
where status = 'requested' and test in ('player', 'leader');

notify pgrst, 'reload schema';
