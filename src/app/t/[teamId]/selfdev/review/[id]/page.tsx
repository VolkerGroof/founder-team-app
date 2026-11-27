"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AttitudeTestForm } from "@/components/selfdev/Attitude";
import { SkillsTestForm } from "@/components/selfdev/LeaderSkills";
import { BEHAVIOR_ITEMS } from "@/components/selfdev/MemberBehavior";
import { SkillTestForm } from "@/components/selfdev/SkillTest";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, Empty, InfoNote, PageHeader, Spinner } from "@/components/ui";
import { SkillTestKey } from "@/lib/constants";
import { useLive } from "@/lib/hooks";
import { LEADER_ATTITUDE } from "@/lib/leaderAttitude";
import { MEMBER_ATTITUDE } from "@/lib/memberAttitude";
import { byPartOrder, PART_TITLES, partOf, TEST_NAMES } from "@/lib/peerReviews";
import { check, supabase } from "@/lib/supabase";
import type { SkillTest } from "@/lib/types";

/** A co-founder answers a peer review request about someone else: both parts of the test, one after the other. */
export default function PeerReviewPage() {
  const { id } = useParams<{ id: string }>();
  const { team, user, nameOf } = useTeam();
  const router = useRouter();
  const { data } = useLive(
    async () => {
      const sb = supabase();
      const row = (check(await sb.from("ft_skill_tests").select("*").eq("id", id).eq("reviewer_id", user.id)) as SkillTest[])[0] ?? null;
      if (!row) return { row: null, siblings: [] as SkillTest[] };
      const siblings = row.request_id
        ? (check(
            await sb.from("ft_skill_tests").select("*").eq("request_id", row.request_id).eq("reviewer_id", user.id).order("created_at"),
          ) as SkillTest[])
        : [row];
      return { row, siblings };
    },
    [id, user.id],
  );
  if (data === undefined) return <Spinner />;
  const back = (
    <Link href={`/t/${team.id}/selfdev`} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
      ← Self-development
    </Link>
  );
  const row = data.row;
  if (!row) return <div>{back}<Empty>This peer review request doesn&apos;t exist.</Empty></div>;
  const name = nameOf(row.subject_id);
  const part = partOf(row.test);
  // Keep the order of the test parts (attitude first)
  const siblings = [...data.siblings].sort(byPartOrder);
  const stepNo = siblings.findIndex((s) => s.id === row.id) + 1;

  const sendLabel = siblings.some((s) => s.id !== row.id && s.status === "requested") ? "Send results & continue" : "Send results";

  async function submit(answers: Record<string, number>) {
    const sb = supabase();
    check(await sb.from("ft_skill_tests").update({ answers, status: "done", completed_at: new Date().toISOString() }).eq("id", row!.id));
    // The same test requested twice by mistake: answer the duplicates with the same answers
    check(
      await sb
        .from("ft_skill_tests")
        .update({ answers, status: "done", completed_at: new Date().toISOString() })
        .eq("subject_id", row!.subject_id)
        .eq("reviewer_id", user.id)
        .eq("test", row!.test)
        .eq("status", "requested"),
    );
    const next = siblings.find((s) => s.id !== row!.id && s.status === "requested");
    router.push(next ? `/t/${team.id}/selfdev/review/${next.id}` : `/t/${team.id}/selfdev`);
  }

  const form =
    row.test === "leader_attitude" || row.test === "member_attitude" ? (
      <AttitudeTestForm key={row.id} def={row.test === "leader_attitude" ? LEADER_ATTITUDE : MEMBER_ATTITUDE} submitLabel={sendLabel} onSubmit={submit} />
    ) : row.test === "leader_skills" ? (
      <SkillsTestForm key={row.id} submitLabel={sendLabel} onSubmit={submit} />
    ) : row.test === "member_behavior" ? (
      <SkillsTestForm key={row.id} items={BEHAVIOR_ITEMS} submitLabel={sendLabel} onSubmit={submit} />
    ) : (
      <SkillTestForm key={row.id} test={row.test as SkillTestKey} subjectName={name} submitLabel={`Send to ${name}`} onSubmit={submit} />
    );

  return (
    <div className="mx-auto max-w-3xl">
      {back}
      <PageHeader
        title={`Peer review for ${name}`}
        subtitle={`${part ? PART_TITLES[part] : TEST_NAMES[row.test]}. ${name} sees your answers with your name. Be honest and kind.`}
      />
      {siblings.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {siblings.map((s, i) => (
            <Badge key={s.id} className={s.id === row.id ? "bg-brand text-white" : s.status === "done" ? "bg-emerald-100 text-emerald-800" : ""}>
              {s.status === "done" ? "✓" : i + 1} · {TEST_NAMES[s.test]}
            </Badge>
          ))}
        </div>
      )}
      {row.status === "done" ? (
        <Card>Thank you. You have already answered this part.</Card>
      ) : (
        <>
          {part && (
            <InfoNote className="mb-4">
              Part {stepNo} of {siblings.length}: {TEST_NAMES[row.test]}. The questions are written from {name}&apos;s view. Answer them the way
              you experience {name}: what does {name} really do?
            </InfoNote>
          )}
          {form}
          <Button
            variant="ghost"
            className="mt-2"
            onClick={async () => {
              if (!confirm(`Decline this peer review for ${name}?`)) return;
              const tests = siblings.map((s) => s.test);
              check(
                await supabase()
                  .from("ft_skill_tests")
                  .update({ status: "declined" })
                  .eq("subject_id", row.subject_id)
                  .eq("reviewer_id", user.id)
                  .in("test", tests)
                  .eq("status", "requested"),
              );
              router.push(`/t/${team.id}/selfdev`);
            }}
          >
            Decline
          </Button>
        </>
      )}
    </div>
  );
}
