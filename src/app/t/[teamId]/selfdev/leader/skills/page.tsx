"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SkillsTestForm } from "@/components/selfdev/LeaderSkills";
import { useTeam } from "@/components/TeamContext";
import { PageHeader } from "@/components/ui";
import { check, supabase } from "@/lib/supabase";

export default function LeaderSkillsTestPage() {
  const { team, user } = useTeam();
  const router = useRouter();
  const base = `/t/${team.id}/selfdev/leader`;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={base} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
        ← Team Leader Test
      </Link>
      <PageHeader
        title="Team Leader Skills"
        subtitle="Nine skills a team leader needs, three for each game. Answer honestly how it is right now. Only you see your answers."
      />
      <SkillsTestForm
        onSubmit={async (answers) => {
          const row = check(
            await supabase()
              .from("ft_skill_tests")
              .insert({
                team_id: team.id,
                subject_id: user.id,
                reviewer_id: user.id,
                test: "leader_skills",
                answers,
                status: "done",
                completed_at: new Date().toISOString(),
              })
              .select()
              .single(),
          );
          router.push(`${base}/skills/${row.id}`);
        }}
      />
    </div>
  );
}
