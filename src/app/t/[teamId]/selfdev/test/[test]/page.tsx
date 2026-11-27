"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { SkillTestForm } from "@/components/selfdev/SkillTest";
import { useTeam } from "@/components/TeamContext";
import { PageHeader } from "@/components/ui";
import { SKILL_TESTS, SkillTestKey } from "@/lib/constants";
import { check, supabase } from "@/lib/supabase";

export default function SelfTestPage() {
  const { test } = useParams<{ test: SkillTestKey }>();
  const { team, user } = useTeam();
  const router = useRouter();
  const t = SKILL_TESTS[test];
  if (!t) return null;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/t/${team.id}/selfdev/new`} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
        ← Add a reflection item
      </Link>
      <PageHeader title={t.name} subtitle={`${t.description} Only you see your answers.`} />
      <SkillTestForm
        test={test}
        submitLabel="See my results"
        onSubmit={async (answers) => {
          const row = check(
            await supabase()
              .from("ft_skill_tests")
              .insert({
                team_id: team.id,
                subject_id: user.id,
                reviewer_id: user.id,
                test,
                answers,
                status: "done",
                completed_at: new Date().toISOString(),
              })
              .select()
              .single(),
          );
          router.push(`/t/${team.id}/selfdev/results/${row.id}`);
        }}
      />
    </div>
  );
}
