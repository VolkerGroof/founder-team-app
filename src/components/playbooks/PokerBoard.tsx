"use client";

import { useEffect, useRef, useState } from "react";
import { AgreementCard } from "@/components/playbooks/ItemCard";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Badge, Button, Card, cx, ErrorNote, Field, InfoNote, Input, Spinner, Textarea, useAction } from "@/components/ui";
import { DELEGATION_LEVELS, TOLERANCE_LEVELS } from "@/lib/constants";
import { loadPlaybook, PLAYBOOK_TABLES } from "@/lib/data";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { Chapter, Poker, PokerVote } from "@/lib/types";

interface Level {
  value: number;
  card?: string;
  name: string;
  text: string;
  img?: string;
}

export function levelsFor(kind: Poker["kind"]): Level[] {
  return kind === "delegation" ? DELEGATION_LEVELS : TOLERANCE_LEVELS;
}

const cardLabel = (l: Level | undefined) => (l ? l.card ?? String(l.value) : "–");

/** Average of the cards, leaving out "X" (pass). ★ counts as 0. */
function average(values: number[]) {
  const v = values.filter((x) => x >= 0);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function toleranceDraft(behaviour: string, avg: number | null) {
  if (avg === null) return "We agree that ";
  const b = behaviour.replace(/\s*\(.*\)\s*$/, "").replace(/\.$/, "").replace(/^One of you /i, "one of us ");
  if (avg < 1.5) return `We agree that it is fine when ${b}.`;
  if (avg < 2.5) return `We agree that we can tolerate it when ${b}, as long as `;
  if (avg < 3.5) return `We agree that when ${b}, we talk about it openly. `;
  if (avg < 4.5) return `We agree that it is not okay when ${b}. Instead, we `;
  return `We agree that it is a no-go when ${b}. `;
}

export function PokerBoard({ pokerId, chapter }: { pokerId: string; chapter?: Chapter }) {
  const { team, user, members, nameOf } = useTeam();
  const act = useAction();
  const [agreeing, setAgreeing] = useState(false);
  const prefilled = useRef<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const { data, reload } = useLive(
    async () => {
      const sb = supabase();
      const poker = check(await sb.from("ft_poker").select("*").eq("id", pokerId).single()) as Poker;
      const votes = check(await sb.from("ft_poker_votes").select("*").eq("poker_id", pokerId)) as PokerVote[];
      const voters = (check(await sb.rpc("ft_poker_voters", { p_poker: pokerId })) as { user_id: string }[]).map((v) => v.user_id);
      const pb = await loadPlaybook(team.id);
      return { poker, votes, voters, pb };
    },
    [pokerId, team.id],
    { tables: ["ft_poker", "ft_poker_votes", ...PLAYBOOK_TABLES], intervalMs: 3000 },
  );

  // Pre-fill the playbook item as soon as the cards are revealed (once per round)
  const draftKey = data?.poker.revealed ? `${data.poker.id}-${data.poker.round}` : null;
  useEffect(() => {
    if (!draftKey || prefilled.current === draftKey) return;
    prefilled.current = draftKey;
    openAgreement();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  // Reveal the cards automatically as soon as everyone has chosen
  const everyoneChose = !!data && !data.poker.revealed && !data.poker.playbook_item_id && members.every((m) => data.voters.includes(m.user_id));
  useEffect(() => {
    if (!everyoneChose || !data) return;
    supabase().from("ft_poker").update({ revealed: true }).eq("id", data.poker.id).eq("round", data.poker.round).then(() => reload());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [everyoneChose]);

  if (!data) return <Spinner />;
  const { poker, votes, voters, pb } = data;
  const levels = levelsFor(poker.kind);
  const levelOf = (v: number) => levels.find((l) => l.value === v);
  const round = votes.filter((v) => v.round === poker.round);
  const myVote = round.find((v) => v.user_id === user.id)?.value;
  const allVoted = members.every((m) => voters.includes(m.user_id));
  const previous = votes.filter((v) => v.round < poker.round);
  const avg = average(round.map((v) => v.value));
  const linkedItem = poker.playbook_item_id ? pb.items.find((i) => i.id === poker.playbook_item_id) : undefined;
  const itemChapter: Chapter = chapter ?? poker.chapter ?? (poker.kind === "tolerance" ? "mission" : "collab");

  async function vote(value: number) {
    await act.run(async () => {
      check(
        await supabase()
          .from("ft_poker_votes")
          .upsert({ poker_id: poker.id, user_id: user.id, round: poker.round, value }, { onConflict: "poker_id,user_id,round" }),
      );
      reload();
    });
  }

  async function updatePoker(patch: Partial<Poker>) {
    await act.run(async () => {
      check(await supabase().from("ft_poker").update(patch).eq("id", poker.id));
      reload();
    });
  }

  function openAgreement() {
    setTitle(poker.topic.replace(/\s*\(.*\)\s*$/, "").replace(/\.$/, ""));
    if (poker.kind === "tolerance") setBody(toleranceDraft(poker.topic, avg));
    else {
      const l = avg !== null ? levelOf(Math.round(avg)) : undefined;
      setBody(l ? `We agree that for "${poker.topic}" we use delegation level ${l.value} (${l.name}): ${l.text}.` : "We agree that ");
    }
    setAgreeing(true);
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={poker.kind === "delegation" ? "bg-sky-100 text-sky-800" : "bg-amber-100 text-amber-800"}>
            {poker.kind === "delegation" ? "Delegation poker" : "Tolerance poker"}
          </Badge>
          {poker.round > 1 && <Badge>Vote {poker.round}</Badge>}
          {linkedItem && <Badge className="bg-emerald-100 text-emerald-800">Agreement written</Badge>}
        </div>
        <h2 className="mt-2 text-2xl font-extrabold">{poker.topic}</h2>
        {poker.context && <p className="mt-1 text-slate-500">{poker.context}</p>}
      </div>

      {!poker.revealed && !linkedItem && (
        <>
          <InfoNote>Everyone picks a card secretly. When all have chosen, the cards are revealed together.</InfoNote>
          <div className={cx("grid gap-3", poker.kind === "tolerance" ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-4 lg:grid-cols-7")}>
            {levels.map((l) =>
              l.img ? (
                <button
                  key={l.value}
                  onClick={() => vote(l.value)}
                  disabled={act.busy}
                  title={`${l.value} · ${l.name}: ${l.text}`}
                  className={cx(
                    "overflow-hidden rounded-2xl transition",
                    myVote === l.value ? "-translate-y-2 ring-4 ring-brand shadow-xl" : myVote != null ? "opacity-60 hover:opacity-100" : "hover:-translate-y-1 hover:shadow-lg",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={l.img} alt={`${l.value} ${l.name}`} className="block w-full" />
                </button>
              ) : (
              <button
                key={l.value}
                onClick={() => vote(l.value)}
                disabled={act.busy}
                className={cx(
                  "flex min-h-32 flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition",
                  myVote === l.value ? "-translate-y-1 border-brand bg-brand text-white shadow-lg" : "border-line bg-white hover:border-brand",
                )}
              >
                <span className="text-3xl font-extrabold">{cardLabel(l)}</span>
                <span className="mt-1 text-sm font-bold">{l.name}</span>
                <span className={cx("mt-1 text-[11px] leading-tight", myVote === l.value ? "text-white/80" : "text-slate-500")}>{l.text}</span>
              </button>
              ),
            )}
          </div>
        </>
      )}

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">{poker.revealed ? "Cards on the table" : "Who has chosen"}</h3>
          <div className="flex flex-wrap gap-2">
            {!poker.revealed && !linkedItem && (
              <Button
                size="sm"
                variant={allVoted ? "primary" : "secondary"}
                disabled={voters.length === 0}
                onClick={() => (allVoted || confirm("Not everyone has chosen yet. Reveal anyway?")) && updatePoker({ revealed: true })}
              >
                Reveal cards
              </Button>
            )}
            {poker.revealed && !linkedItem && (
              <>
                <Button size="sm" variant="secondary" onClick={() => updatePoker({ round: poker.round + 1, revealed: false })}>
                  Vote again
                </Button>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-4">
          {members.map((m) => {
            const v = round.find((x) => x.user_id === m.user_id);
            const hasVoted = voters.includes(m.user_id);
            return (
              <div key={m.user_id} className="flex flex-col items-center gap-2">
                {poker.revealed && v && levelOf(v.value)?.img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={levelOf(v.value)!.img} alt={levelOf(v.value)!.name} className="h-36 w-auto rounded-xl shadow" />
                ) : poker.revealed && v && levelOf(v.value) ? (
                  <div className="flex min-h-32 w-32 flex-col items-center justify-center rounded-2xl border-2 border-brand bg-brand-soft p-3 text-center">
                    <span className="text-3xl font-extrabold text-brand-dark">{cardLabel(levelOf(v.value))}</span>
                    <span className="mt-1 text-sm font-bold">{levelOf(v.value)!.name}</span>
                    <span className="mt-1 text-[11px] leading-tight text-slate-600">{levelOf(v.value)!.text}</span>
                  </div>
                ) : (
                <div
                  className={cx(
                    "flex h-20 w-14 items-center justify-center rounded-xl border-2 text-2xl font-extrabold",
                    poker.revealed && v ? "border-brand bg-brand-soft text-brand-dark" : hasVoted ? "border-brand bg-brand text-white" : "border-dashed border-line text-slate-300",
                  )}
                >
                  {poker.revealed ? (v ? cardLabel(levelOf(v.value)) : "–") : hasVoted ? "✓" : "?"}
                </div>
                )}
                <div className="flex items-center gap-1 text-sm font-semibold">
                  <Avatar name={m.display_name} userId={m.user_id} size={6} />
                  {m.display_name}
                </div>
              </div>
            );
          })}
        </div>
        {poker.revealed && avg !== null && (
          <p className="mt-4 text-sm text-slate-500">
            Average: <b className="text-ink">{avg.toFixed(1)}</b>          </p>
        )}
        {poker.revealed && poker.kind === "tolerance" && !linkedItem && (
          <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <b>Discuss:</b> Talk about the highest and the lowest card first. What would you definitely <i>not</i> tolerate?
          </div>
        )}
        {poker.revealed && poker.kind === "delegation" && !linkedItem && (
          <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <b>Discuss:</b> Talk about the highest and the lowest card first. Then establish an agreement for your playbook (Collab Game): who decides what, and how the others are involved.
          </div>
        )}
      </Card>

      {poker.revealed && !linkedItem && (
        <Card className="border-emerald-200">
          <h3 className="mb-3 font-bold">Add a new Playbook Item</h3>
          <div className="space-y-3">
            <Field label="Title">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="Agreement" hint={avg !== null ? "(suggested from the average card, edit freely)" : undefined}>
              <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} />
            </Field>
            <div className="flex gap-2">
              <Button
                variant="success"
                disabled={act.busy || !title.trim() || !body.trim()}
                onClick={() =>
                  act.run(async () => {
                    const sb = supabase();
                    const item = check(
                      await sb
                        .from("ft_playbook_items")
                        .insert({
                          team_id: team.id,
                          chapter: itemChapter,
                          title: title.trim(),
                          body: body.trim(),
                          status: "experiment",
                          created_by: user.id,
                        })
                        .select()
                        .single(),
                    );
                    check(
                      await sb
                        .from("ft_poker")
                        .update({ agreed_value: avg !== null ? Math.round(avg) : null, playbook_item_id: item.id })
                        .eq("id", poker.id),
                    );
                    setAgreeing(false);
                    reload();
                  })
                }
              >
                Propose agreement
              </Button>
            </div>
          </div>
        </Card>
      )}

      {linkedItem && <AgreementCard item={linkedItem} pb={pb} onChanged={reload} />}

      {previous.length > 0 && (
        <details className="text-sm text-slate-500">
          <summary className="cursor-pointer font-semibold">Earlier votes</summary>
          <div className="mt-2 space-y-1">
            {Array.from(new Set(previous.map((v) => v.round))).map((r) => (
              <div key={r}>
                Vote {r}:{" "}
                {previous
                  .filter((v) => v.round === r)
                  .map((v) => `${nameOf(v.user_id)} ${cardLabel(levelOf(v.value))}`)
                  .join(" · ")}
              </div>
            ))}
          </div>
        </details>
      )}
      <ErrorNote>{act.error}</ErrorNote>
    </div>
  );
}

export function NewPokerForm({
  kind,
  sessionId,
  chapter,
  onCreated,
}: {
  kind: Poker["kind"];
  sessionId?: string;
  chapter?: Chapter;
  onCreated: (id: string) => void;
}) {
  const { team, user } = useTeam();
  const [topic, setTopic] = useState("");
  const [context, setContext] = useState("");
  const { busy, error, run } = useAction();
  return (
    <div className="space-y-3">
      <Field label={kind === "delegation" ? "Decision area" : "Behaviour"}>
        <Input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={kind === "delegation" ? "e.g. Hiring developers" : "e.g. One of you answers messages only once a day."}
        />
      </Field>
      {kind === "delegation" && (
        <Field label="Between whom?" hint="(optional)">
          <Input value={context} onChange={(e) => setContext(e.target.value)} placeholder="e.g. CEO ↔ other founders, founders ↔ product team" />
        </Field>
      )}
      <ErrorNote>{error}</ErrorNote>
      <Button
        disabled={busy || !topic.trim()}
        onClick={() =>
          run(async () => {
            const row = check(
              await supabase()
                .from("ft_poker")
                .insert({
                  team_id: team.id,
                  kind,
                  topic: topic.trim(),
                  context: context.trim(),
                  chapter: chapter ?? null,
                  session_id: sessionId ?? null,
                  created_by: user.id,
                })
                .select()
                .single(),
            );
            setTopic("");
            setContext("");
            onCreated(row.id);
          })
        }
      >
        Start vote
      </Button>
    </div>
  );
}
