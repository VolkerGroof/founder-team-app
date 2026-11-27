"use client";

import { useEffect, useRef, useState } from "react";
import { PokerBoard } from "@/components/playbooks/PokerBoard";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Badge, Button, Card, cx, Empty, ErrorNote, Field, Input, Spinner, useAction } from "@/components/ui";
import { DELEGATION_LEVELS } from "@/lib/constants";
import { setSessionStatus } from "@/lib/data";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { Poker } from "@/lib/types";
import { NavButtons, Rules, SessionProps, setShared, Stepper } from "./kit";

const STEPS = [
  { key: "intro", label: "Explanation" },
  { key: "areas", label: "Decision areas" },
  { key: "poker", label: "Poker & decide" },
  { key: "done", label: "Close" },
];

export function DelegationPokerSession({ session, reload }: SessionProps) {
  const { team, user, members, nameOf } = useTeam();
  const st = session.state;
  const step: string = st.step ?? "intro";
  const go = (patch: Record<string, unknown>) => setShared(session, patch, reload);
  const [topic, setTopic] = useState("");
  const [context, setContext] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editTopic, setEditTopic] = useState("");
  const [editContext, setEditContext] = useState("");
  const act = useAction();

  const { data, reload: reloadData } = useLive(
    async () =>
      check(await supabase().from("ft_poker").select("*").eq("team_id", team.id).eq("session_id", session.id).order("created_at")) as Poker[],
    [team.id, session.id],
    { tables: ["ft_poker"], intervalMs: 3000 },
  );
  // Everyone marks "ready" after adding their decision areas; then all move to the poker together.
  const readyKey = (uid: string) => `dp_ready_${uid}`;
  const ready = members.filter((m) => st[readyKey(m.user_id)]).map((m) => m.user_id);
  const allReady = members.every((m) => ready.includes(m.user_id));
  const advancing = useRef(false);
  useEffect(() => {
    if (step !== "areas" || !allReady || !data?.length || advancing.current) return;
    advancing.current = true;
    setShared(session, { step: "poker", pokerId: data[0].id }, reload).finally(() => (advancing.current = false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, allReady, data?.length]);

  if (!data) return <Spinner />;

  const idx = Math.max(0, data.findIndex((p) => p.id === st.pokerId));
  const current = data[idx];
  const decided = data.filter((p) => p.playbook_item_id).length;

  let content: React.ReactNode = null;

  if (step === "intro") {
    content = (
      <Card>
        <h2 className="text-xl font-bold">Delegation poker</h2>
        <p className="mt-2 max-w-3xl text-slate-600">
          Delegation is not black and white. Between &quot;I decide alone&quot; and &quot;you decide alone&quot; there are seven levels.
          In delegation poker you clarify, for each important decision area, who decides and how much the others are involved. First
          you collect the decision areas, then everyone secretly picks a level, you reveal the cards together, discuss the
          differences and establish a playbook item for the Collab Game.
        </p>
        <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {DELEGATION_LEVELS.map((l) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={l.value} src={l.img} alt={`${l.value} ${l.name}: ${l.text}`} className="w-full rounded-xl shadow-sm" />
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-400">Delegation poker cards: Management 3.0 (management30.com/delegation-poker)</p>
        <div className="mt-5">
          <Rules
            items={[
              "Name the decision area concretely, and say between whom the decision is delegated (e.g. CEO ↔ other founders).",
              "Pick your card alone. Nobody shows their card before everyone has chosen.",
              "Discuss the highest and the lowest card first. Then establish a playbook item for the Collab Game together.",
            ]}
          />
        </div>
        <NavButtons onNext={() => go({ step: "areas" })} nextLabel="Collect decision areas →" />
      </Card>
    );
  }

  if (step === "areas") {
    content = (
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <h2 className="text-xl font-bold">Decision areas</h2>
          <p className="mb-4 text-slate-500">Collect the decisions you want to clarify, e.g. hiring, pricing, spending above €5,000, product roadmap.</p>
          {data.length === 0 ? (
            <Empty>No decision areas yet. Add the first one on the right.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {data.map((p, i) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <span className="text-sm font-bold text-slate-400">{i + 1}.</span>
                  {editId === p.id ? (
                    <div className="flex flex-1 flex-wrap gap-2">
                      <Input className="min-w-40 flex-1 !py-1.5" value={editTopic} onChange={(e) => setEditTopic(e.target.value)} autoFocus />
                      <Input className="min-w-40 flex-1 !py-1.5" value={editContext} onChange={(e) => setEditContext(e.target.value)} placeholder="Between whom? (optional)" />
                      <Button
                        size="sm"
                        disabled={!editTopic.trim()}
                        onClick={() =>
                          act.run(async () => {
                            check(await supabase().from("ft_poker").update({ topic: editTopic.trim(), context: editContext.trim() }).eq("id", p.id));
                            setEditId(null);
                            reloadData();
                          })
                        }
                      >
                        Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1">
                        <div className="font-semibold">{p.topic}</div>
                        {p.context && <div className="text-xs text-slate-500">{p.context}</div>}
                      </div>
                      <span className="text-xs text-slate-400">{nameOf(p.created_by)}</span>
                      <button
                        className="text-sm font-semibold text-slate-400 hover:text-ink"
                        onClick={() => {
                          setEditId(p.id);
                          setEditTopic(p.topic);
                          setEditContext(p.context);
                        }}
                      >
                        Edit
                      </button>
                    </>
                  )}
                  <button
                    className="text-sm text-slate-400 hover:text-rose-600"
                    onClick={() =>
                      confirm(`Remove "${p.topic}"?`) &&
                      act.run(async () => {
                        check(await supabase().from("ft_poker").delete().eq("id", p.id));
                        reloadData();
                      })
                    }
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 border-t border-line pt-4">
            <div className="mb-3 flex flex-wrap gap-2">
              {members.map((m) => (
                <span
                  key={m.user_id}
                  className={cx(
                    "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold",
                    ready.includes(m.user_id) ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500",
                  )}
                >
                  <Avatar name={m.display_name} userId={m.user_id} size={6} />
                  {m.display_name} {ready.includes(m.user_id) ? "✓ ready" : "· adding…"}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" onClick={() => go({ step: "intro" })}>
                ← Back
              </Button>
              {ready.includes(user.id) ? (
                <Button variant="secondary" onClick={() => go({ [readyKey(user.id)]: false })}>
                  I want to add more
                </Button>
              ) : (
                <Button variant="success" disabled={data.length === 0} onClick={() => go({ [readyKey(user.id)]: true })}>
                  ✓ I&apos;m ready
                </Button>
              )}
            </div>
            <p className="mt-2 text-right text-xs text-slate-400">The poker starts for everyone as soon as all founders are ready.</p>
          </div>
        </Card>
        <Card>
          <h3 className="mb-3 font-bold">Add a decision area</h3>
          <div className="space-y-3">
            <Field label="Decision area">
              <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Hiring developers" />
            </Field>
            <Field label="Between whom?" hint="(optional)">
              <Input value={context} onChange={(e) => setContext(e.target.value)} placeholder="e.g. CEO ↔ other founders" />
            </Field>
            <ErrorNote>{act.error}</ErrorNote>
            <Button
              disabled={act.busy || !topic.trim()}
              onClick={() =>
                act.run(async () => {
                  check(
                    await supabase().from("ft_poker").insert({
                      team_id: team.id,
                      kind: "delegation",
                      chapter: "collab",
                      topic: topic.trim(),
                      context: context.trim(),
                      session_id: session.id,
                      created_by: user.id,
                    }),
                  );
                  setTopic("");
                  setContext("");
                  reloadData();
                })
              }
            >
              Add
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (step === "poker") {
    content = current ? (
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <Badge>
            Decision area {idx + 1} of {data.length}
          </Badge>
          <PokerBoard key={current.id} pokerId={current.id} chapter="collab" />
          <NavButtons
            onBack={() => (idx > 0 ? go({ pokerId: data[idx - 1].id }) : go({ step: "areas" }))}
            onNext={() => (idx < data.length - 1 ? go({ pokerId: data[idx + 1].id }) : go({ step: "done" }))}
            nextDisabled={!current.playbook_item_id}
            nextLabel={idx < data.length - 1 ? "Next decision area →" : "Finish →"}
          />
          {!current.playbook_item_id && <p className="text-right text-xs text-slate-400">Continue once you have established a playbook item for this decision area.</p>}
        </div>
        <Card className="!p-3 lg:sticky lg:top-6 lg:self-start">
          <div className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-slate-400">Decision areas</div>
          {data.map((p, i) => (
            <button
              key={p.id}
              onClick={() => go({ pokerId: p.id })}
              className={cx("flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm", i === idx ? "bg-brand-soft font-semibold" : "hover:bg-slate-50")}
            >
              <span className="truncate">{p.topic}</span>
              {p.playbook_item_id && <span className="shrink-0 text-xs font-bold text-emerald-600">✓ in playbook</span>}
            </button>
          ))}
        </Card>
      </div>
    ) : (
      <Empty>No decision areas.</Empty>
    );
  }

  if (step === "done") {
    content = (
      <Card>
        <h2 className="text-xl font-bold">Your delegation agreements</h2>
        <p className="mb-4 text-slate-500">
          {decided} of {data.length} decision areas have a playbook item in the Collab Game.
        </p>
        <ul className="divide-y divide-line">
          {data.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <span
                className={cx(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-extrabold",
                  p.playbook_item_id ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-400",
                )}
              >
                {p.playbook_item_id ? "✓" : "–"}
              </span>
              <div className="flex-1">
                <div className="font-semibold">{p.topic}</div>
                {p.context && <div className="text-xs text-slate-500">{p.context}</div>}
              </div>
              <span className="text-sm font-semibold text-slate-600">{p.playbook_item_id ? "Playbook item established" : "no agreement yet"}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex justify-center">
          {session.status !== "done" && (
            <Button
              onClick={async () => {
                await setSessionStatus(session.id, "done");
                reload();
              }}
            >
              End session
            </Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <div>
      <Stepper steps={STEPS} current={step} />
      {content}
    </div>
  );
}
