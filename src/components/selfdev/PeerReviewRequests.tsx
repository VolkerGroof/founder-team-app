"use client";

import Link from "next/link";
import { useTeam } from "@/components/TeamContext";
import { Avatar } from "@/components/ui";
import { useLive } from "@/lib/hooks";
import { byPartOrder, PART_TITLES, partOf, TEST_NAMES } from "@/lib/peerReviews";
import { supabase } from "@/lib/supabase";
import type { SkillTest } from "@/lib/types";

/** Banner listing peer reviews co-founders asked me to answer. Renders nothing if there are none. */
export function PeerReviewRequests() {
  const { team, user, nameOf } = useTeam();
  const { data } = useLive(
    async () => {
      const { data } = await supabase()
        .from("ft_skill_tests")
        .select("*")
        .eq("team_id", team.id)
        .eq("reviewer_id", user.id)
        .neq("subject_id", user.id)
        .eq("status", "requested")
        .order("created_at");
      return (data ?? []) as SkillTest[];
    },
    [team.id, user.id],
    { tables: ["ft_skill_tests"] },
  );
  if (!data?.length) return null;

  // One line per co-founder and test (a request has two parts; the same test requested twice shows once)
  const groups = new Map<string, SkillTest[]>();
  for (const r of data) {
    const k = `${r.subject_id}:${partOf(r.test) ?? r.test}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  return (
    <div className="space-y-2 rounded-2xl border border-violet-200 bg-violet-50 p-4">
      <div className="text-sm font-bold text-violet-900">Your co-founders ask for your peer review</div>
      {[...groups.values()].map((rows) => {
        const first = [...rows].sort(byPartOrder)[0];
        const part = partOf(first.test);
        return (
          <Link
            key={first.id}
            href={`/t/${team.id}/selfdev/review/${first.id}`}
            className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 text-sm hover:shadow"
          >
            <Avatar name={nameOf(first.subject_id)} userId={first.subject_id} size={8} />
            <span className="flex-1">
              <b>{nameOf(first.subject_id)}</b> · {part ? PART_TITLES[part] : TEST_NAMES[first.test]}
              {new Set(rows.map((r) => r.test)).size > 1 && (
                <span className="text-slate-400"> · {new Set(rows.map((r) => r.test)).size} parts left</span>
              )}
            </span>
            <span className="font-semibold text-violet-700">Answer →</span>
          </Link>
        );
      })}
    </div>
  );
}
