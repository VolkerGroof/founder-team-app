"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Badge, Button, Card, ErrorNote, Field, Input, Modal, PageHeader, Select, Spinner, useAction } from "@/components/ui";
import { REFLECTION_SOURCES, SKILL_TESTS, SkillTestKey } from "@/lib/constants";
import { fmtDate } from "@/lib/dates";
import { TEST_PARTS } from "@/lib/peerReviews";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { ReflectionItem, SkillTest } from "@/lib/types";

type Source = ReflectionItem["source"];
const TESTS: SkillTestKey[] = ["player", "leader"];

export default function NewReflectionItemPage() {
  const { team, user, members, nameOf } = useTeam();
  const router = useRouter();
  const base = `/t/${team.id}/selfdev`;
  const others = members.filter((m) => m.user_id !== user.id);
  const [ownOpen, setOwnOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [source, setSource] = useState<Source>("freestyle");
  const own = useAction();
  const request = useAction();

  const { data, reload } = useLive(
    async () =>
      check(
        await supabase().from("ft_skill_tests").select("*").eq("team_id", team.id).eq("subject_id", user.id).order("created_at", { ascending: false }),
      ) as SkillTest[],
    [team.id, user.id],
    { tables: ["ft_skill_tests"] },
  );
  if (!data) return <Spinner />;

  async function requestReview(test: SkillTestKey) {
    await request.run(async () => {
      if (!others.length) throw new Error("Your co-founders need to join the teamspace first.");
      const requestId = crypto.randomUUID();
      check(
        await supabase()
          .from("ft_skill_tests")
          .insert(
            others.flatMap((m) =>
              TEST_PARTS[test].map((part) => ({
                team_id: team.id,
                subject_id: user.id,
                reviewer_id: m.user_id,
                test: part,
                request_id: requestId,
                status: "requested",
              })),
            ),
          ),
      );
      reload();
    });
  }

  return (
    <div className="space-y-6">
      <Link href={base} className="inline-block text-sm font-semibold text-slate-500 hover:text-ink">
        ← Self-development
      </Link>
      <PageHeader
        title="Add a reflection item"
        subtitle="Find your biggest lever: take a skill test or ask your co-founders for a peer review, then choose one of the proposed reflection items."
        actions={
          <Button variant="secondary" onClick={() => setOwnOpen(true)}>
            + Add self defined reflection item
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {TESTS.map((k) => {
          const parts = TEST_PARTS[k] as readonly string[];
          const requests = new Map<string, SkillTest[]>();
          for (const t of data.filter((t) => parts.includes(t.test) && t.request_id)) requests.set(t.request_id!, [...(requests.get(t.request_id!) ?? []), t]);
          return (
            <Card key={k} className="flex flex-col">
              <h2 className="text-lg font-bold">{k === "leader" ? "Team Leader Test" : "Team Member Test"}</h2>
              <p className="mt-1 text-sm text-slate-500">{SKILL_TESTS[k].intro}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button onClick={() => router.push(`${base}/${k === "leader" ? "leader" : "member"}`)}>
                  Open the {k === "leader" ? "Team Leader" : "Team Member"} Test
                </Button>
                <Button variant="secondary" disabled={request.busy || others.length === 0} onClick={() => requestReview(k)}>
                  Request peer review
                </Button>
              </div>
              {others.length === 0 && <p className="mt-2 text-xs text-slate-400">Peer reviews are possible once your co-founders have joined.</p>}

              {requests.size > 0 && (
                <div className="mt-4 space-y-2 border-t border-line pt-3 text-sm">
                  {[...requests.entries()].map(([rid, rows]) => {
                    const done = rows.filter((r) => r.status === "done");
                    const reviewers = Array.from(new Set(rows.map((r) => r.reviewer_id)));
                    return (
                      <div key={rid} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
                        <span>Peer review · {fmtDate(rows[0].created_at)}</span>
                        <div className="flex flex-wrap gap-1">
                          {reviewers.map((rid2) => {
                            const mine = rows.filter((r) => r.reviewer_id === rid2);
                            const st = mine.every((r) => r.status === "done") ? "✓" : mine.some((r) => r.status === "declined") ? "✕" : mine.some((r) => r.status === "done") ? "½" : "…";
                            return (
                              <span key={rid2} className="flex items-center gap-1 rounded-full bg-white py-0.5 pl-0.5 pr-2 text-xs font-semibold" title={nameOf(rid2)}>
                                <Avatar name={nameOf(rid2)} userId={rid2} size={6} />
                                {st}
                              </span>
                            );
                          })}
                        </div>
                        <span className="ml-auto">
                          {done.length > 0 ? (
                            <Link href={`${base}/${k === "leader" ? "leader" : "member"}`} className="font-semibold text-brand">
                              See results →
                            </Link>
                          ) : (
                            <Badge>Waiting</Badge>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>
      <ErrorNote>{request.error}</ErrorNote>

      <Modal open={ownOpen} onClose={() => setOwnOpen(false)} title="Self defined reflection item">
        <div className="space-y-3">
          <Field label="Your reflection question">
            <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Have I led by example today?" autoFocus />
          </Field>
          <Field label="Area">
            <Select value={source} onChange={(e) => setSource(e.target.value as Source)}>
              {(Object.keys(REFLECTION_SOURCES) as Source[]).map((s) => (
                <option key={s} value={s}>
                  {REFLECTION_SOURCES[s]}
                </option>
              ))}
            </Select>
          </Field>
          <ErrorNote>{own.error}</ErrorNote>
          <Button
            disabled={own.busy || !question.trim()}
            onClick={() =>
              own.run(async () => {
                check(await supabase().from("ft_reflection_items").insert({ team_id: team.id, user_id: user.id, question: question.trim(), source }));
                router.push(base);
              })
            }
          >
            Add reflection item
          </Button>
        </div>
      </Modal>
    </div>
  );
}
