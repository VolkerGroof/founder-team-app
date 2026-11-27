"use client";

import { useState } from "react";
import { EntryCard } from "@/components/journal/EntryCard";
import { EntryForm } from "@/components/journal/EntryForm";
import { ReflectionItemEditor } from "@/components/selfdev/ReflectionItemEditor";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, Empty, Spinner, Tabs } from "@/components/ui";
import { REFLECTION_SOURCES } from "@/lib/constants";
import { loadMyEntries, loadReflectionItems, setSessionStatus } from "@/lib/data";
import { addDays, fmtDate, toISODate } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import { NavButtons, SessionProps, setShared, Stepper } from "./kit";

export function SelfSession({ session, reload }: SessionProps) {
  const { team, user } = useTeam();
  const step: string = session.state.step ?? "review";
  const go = (patch: Record<string, unknown>) => setShared(session, patch, reload);
  const [days, setDays] = useState<"7" | "14" | "42">("7");
  const [learningKey, setLearningKey] = useState(0);

  const { data, reload: reloadData } = useLive(
    async () => {
      const from = toISODate(addDays(new Date(), -Number(days)));
      const [entries, refs] = await Promise.all([loadMyEntries(team.id, user.id, from), loadReflectionItems(team.id, user.id)]);
      return { entries, refs };
    },
    [team.id, user.id, days],
  );
  if (!data) return <Spinner />;

  const personal = data.entries.filter((e) => e.category === "personal");
  const team_ = data.entries.filter((e) => e.category !== "personal");
  const steps = [
    { key: "review", label: "Review" },
    { key: "learnings", label: "Learnings" },
    { key: "items", label: "Reflection items" },
    { key: "done", label: "Close" },
  ];

  return (
    <div>
      <Stepper steps={steps} current={step} />
      {step === "review" && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Review your journal</h2>
              <p className="text-slate-500">Read slowly. What patterns do you see? What surprises you?</p>
            </div>
            <Tabs<"7" | "14" | "42">
              value={days}
              onChange={setDays}
              options={[
                { value: "7", label: "1 week" },
                { value: "14", label: "2 weeks" },
                { value: "42", label: "6 weeks" },
              ]}
            />
          </div>
          {data.refs
            .filter((r) => r.active)
            .map((r) => {
              const answers = personal.filter((e) => e.reflection_item_id === r.id);
              return (
                <div key={r.id} className="mt-6">
                  <h3 className="mb-2 font-bold">
                    {r.question} <span className="font-normal text-slate-400">({answers.length})</span>
                  </h3>
                  {answers.length ? (
                    <div className="grid gap-2 md:grid-cols-2">
                      {answers.map((a) => (
                        <div key={a.id}>
                          <div className="mb-1 text-xs text-slate-400">{fmtDate(a.entry_date)}</div>
                          <EntryCard entry={a} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">No reflections in this period.</p>
                  )}
                </div>
              );
            })}
          <div className="mt-6">
            <h3 className="mb-2 font-bold">Free personal notes</h3>
            {personal.filter((e) => !e.reflection_item_id).length ? (
              <div className="grid gap-2 md:grid-cols-2">
                {personal
                  .filter((e) => !e.reflection_item_id)
                  .map((a) => (
                    <EntryCard key={a.id} entry={a} />
                  ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">None in this period.</p>
            )}
          </div>
          {team_.length > 0 && (
            <details className="mt-6">
              <summary className="cursor-pointer font-bold">Your team entries in this period ({team_.length})</summary>
              <div className="mt-2 grid gap-2 md:grid-cols-2">
                {team_.map((a) => (
                  <EntryCard key={a.id} entry={a} />
                ))}
              </div>
            </details>
          )}
          <NavButtons onNext={() => go({ step: "learnings" })} />
        </Card>
      )}

      {step === "learnings" && (
        <Card>
          <h2 className="text-xl font-bold">What did you learn? What did you gain?</h2>
          <p className="mb-4 text-slate-500">Capture your learnings. You can share them in the next open selfwork session.</p>
          <EntryForm
            key={learningKey}
            initial={{ category: "personal", is_learning: true }}
            experiments={[]}
            reflectionItems={data.refs}
            fixedCategory
            submitLabel="Save learning"
            onSaved={() => {
              setLearningKey((k) => k + 1);
              reloadData();
            }}
          />
          <div className="mt-6 space-y-2">
            {personal
              .filter((e) => e.is_learning)
              .map((e) => (
                <EntryCard key={e.id} entry={e} />
              ))}
          </div>
          <NavButtons onBack={() => go({ step: "review" })} onNext={() => go({ step: "items" })} />
        </Card>
      )}

      {step === "items" && (
        <Card>
          <h2 className="text-xl font-bold">Your reflection items</h2>
          <p className="mb-4 text-slate-500">Keep, retire, or develop new ones from your Team Play and your Leader Play.</p>
          <div className="space-y-2">
            {data.refs.filter((r) => r.active).length === 0 && <Empty>No active reflection items.</Empty>}
            {data.refs
              .filter((r) => r.active)
              .map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
                  <Badge className="bg-violet-100 text-violet-800">{REFLECTION_SOURCES[r.source]}</Badge>
                  <span className="flex-1 font-semibold">{r.question}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      check(await supabase().from("ft_reflection_items").update({ active: false, retired_at: new Date().toISOString() }).eq("id", r.id));
                      reloadData();
                    }}
                  >
                    Retire
                  </Button>
                </div>
              ))}
          </div>
          <div className="mt-6 rounded-2xl bg-slate-50 p-4">
            <h3 className="mb-3 font-bold">New reflection item</h3>
            <ReflectionItemEditor onDone={reloadData} />
          </div>
          <NavButtons onBack={() => go({ step: "learnings" })} onNext={() => go({ step: "done" })} nextLabel="Finish →" />
        </Card>
      )}

      {step === "done" && (
        <Card className="text-center">
          <h2 className="text-xl font-bold">Well done</h2>
          <p className="mt-1 text-slate-500">Your self session is complete.</p>
          <div className="mt-6 flex justify-center gap-2">
            {session.status !== "done" && <Button onClick={async () => { await setSessionStatus(session.id, "done"); reload(); }}>Complete session</Button>}
          </div>
        </Card>
      )}
    </div>
  );
}
