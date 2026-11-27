"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { BehaviorScoreCard } from "@/components/selfdev/MemberBehavior";
import { useTeam } from "@/components/TeamContext";
import { Card, Empty, PageHeader, Spinner } from "@/components/ui";
import { loadReflectionItems } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import { latestPeers } from "@/lib/peerReviews";
import type { SkillTest } from "@/lib/types";

export default function MemberBehaviorResultPage() {
  const { id } = useParams<{ id: string }>();
  const { team, user, nameOf } = useTeam();
  const { data, reload } = useLive(
    async () => {
      const sb = supabase();
      const [row, refs, peers] = await Promise.all([
        sb.from("ft_skill_tests").select("*").eq("id", id).eq("subject_id", user.id).maybeSingle(),
        loadReflectionItems(team.id, user.id),
        sb.from("ft_skill_tests").select("*").eq("subject_id", user.id).eq("test", "member_behavior").eq("status", "done").order("completed_at"),
      ]);
      const all = check(peers) as SkillTest[];
      return { test: check(row) as SkillTest | null, refs, own: all.filter((t) => t.reviewer_id === user.id), peers: all.filter((t) => t.reviewer_id !== user.id) };
    },
    [id, user.id, team.id],
    { tables: ["ft_reflection_items", "ft_skill_tests"] },
  );

  if (!data) return <Spinner />;
  const back = (
    <Link href={`/t/${team.id}/selfdev/member`} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
      ← Team Member Test
    </Link>
  );
  if (!data.test) return <div>{back}<Empty>Result not found.</Empty></div>;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        {back}
        <PageHeader
          title="Your Team Member Behavior"
          subtitle={`Test from ${fmtDate(data.test.completed_at ?? data.test.created_at)}. Only you see this. Choose reflection items where you want to grow.`}
        />
      </div>
      <Card>
        <BehaviorScoreCard answers={data.test.answers} peers={latestPeers(data.peers, "member_behavior", user.id, nameOf)}
          history={data.own.map((t) => ({ date: t.completed_at ?? t.created_at, answers: t.answers }))}
          peerHistory={data.peers.filter((t) => t.test === "member_behavior").map((t) => ({ name: nameOf(t.reviewer_id), date: t.completed_at ?? t.created_at, answers: t.answers }))}
          existing={data.refs} onChosen={reload} />
      </Card>
    </div>
  );
}
