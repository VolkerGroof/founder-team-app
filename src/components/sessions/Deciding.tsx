"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ItemEditor } from "@/components/playbooks/ItemCard";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Badge, Button, Card, cx, Empty, ErrorNote, Field, InfoNote, Input, Modal, Select, Spinner, Textarea, useAction } from "@/components/ui";
import { CHAPTER_ORDER, CHAPTERS } from "@/lib/constants";
import { setSessionStatus } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { Chapter, DecisionAlternative, DecisionComment, DecisionInput, DecisionVote } from "@/lib/types";
import { Rules, SessionProps, setShared, Stepper } from "./kit";

const STEPS = [
  { key: "prep", label: "Preparation" },
  { key: "voting", label: "Voting" },
  { key: "results", label: "Results" },
  { key: "done", label: "Decision" },
];

/** 1 = veto … 10 = full agreement */
const POINTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** A founder can write several proposals; they are stored in one text field, separated by this marker. */
const PROPOSAL_SEP = "\n---\n";
const splitProposals = (text: string) => text.split(PROPOSAL_SEP).map((p) => p.trim()).filter(Boolean);

export function Deciding({ session, reload }: SessionProps) {
  const { user, members } = useTeam();
  const st = session.state;
  const rawStep: string = st.step ?? "prep";
  const step = rawStep === "alternatives" ? "voting" : rawStep === "acceptance" ? "results" : rawStep;
  const round: number = st.round ?? 1;
  const act = useAction();
  const go = (patch: Record<string, unknown>) => act.run(() => setShared(session, patch, reload));
  const revealing = useRef(false);

  const { data, reload: reloadData } = useLive(
    async () => {
      const sb = supabase();
      const [inputs, authors, comments, alternatives, rounds, votes, voters] = await Promise.all([
        sb.from("ft_decision_inputs").select("*").eq("session_id", session.id),
        sb.rpc("ft_input_authors", { p_session: session.id }),
        sb.from("ft_decision_comments").select("*").eq("session_id", session.id).order("created_at"),
        sb.from("ft_decision_alternatives").select("*").eq("session_id", session.id).order("created_at"),
        sb.from("ft_decision_rounds").select("*").eq("session_id", session.id),
        sb.from("ft_decision_votes").select("*").eq("session_id", session.id),
        sb.rpc("ft_decision_voters", { p_session: session.id, p_round: round }),
      ]);
      return {
        inputs: check(inputs) as DecisionInput[],
        authors: (check(authors) as { user_id: string }[]).map((a) => a.user_id),
        comments: check(comments) as DecisionComment[],
        alternatives: check(alternatives) as DecisionAlternative[],
        rounds: check(rounds) as { round: number; votes_revealed: boolean }[],
        votes: check(votes) as DecisionVote[],
        voters: (check(voters) as { user_id: string }[]).map((v) => v.user_id),
        /** The round these voters belong to (data can lag behind right after "Vote again") */
        loadedRound: round,
      };
    },
    [session.id, round],
    {
      tables: ["ft_decision_inputs", "ft_decision_comments", "ft_decision_alternatives", "ft_decision_rounds", "ft_decision_votes"],
      intervalMs: 2000,
    },
  );

  // When everyone has given their points: reveal the table for everybody and move on to the discussion
  const allVoted = !!data && data.loadedRound === round && members.every((m) => data.voters.includes(m.user_id));
  useEffect(() => {
    if (step !== "voting" || !allVoted || revealing.current) return;
    revealing.current = true;
    (async () => {
      try {
        await supabase().from("ft_decision_rounds").upsert({ session_id: session.id, round, votes_revealed: true });
        await setShared(session, { step: "results" }, reload);
      } finally {
        revealing.current = false;
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, allVoted, round]);

  if (!data) return <Spinner />;
  const visibleFrom = new Date(new Date(session.scheduled_at).getTime() - 14 * 3600_000);
  const alts = data.alternatives.filter((a) => a.round === round && !a.is_status_quo);
  // Before voting again, every founder confirms they are done editing the alternatives
  const editKey = (uid: string) => `edit_done_${round}_${uid}`;
  const editDone = members.filter((m) => st[editKey(m.user_id)]).map((m) => m.user_id);
  const allEditDone = members.every((m) => editDone.includes(m.user_id));

  async function startRound(newRound: number, copyFrom?: DecisionAlternative[]) {
    await act.run(async () => {
      const sb = supabase();
      // Going live makes everyone's preparation readable, so all proposals can become alternatives
      if (session.status === "scheduled") check(await sb.from("ft_sessions").update({ status: "live" }).eq("id", session.id));
      const existing = check(await sb.from("ft_decision_alternatives").select("id, is_status_quo").eq("session_id", session.id).eq("round", newRound)) as {
        id: string;
        is_status_quo: boolean;
      }[];
      if (!existing.some((x) => !x.is_status_quo)) {
        let rows: { session_id: string; round: number; text: string; is_status_quo: boolean; created_by: string }[];
        if (copyFrom?.length) {
          rows = copyFrom.map((x) => ({ session_id: session.id, round: newRound, text: x.text, is_status_quo: false, created_by: user.id }));
        } else {
          const inputs = check(await sb.from("ft_decision_inputs").select("*").eq("session_id", session.id)) as DecisionInput[];
          rows = inputs.flatMap((i) =>
            splitProposals(i.proposals).map((p) => ({ session_id: session.id, round: newRound, text: p, is_status_quo: false, created_by: i.user_id })),
          );
        }
        if (rows.length === 0) {
          reload();
          throw new Error("Nobody has a proposed solution yet. Write at least one proposed solution in the preparation, then start the voting.");
        }
        check(await sb.from("ft_decision_alternatives").insert(rows));
      }
      check(await sb.from("ft_decision_rounds").upsert({ session_id: session.id, round: newRound, votes_revealed: false }));
      await setShared(session, { step: "voting", round: newRound }, reload);
      reloadData();
    });
  }

  return (
    <div>
      <Stepper steps={STEPS} current={step} />
      <div className="mb-6 rounded-2xl border border-line bg-white p-5">
        <div className="text-xs font-bold uppercase tracking-widest text-slate-400">Topic of concern</div>
        <div className="mt-1 text-xl font-bold">{session.topic || session.title}</div>
        {round > 1 && step !== "prep" && <Badge className="mt-2 bg-amber-100 text-amber-800">Round {round}</Badge>}
      </div>

      {step === "prep" && (
        <Prep
          data={data}
          visibleFrom={visibleFrom}
          reloadData={reloadData}
          sessionId={session.id}
          onStart={() => startRound(1)}
          live={session.status !== "scheduled"}
        />
      )}

      {step === "voting" && (
        <>
          <Voting
            alts={alts}
            votes={data.votes.filter((v) => v.round === round)}
            voters={data.loadedRound === round ? data.voters : []}
            sessionId={session.id}
            round={round}
            reloadData={reloadData}
            onRevealAnyway={() =>
              act.run(async () => {
                check(await supabase().from("ft_decision_rounds").upsert({ session_id: session.id, round, votes_revealed: true }));
                await setShared(session, { step: "results" }, reload);
              })
            }
          />
        </>
      )}

      {step === "results" && (
        <>
        <Results
          alts={alts}
          votes={data.votes.filter((v) => v.round === round)}
          onRevote={() => startRound(round + 1, alts)}
          onPick={(alt, total) =>
            act.run(async () => {
              check(
                await supabase()
                  .from("ft_sessions")
                  .update({ outcome: { mode: "picked", text: alt.text, alternative_id: alt.id, round, total, decided_at: new Date().toISOString() } })
                  .eq("id", session.id),
              );
              await setShared(session, { step: "done" }, reload);
            })
          }
        />
        <Card className="mt-4">
          <h3 className="mb-2 text-lg font-bold">Step 2: Amend the alternatives and vote again, or pick an alternative from the table</h3>
          <Alternatives
            alts={alts}
            sessionId={session.id}
            round={round}
            reloadData={reloadData}
            inputs={data.inputs}
          />
          <div className="mt-6 border-t border-line pt-4">
            <div className="mb-3 flex flex-wrap gap-2">
              {members.map((m) => (
                <span
                  key={m.user_id}
                  className={cx(
                    "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold",
                    editDone.includes(m.user_id) ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500",
                  )}
                >
                  <Avatar name={m.display_name} userId={m.user_id} size={6} />
                  {m.display_name} {editDone.includes(m.user_id) ? "✓ done editing" : "· editing…"}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {editDone.includes(user.id) ? (
                <Button variant="ghost" onClick={() => go({ [editKey(user.id)]: false })}>
                  I want to edit more
                </Button>
              ) : (
                <Button variant="success" onClick={() => go({ [editKey(user.id)]: true })}>
                  ✓ Done editing
                </Button>
              )}
              <Button onClick={() => startRound(round + 1, alts)} disabled={!allEditDone || alts.length === 0}>
                Vote again →
              </Button>
            </div>
            {!allEditDone && <p className="mt-2 text-right text-xs text-slate-400">Vote again once every founder is done editing. It starts the voting for everyone.</p>}
          </div>
        </Card>
        </>
      )}

      {step === "done" && <Outcome session={session} reload={reload} />}

      <ErrorNote>{act.error}</ErrorNote>
    </div>
  );
}

/* ---------------------------------------------------------------- Prep */

function Prep({
  data,
  visibleFrom,
  reloadData,
  sessionId,
  onStart,
  live,
}: {
  data: { inputs: DecisionInput[]; authors: string[]; comments: DecisionComment[] };
  visibleFrom: Date;
  reloadData: () => void;
  sessionId: string;
  onStart: () => void;
  live: boolean;
}) {
  const { user, members, nameOf } = useTeam();
  const mine = data.inputs.find((i) => i.user_id === user.id);
  const [form, setForm] = useState({ situation: "", factors: "", proposals: "", rationale: "" });
  const [proposals, setProposals] = useState<string[]>([""]);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const act = useAction();
  const visible = live || Date.now() >= visibleFrom.getTime();

  useEffect(() => {
    if (mine) {
      setForm({ situation: mine.situation, factors: mine.factors, proposals: mine.proposals, rationale: mine.rationale });
      const list = splitProposals(mine.proposals);
      setProposals(list.length ? list : [""]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine?.id]);

  const save = () =>
    act.run(async () => {
      check(
        await supabase()
          .from("ft_decision_inputs")
          .upsert(
            { session_id: sessionId, user_id: user.id, ...form, proposals: proposals.map((p) => p.trim()).filter(Boolean).join(PROPOSAL_SEP), updated_at: new Date().toISOString() },
            { onConflict: "session_id,user_id" },
          ),
      );
      setSavedAt(new Date().toISOString());
      reloadData();
    });

  const others = data.inputs.filter((i) => i.user_id !== user.id);
  const fields: { key: keyof typeof form; label: string; ph: string }[] = [
    { key: "situation", label: "My description of the situation", ph: "What is going on, from my perspective?" },
    { key: "factors", label: "The decisive factors, in my opinion", ph: "What really matters here?" },
    { key: "proposals", label: "My proposed solution (becomes an alternative to vote on)", ph: "What could we do?" },
    { key: "rationale", label: "Why I believe this will work", ph: "My reasoning…" },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <h2 className="text-lg font-bold">Your preparation</h2>
        <p className="mb-4 text-sm text-slate-500">
          Your co-founders can read it from {fmtDateTime(visibleFrom)} (14 hours before the session) and comment on it.
        </p>
        <div className="space-y-3">
          {fields.map((f) =>
            f.key === "proposals" ? (
              <div key={f.key}>
                <span className="mb-1 block text-sm font-semibold text-slate-700">
                  My proposed solutions <span className="font-normal text-slate-400">(each one becomes an alternative to vote on)</span>
                </span>
                <div className="space-y-2">
                  {proposals.map((p, n) => (
                    <div key={n} className="flex gap-2">
                      <Textarea
                        value={p}
                        onChange={(e) => setProposals(proposals.map((x, k) => (k === n ? e.target.value : x)))}
                        placeholder={n === 0 ? f.ph : "Another proposal…"}
                        rows={2}
                      />
                      {proposals.length > 1 && (
                        <button
                          className="self-start px-2 py-2 text-slate-400 hover:text-rose-600"
                          aria-label="Remove proposal"
                          onClick={() => setProposals(proposals.filter((_, k) => k !== n))}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button className="mt-2 text-sm font-semibold text-brand hover:text-brand-dark" onClick={() => setProposals([...proposals, ""])}>
                  + Add another proposal
                </button>
              </div>
            ) : (
              <Field key={f.key} label={f.label}>
                <Textarea value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} placeholder={f.ph} rows={3} />
              </Field>
            ),
          )}
        </div>
        <ErrorNote>{act.error}</ErrorNote>
        <div className="mt-3 flex items-center gap-3">
          <Button onClick={save} disabled={act.busy}>
            {mine ? "Update preparation" : "Save preparation"}
          </Button>
          {savedAt && <span className="text-sm text-emerald-600">Saved ✓</span>}
        </div>
      </Card>

      <div className="space-y-4">
        <Card>
          <h2 className="mb-2 text-lg font-bold">Your co-founders</h2>
          <div className="flex flex-wrap gap-3">
            {members.map((m) => (
              <span key={m.user_id} className={cx("flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold", data.authors.includes(m.user_id) ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500")}>
                <Avatar name={m.display_name} userId={m.user_id} size={6} />
                {m.display_name} {data.authors.includes(m.user_id) ? "✓ prepared" : "not yet"}
              </span>
            ))}
          </div>
          {!visible && <InfoNote className="mt-4">The preparations are hidden until {fmtDateTime(visibleFrom)}.</InfoNote>}
          <div className="mt-5 border-t border-line pt-4">
            <Button onClick={onStart} size="lg" className="w-full" disabled={visible && !data.inputs.some((i) => i.proposals.trim())}>
              {live ? "Continue: voting →" : "Start the session: voting →"}
            </Button>
            {visible && !data.inputs.some((i) => i.proposals.trim()) && (
              <p className="mt-2 text-center text-xs text-slate-400">Voting starts once at least one founder has written a proposed solution.</p>
            )}
          </div>
        </Card>

        {visible &&
          others.map((i) => (
            <Card key={i.id}>
              <div className="mb-3 flex items-center gap-2">
                <Avatar name={nameOf(i.user_id)} userId={i.user_id} />
                <h3 className="font-bold">{nameOf(i.user_id)}</h3>
              </div>
              <dl className="space-y-3 text-sm">
                {fields.map((f) =>
                  i[f.key] ? (
                    <div key={f.key}>
                      <dt className="font-semibold text-slate-500">{f.label}</dt>
                      {f.key === "proposals" ? (
                        <dd>
                          <ol className="list-decimal space-y-1 pl-5">
                            {splitProposals(i.proposals).map((p, n) => (
                              <li key={n} className="whitespace-pre-wrap">{p}</li>
                            ))}
                          </ol>
                        </dd>
                      ) : (
                        <dd className="whitespace-pre-wrap">{i[f.key]}</dd>
                      )}
                    </div>
                  ) : null,
                )}
              </dl>
              <div className="mt-4 space-y-2 border-t border-line pt-3">
                {data.comments
                  .filter((c) => c.input_id === i.id)
                  .map((c) => (
                    <div key={c.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
                      <span className="font-semibold">{nameOf(c.user_id)}: </span>
                      {c.body}
                    </div>
                  ))}
                <div className="flex gap-2">
                  <Input
                    className="!py-1.5 text-sm"
                    placeholder="Comment…"
                    value={commentText[i.id] ?? ""}
                    onChange={(e) => setCommentText({ ...commentText, [i.id]: e.target.value })}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!commentText[i.id]?.trim()}
                    onClick={() =>
                      act.run(async () => {
                        check(await supabase().from("ft_decision_comments").insert({ input_id: i.id, session_id: sessionId, user_id: user.id, body: commentText[i.id].trim() }));
                        setCommentText({ ...commentText, [i.id]: "" });
                        reloadData();
                      })
                    }
                  >
                    Send
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        {visible && mine && data.comments.some((c) => c.input_id === mine.id) && (
          <Card>
            <h3 className="mb-2 font-bold">Comments on your preparation</h3>
            {data.comments
              .filter((c) => c.input_id === mine.id)
              .map((c) => (
                <div key={c.id} className="mb-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                  <span className="font-semibold">{nameOf(c.user_id)}: </span>
                  {c.body}
                </div>
              ))}
          </Card>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Alternatives */

function Alternatives({
  alts,
  sessionId,
  round,
  reloadData,
  inputs,
  onBack,
  onNext,
  onRevote,
}: {
  alts: DecisionAlternative[];
  sessionId: string;
  round: number;
  reloadData: () => void;
  inputs: DecisionInput[];
  onBack?: () => void;
  onNext?: () => void;
  onRevote?: () => void;
}) {
  const { user, nameOf } = useTeam();
  const [text, setText] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const act = useAction();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div>
        <p className="mb-4 text-sm text-slate-500">
          Change the wording, add new alternatives or remove ones. Then vote again.
        </p>
        <div className="space-y-2">
          {alts.map((a, i) => (
            <div key={a.id} className="flex items-start gap-3 rounded-xl border border-line p-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-dark">
                {String.fromCharCode(65 + i)}
              </span>
              {editId === a.id ? (
                <div className="flex flex-1 gap-2">
                  <Textarea rows={2} value={editText} onChange={(e) => setEditText(e.target.value)} />
                  <Button
                    size="sm"
                    onClick={() =>
                      act.run(async () => {
                        check(await supabase().from("ft_decision_alternatives").update({ text: editText.trim() }).eq("id", a.id));
                        setEditId(null);
                        reloadData();
                      })
                    }
                  >
                    Save
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex-1">
                    <div className="whitespace-pre-wrap font-semibold">{a.text}</div>
                    {a.is_status_quo ? <Badge className="mt-1">Status quo</Badge> : <div className="text-xs text-slate-400">by {nameOf(a.created_by)}</div>}
                  </div>
                  {!a.is_status_quo && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => { setEditId(a.id); setEditText(a.text); }}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          confirm("Remove this alternative?") &&
                          act.run(async () => {
                            check(await supabase().from("ft_decision_alternatives").delete().eq("id", a.id));
                            reloadData();
                          })
                        }
                      >
                        ✕
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="New alternative…" />
          <Button
            disabled={!text.trim() || act.busy}
            onClick={() =>
              act.run(async () => {
                check(await supabase().from("ft_decision_alternatives").insert({ session_id: sessionId, round, text: text.trim(), created_by: user.id }));
                setText("");
                reloadData();
              })
            }
          >
            Add
          </Button>
        </div>
        <ErrorNote>{act.error}</ErrorNote>
        {onRevote && (
          <div className="mt-6 flex justify-end">
            <Button onClick={onRevote} disabled={alts.length === 0}>
              Vote again →
            </Button>
          </div>
        )}
        {onBack && onNext && (
          <div className="mt-6 flex justify-between">
            <Button variant="ghost" onClick={onBack}>
              ← Preparation
            </Button>
            <Button onClick={onNext} disabled={alts.length < 2}>
              Start consensing →
            </Button>
          </div>
        )}
      </div>
      <div className="rounded-xl bg-slate-50 p-4">
        <h3 className="mb-2 font-bold">Proposals from the preparation</h3>
        {inputs.filter((i) => i.proposals).length === 0 ? (
          <p className="text-sm text-slate-400">None.</p>
        ) : (
          inputs
            .filter((i) => i.proposals)
            .map((i) => (
              <div key={i.id} className="mb-3 text-sm">
                <div className="font-semibold">{nameOf(i.user_id)}</div>
                <ol className="list-decimal space-y-1 pl-5 text-slate-600">
                  {splitProposals(i.proposals).map((p, n) => (
                    <li key={n} className="whitespace-pre-wrap">{p}</li>
                  ))}
                </ol>
              </div>
            ))
        )}
      </div>
    </div>
  );
}


/* ---------------------------------------------------------------- Voting */

function totals(alts: DecisionAlternative[], votes: DecisionVote[]) {
  return alts
    .map((a) => {
      const vs = votes.filter((v) => v.alternative_id === a.id);
      return { alt: a, total: vs.reduce((s, v) => s + v.points, 0), vetoes: vs.filter((v) => v.points === 1).length };
    })
    .sort((a, b) => b.total - a.total);
}

const pointColor = (p: number) => (p === 1 ? "bg-rose-600 text-white" : p <= 4 ? "bg-rose-100 text-rose-800" : p <= 7 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800");

function Voting({
  alts,
  votes,
  voters,
  sessionId,
  round,
  reloadData,
  onRevealAnyway,
}: {
  alts: DecisionAlternative[];
  votes: DecisionVote[];
  voters: string[];
  sessionId: string;
  round: number;
  reloadData: () => void;
  onRevealAnyway: () => void;
}) {
  const { user, members } = useTeam();
  const mine = votes.filter((v) => v.user_id === user.id);
  const [points, setPoints] = useState<Record<string, number>>({});
  const [expl, setExpl] = useState<Record<string, string>>({});
  const act = useAction();
  const iVoted = voters.includes(user.id);

  useEffect(() => {
    const p: Record<string, number> = {};
    const e: Record<string, string> = {};
    for (const v of mine) {
      p[v.alternative_id] = v.points;
      e[v.alternative_id] = v.explanation;
    }
    setPoints(p);
    setExpl(e);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine.length, round]);

  const complete = alts.length > 0 && alts.every((a) => points[a.id]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <Card>
        <h2 className="text-xl font-bold">Give your points</h2>
        <p className="mb-4 text-slate-500">
          For each alternative, give <b>1 to 10 points</b> for how much you agree with it or like it. <b>1 is a veto</b>: you cannot
          live with it.
        </p>
        <div className="space-y-4">
          {alts.map((a, i) => (
            <div key={a.id} className="rounded-xl border border-line p-4">
              <div className="mb-3 font-semibold">
                <span className="mr-2 text-brand-dark">{String.fromCharCode(65 + i)}</span>
                {a.text}
              </div>
              <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                {POINTS.map((p) => (
                  <button
                    key={p}
                    onClick={() => setPoints({ ...points, [a.id]: p })}
                    className={cx(
                      "rounded-lg border-2 py-1.5 text-sm font-bold transition",
                      points[a.id] === p ? (p === 1 ? "border-rose-600 bg-rose-600 text-white" : "border-brand bg-brand text-white") : "border-line bg-white hover:border-brand",
                    )}
                    title={p === 1 ? "Veto" : p === 10 ? "Full agreement" : undefined}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                <span>1 = veto</span>
                <span>10 = full agreement</span>
              </div>
            </div>
          ))}
        </div>
        <ErrorNote>{act.error}</ErrorNote>
        <div className="mt-6 flex justify-end">
          <Button
            disabled={act.busy || !complete}
            onClick={() =>
              act.run(async () => {
                const rows = alts.map((a) => ({
                  alternative_id: a.id,
                  session_id: sessionId,
                  round,
                  user_id: user.id,
                  points: points[a.id],
                  explanation: expl[a.id] ?? "",
                }));
                check(await supabase().from("ft_decision_votes").upsert(rows, { onConflict: "alternative_id,user_id" }));
                reloadData();
              })
            }
          >
            {iVoted ? "Update my points" : "✓ I'm done"}
          </Button>
        </div>
        {!complete && <p className="mt-2 text-right text-xs text-slate-400">Give points to every alternative.</p>}
      </Card>
      <Card className="lg:sticky lg:top-6 lg:self-start">
        <h3 className="mb-3 font-bold">Who is done</h3>
        <div className="space-y-2">
          {members.map((m) => (
            <div key={m.user_id} className="flex items-center gap-2 text-sm font-semibold">
              <Avatar name={m.display_name} userId={m.user_id} size={6} />
              <span className="flex-1">{m.display_name}</span>
              {voters.includes(m.user_id) ? <span className="text-emerald-600">✓ done</span> : <span className="text-slate-300">…</span>}
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-400">The table is revealed for everyone as soon as all founders are done.</p>
        <button
          className="mt-2 text-xs font-semibold text-slate-400 hover:text-ink disabled:opacity-40"
          disabled={voters.length === 0}
          onClick={() => confirm("Not everyone is done. Reveal the table anyway?") && onRevealAnyway()}
        >
          Reveal anyway
        </button>
      </Card>
    </div>
  );
}

/* ---------------------------------------------------------------- Results */

function Results({
  alts,
  votes,
  onRevote,
  onPick,
}: {
  alts: DecisionAlternative[];
  votes: DecisionVote[];
  onRevote: () => void;
  onPick: (alt: DecisionAlternative, total: number) => void;
}) {
  const { members, nameOf } = useTeam();
  const ranking = useMemo(() => totals(alts, votes), [alts, votes]);
  const best = ranking.find((r) => r.vetoes === 0) ?? ranking[0];

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-xl font-bold">The table</h2>
        <p className="mb-4 text-slate-500">Sorted by the sum of points. A 1 is a veto.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-slate-500">
                <th className="py-2 pr-3">Alternative</th>
                {members.map((m) => (
                  <th key={m.user_id} className="px-2 py-2 text-center">
                    {m.display_name}
                  </th>
                ))}
                <th className="px-2 py-2 text-center">Sum</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ranking.map(({ alt, total, vetoes }) => (
                <tr key={alt.id} className={cx("border-b border-line align-top", alt.id === best?.alt.id && "bg-emerald-50")}>
                  <td className="py-3 pr-3">
                    <div className="font-semibold">{alt.text}</div>
                    {vetoes > 0 && <Badge className="mt-1 bg-rose-100 text-rose-700">{vetoes} veto{vetoes > 1 ? "s" : ""}</Badge>}
                  </td>
                  {members.map((m) => {
                    const v = votes.find((x) => x.alternative_id === alt.id && x.user_id === m.user_id);
                    return (
                      <td key={m.user_id} className="px-2 py-3 text-center">
                        {v ? <span className={cx("inline-block min-w-8 rounded-lg px-2 py-1 font-bold", pointColor(v.points))}>{v.points === 1 ? "1 ✕" : v.points}</span> : "–"}
                      </td>
                    );
                  })}
                  <td className="px-2 py-3 text-center text-lg font-extrabold">{total}</td>
                  <td className="py-3 pl-2 text-right">
                    <Button size="sm" variant={alt.id === best?.alt.id ? "success" : "secondary"} onClick={() => onPick(alt, total)}>
                      Pick this
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <h3 className="mb-2 text-lg font-bold">Step 1: Discuss why you voted the way you voted</h3>
        <p className="text-sm text-slate-500">Go round: everyone explains their points, especially vetoes and big differences.</p>
      </Card>

    </div>
  );
}

/* ---------------------------------------------------------------- Decision */

interface Draft {
  title: string;
  body: string;
  chapter: Chapter;
  editor?: string;
}

/** The decision, and a playbook item draft that all founders write together live and accept before it is added. */
function Outcome({ session, reload }: SessionProps) {
  const { team, user, members, nameOf } = useTeam();
  const st = session.state;
  const o = session.outcome;
  const draft = st.draft as Draft | undefined;
  const itemId = st.draftItemId as string | undefined;
  const acceptKey = (uid: string) => `draft_ok_${uid}`;
  const accepted = members.filter((m) => st[acceptKey(m.user_id)]).map((m) => m.user_id);
  const allAccepted = members.every((m) => accepted.includes(m.user_id));
  const act = useAction();

  // Local copy for smooth typing; synced to everyone shortly after typing stops
  const [local, setLocal] = useState<Draft | null>(draft ?? null);
  const lastTyped = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!draft) {
      setLocal(null);
      return;
    }
    if (Date.now() - lastTyped.current > 1500) setLocal(draft);
  }, [draft]);

  const resetAccepts = Object.fromEntries(members.map((m) => [acceptKey(m.user_id), false]));
  const share = (patch: Record<string, unknown>) => setShared(session, patch, reload);

  function edit(patch: Partial<Draft>) {
    if (!local) return;
    const next = { ...local, ...patch, editor: user.id };
    setLocal(next);
    lastTyped.current = Date.now();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => share({ draft: next, ...resetAccepts }), 500);
  }

  // Once the item exists, everyone who agreed to the draft also accepts the playbook item
  useEffect(() => {
    if (!itemId || !st[acceptKey(user.id)]) return;
    supabase()
      .from("ft_item_acceptances")
      .upsert({ item_id: itemId, team_id: team.id, user_id: user.id })
      .then(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  if (!o) return <Empty>No decision recorded.</Empty>;

  return (
    <div className="space-y-4">
      <Card className="text-center">
        <Badge className="bg-emerald-100 text-emerald-800">Decision</Badge>
        <h2 className="mx-auto mt-3 max-w-2xl text-2xl font-extrabold">{o.text}</h2>
        <p className="mt-2 text-sm text-slate-500">
          {fmtDateTime(o.decided_at)}
          {o.total != null && ` · ${o.total} points`}
        </p>
      </Card>

      <Card>
        <h3 className="mb-2 text-lg font-bold">Turn it into a playbook item?</h3>
        {itemId ? (
          <div className="rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-800">
            ✓ Added to the playbook ({CHAPTERS[draft?.chapter ?? "collab"].name}).
          </div>
        ) : !local ? (
          <>
            <p className="text-sm text-slate-500">If this decision changes how you work together, write it down as a playbook item together.</p>
            <Button
              className="mt-3"
              onClick={() =>
                act.run(() =>
                  share({
                    draft: { title: String(o.text).slice(0, 120), body: `We agree that ${String(o.text)}`, chapter: "collab", editor: user.id },
                    ...resetAccepts,
                  }),
                )
              }
            >
              + Write a playbook item together
            </Button>
          </>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">
              Everyone sees what is being written.{local.editor ? ` Last change by ${nameOf(local.editor)}.` : ""} Any change asks
              everyone to agree again.
            </p>
            <Field label="Chapter">
              <Select value={local.chapter} onChange={(e) => edit({ chapter: e.target.value as Chapter })}>
                {CHAPTER_ORDER.map((c) => (
                  <option key={c} value={c}>
                    {CHAPTERS[c].name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Title">
              <Input value={local.title} onChange={(e) => edit({ title: e.target.value })} />
            </Field>
            <Field label="Agreement" hint="(We agree to … / We agree that …)">
              <Textarea value={local.body} onChange={(e) => edit({ body: e.target.value })} rows={4} />
            </Field>

            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
              {members.map((m) => (
                <span
                  key={m.user_id}
                  className={cx(
                    "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold",
                    accepted.includes(m.user_id) ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500",
                  )}
                >
                  <Avatar name={m.display_name} userId={m.user_id} size={6} />
                  {m.display_name} {accepted.includes(m.user_id) ? "✓ agrees" : "…"}
                </span>
              ))}
              <span className="ml-auto">
                {accepted.includes(user.id) ? (
                  <Button variant="ghost" size="sm" onClick={() => share({ [acceptKey(user.id)]: false })}>
                    Withdraw
                  </Button>
                ) : (
                  <Button
                    variant="success"
                    size="sm"
                    disabled={!local.title.trim() || !local.body.trim()}
                    onClick={() => share({ [acceptKey(user.id)]: true })}
                  >
                    ✓ I agree
                  </Button>
                )}
              </span>
            </div>
            <div className="flex justify-end">
              <Button
                disabled={!allAccepted || act.busy}
                onClick={() =>
                  act.run(async () => {
                    const item = check(
                      await supabase()
                        .from("ft_playbook_items")
                        .insert({
                          team_id: team.id,
                          chapter: local.chapter,
                          title: local.title.trim(),
                          body: local.body.trim(),
                          status: "experiment",
                          created_by: user.id,
                        })
                        .select()
                        .single(),
                    );
                    await share({ draftItemId: item.id });
                  })
                }
              >
                Add to the playbook
              </Button>
            </div>
            {!allAccepted && <p className="text-right text-xs text-slate-400">Add it once every founder agrees.</p>}
          </div>
        )}
        <ErrorNote>{act.error}</ErrorNote>
      </Card>

      {session.status !== "done" && (
        <div className="flex justify-center">
          <Button
            variant="secondary"
            onClick={async () => {
              await setSessionStatus(session.id, "done");
              reload();
            }}
          >
            End session
          </Button>
        </div>
      )}
    </div>
  );
}
