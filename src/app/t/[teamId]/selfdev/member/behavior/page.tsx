"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SkillsTestForm } from "@/components/selfdev/LeaderSkills";
import { BEHAVIOR_ITEMS } from "@/components/selfdev/MemberBehavior";
import { useTeam } from "@/components/TeamContext";
import { PageHeader } from "@/components/ui";
import { check, supabase } from "@/lib/supabase";

export default function MemberBehaviorTestPage() {
  const { team, user } = useTeam();
  const router = useRouter();
  const base = `/t/${team.id}/selfdev/member`;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={base} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
        ← Team Member Test
      </Link>
      <PageHeader title="Team Member Behavior" subtitle="Four questions about how you play in your team right now. Answer honestly. Only you see your answers." />
      <SkillsTestForm
        items={BEHAVIOR_ITEMS}
        onSubmit={async (answers) => {
          const row = check(
            await supabase()
              .from("ft_skill_tests")
              .insert({
                team_id: team.id,
                subject_id: user.id,
                reviewer_id: user.id,
                test: "member_behavior",
                answers,
                status: "done",
                completed_at: new Date().toISOString(),
              })
              .select()
              .single(),
          );
          router.push(`${base}/behavior/${row.id}`);
        }}
      />
    </div>
  );
}
