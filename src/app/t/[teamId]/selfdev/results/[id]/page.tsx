"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { averageScores, Propositions } from "@/components/selfdev/SkillTest";
import { useTeam } from "@/components/TeamContext";
import { Card, Empty, InfoNote, PageHeader, Spinner } from "@/components/ui";
import { SKILL_TESTS, SkillTestKey } from "@/lib/constants";
import { loadReflectionItems } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { SkillTest } from "@/lib/types";

/** Results of a self test (id = test id) or of a peer review request (id = request id). */
export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const { team, user } = useTeam();
  const { data, reload } = useLive(
    async () => {
      const sb = supabase();
      const [rows, refs] = await Promise.all([
        sb.from("ft_skill_tests").select("*").eq("subject_id", user.id).or(`id.eq.${id},request_id.eq.${id}`),
        loadReflectionItems(team.id, user.id),
      ]);
      return { rows: check(rows) as SkillTest[], refs };
    },
    [id, user.id, team.id],
    { tables: ["ft_skill_tests", "ft_reflection_items"] },
  );

  if (!data) return <Spinner />;
  const back = (
    <Link href={`/t/${team.id}/selfdev/new`} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
      ← Add a reflection item
    </Link>
  );
  if (!data.rows.length) return <div>{back}<Empty>Result not found.</Empty></div>;

  const own: Record<string, string> = {
    leader_attitude: "leader/attitude",
    leader_skills: "leader/skills",
    member_attitude: "member/attitude",
    member_behavior: "member/behavior",
  };
  if (own[data.rows[0].test]) {
    return (
      <div>
        {back}
        <Link href={`/t/${team.id}/selfdev/${own[data.rows[0].test]}/${data.rows[0].id}`} className="font-semibold text-brand">
          Open this result →
        </Link>
      </div>
    );
  }
  const test = data.rows[0].test as SkillTestKey;
  const isPeer = !!data.rows[0].request_id;
  const done = data.rows.filter((r) => r.status === "done");
  const scores = averageScores(done.map((r) => r.answers));

  return (
    <div className="mx-auto max-w-3xl">
      {back}
      <PageHeader
        title={`${SKILL_TESTS[test].name}: ${isPeer ? "peer review" : "your result"}`}
        subtitle={
          isPeer
            ? `Average of ${done.length} of ${data.rows.length} co-founders, requested ${fmtDate(data.rows[0].created_at)}. Individual answers are not shown.`
            : `Self test from ${fmtDate(data.rows[0].completed_at ?? data.rows[0].created_at)}.`
        }
      />
      {done.length === 0 ? (
        <Card>No answers yet. You&apos;ll see the result as soon as a co-founder has answered.</Card>
      ) : (
        <>
          <InfoNote className="mb-4">
            Your weakest skills come first; that&apos;s where a reflection item helps most. Choose one (or more) to reflect on daily.
          </InfoNote>
          <Propositions test={test} scores={scores} existing={data.refs} onChosen={reload} />
          <div className="mt-6">
            <Link href={`/t/${team.id}/selfdev`} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white">
              Done: back to Self-development
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
