"use client";

import Link from "next/link";
import { AttitudeSection } from "@/components/selfdev/Attitude";
import { SkillsScoreCard } from "@/components/selfdev/LeaderSkills";
import { useTeam } from "@/components/TeamContext";
import { Card, PageHeader, Spinner } from "@/components/ui";
import { loadReflectionItems } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { LEADER_ATTITUDE } from "@/lib/leaderAttitude";
import { LEADER_SKILLS } from "@/lib/leaderSkills";
import { latestPeers } from "@/lib/peerReviews";
import { check, supabase } from "@/lib/supabase";
import type { SkillTest } from "@/lib/types";

/** Team Leader Test: Leader Attitude first, Team Leader Skills beneath. */
export default function LeaderTestPage() {
  const { team, user, nameOf } = useTeam();
  const base = `/t/${team.id}/selfdev`;
  const { data, reload } = useLive(
    async () => {
      const all = check(
        await supabase()
          .from("ft_skill_tests")
          .select("*")
          .eq("team_id", team.id)
          .eq("subject_id", user.id)
          .in("test", ["leader_attitude", "leader_skills"])
          .eq("status", "done")
          .order("completed_at", { ascending: true }),
      ) as SkillTest[];
      return { tests: all.filter((t) => t.reviewer_id === user.id), peerTests: all.filter((t) => t.reviewer_id !== user.id), refs: await loadReflectionItems(team.id, user.id) };
    },
    [team.id, user.id],
    { tables: ["ft_skill_tests", "ft_reflection_items"] },
  );
  if (!data) return <Spinner />;

  const skillTests = [...data.tests].filter((t) => t.test === "leader_skills").reverse();
  const lastSkills = skillTests[0];

  return (
    <div className="space-y-6">
      <Link href={`${base}/new`} className="inline-block text-sm font-semibold text-slate-500 hover:text-ink">
        ← Add a reflection item
      </Link>
      <PageHeader
        title="Team Leader Test"
        subtitle="Two tests that show how you lead: your Leader Attitude and your Team Leader Skills. Each result proposes reflection items for your daily journal run. Only you see your answers."
      />

      <AttitudeSection def={LEADER_ATTITUDE} number={1} tests={data.tests.filter((t) => t.test === "leader_attitude")} peers={data.peerTests.filter((t) => t.test === "leader_attitude")} refs={data.refs} reload={reload} />

      {/* ------------------------------------------------ Team Leader Skills */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="text-xl font-extrabold">2 · Team Leader Skills</h2>
            <p className="mt-1 text-slate-600">
              A team leader plays {LEADER_SKILLS.length} roles, three in each game: Mission, Collab and Truth. The test asks one question per
              role; answer from &quot;Not at all&quot; to &quot;Totally yes&quot;. Your score card shows where you stand in each role, and for every
              role you can choose reflection items.
            </p>
          </div>
          <Link href={`${base}/leader/skills`} className="rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark">
            {lastSkills ? "Take the test again" : "▶ Start the test"}
          </Link>
        </div>
        <div className="mt-6">
          {lastSkills && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-400">
              <span>Your score card · last test {fmtDate(lastSkills.completed_at ?? lastSkills.created_at)}</span>
              {skillTests.length > 1 && (
                <span className="flex flex-wrap gap-2">
                  Earlier:
                  {skillTests.slice(1, 6).map((t) => (
                    <Link key={t.id} href={`${base}/leader/skills/${t.id}`} className="font-semibold text-brand">
                      {fmtDate(t.completed_at ?? t.created_at)}
                    </Link>
                  ))}
                </span>
              )}
            </div>
          )}
          <SkillsScoreCard
            answers={lastSkills?.answers ?? {}}
            peers={latestPeers(data.peerTests, "leader_skills", user.id, nameOf)}
            history={[...skillTests].reverse().map((t) => ({ date: t.completed_at ?? t.created_at, answers: t.answers }))}
            peerHistory={data.peerTests.filter((t) => t.test === "leader_skills").map((t) => ({ name: nameOf(t.reviewer_id), date: t.completed_at ?? t.created_at, answers: t.answers }))}
            existing={data.refs} onChosen={reload} />
        </div>
      </Card>
    </div>
  );
}
