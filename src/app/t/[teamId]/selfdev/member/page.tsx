"use client";

import Link from "next/link";
import { AttitudeSection } from "@/components/selfdev/Attitude";
import { BehaviorScoreCard } from "@/components/selfdev/MemberBehavior";
import { useTeam } from "@/components/TeamContext";
import { Card, PageHeader, Spinner } from "@/components/ui";
import { loadReflectionItems } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { MEMBER_ATTITUDE } from "@/lib/memberAttitude";
import { BEHAVIOR_QUESTIONS } from "@/lib/memberBehavior";
import { latestPeers } from "@/lib/peerReviews";
import { check, supabase } from "@/lib/supabase";
import type { SkillTest } from "@/lib/types";

/** Team Member Test: Team Member Attitude first, Team Member Behavior beneath. */
export default function MemberTestPage() {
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
          .in("test", ["member_attitude", "member_behavior"])
          .eq("status", "done")
          .order("completed_at", { ascending: true }),
      ) as SkillTest[];
      return { tests: all.filter((t) => t.reviewer_id === user.id), peerTests: all.filter((t) => t.reviewer_id !== user.id), refs: await loadReflectionItems(team.id, user.id) };
    },
    [team.id, user.id],
    { tables: ["ft_skill_tests", "ft_reflection_items"] },
  );
  if (!data) return <Spinner />;
  const behaviorTests = [...data.tests].filter((t) => t.test === "member_behavior").reverse();
  const lastBehavior = behaviorTests[0];

  return (
    <div className="space-y-6">
      <Link href={`${base}/new`} className="inline-block text-sm font-semibold text-slate-500 hover:text-ink">
        ← Add a reflection item
      </Link>
      <PageHeader
        title="Team Member Test"
        subtitle="Two tests that show how you play in your team: your Team Member Attitude and your Team Member Behavior. Each result proposes reflection items for your daily journal run. Only you see your answers."
      />

      <AttitudeSection def={MEMBER_ATTITUDE} number={1} tests={data.tests.filter((t) => t.test === "member_attitude")} peers={data.peerTests.filter((t) => t.test === "member_attitude")} refs={data.refs} reload={reload} />

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="text-xl font-extrabold">2 · Team Member Behavior</h2>
            <p className="mt-1 text-slate-600">
              How you play in your team, in your own Mission, Collab and Truth Game. The test has {BEHAVIOR_QUESTIONS.length} questions;
              answer from &quot;Not at all&quot; to &quot;Totally yes&quot;. Your score card shows where you stand in each game, and for every
              game you can choose reflection items.
            </p>
          </div>
          <Link href={`${base}/member/behavior`} className="rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark">
            {lastBehavior ? "Take the test again" : "▶ Start the test"}
          </Link>
        </div>
        <div className="mt-6">
          {lastBehavior && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-400">
              <span>Your score card · last test {fmtDate(lastBehavior.completed_at ?? lastBehavior.created_at)}</span>
              {behaviorTests.length > 1 && (
                <span className="flex flex-wrap gap-2">
                  Earlier:
                  {behaviorTests.slice(1, 6).map((t) => (
                    <Link key={t.id} href={`${base}/member/behavior/${t.id}`} className="font-semibold text-brand">
                      {fmtDate(t.completed_at ?? t.created_at)}
                    </Link>
                  ))}
                </span>
              )}
            </div>
          )}
          <BehaviorScoreCard
            answers={lastBehavior?.answers ?? {}}
            peers={latestPeers(data.peerTests, "member_behavior", user.id, nameOf)}
            history={[...behaviorTests].reverse().map((t) => ({ date: t.completed_at ?? t.created_at, answers: t.answers }))}
            peerHistory={data.peerTests.filter((t) => t.test === "member_behavior").map((t) => ({ name: nameOf(t.reviewer_id), date: t.completed_at ?? t.created_at, answers: t.answers }))}
            existing={data.refs} onChosen={reload} />
        </div>
      </Card>
    </div>
  );
}
