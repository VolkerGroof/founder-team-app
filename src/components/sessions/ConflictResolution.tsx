"use client";

import { useEffect, useRef, useState } from "react";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Badge, Button, Card, cx, Empty, ErrorNote, Field, InfoNote, Input, Textarea, useAction } from "@/components/ui";
import { CHAPTERS, DECISION_TYPES } from "@/lib/constants";
import { setSessionStatus } from "@/lib/data";
import { useNow } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { DecisionType } from "@/lib/types";
import { beep, NavButtons, Rules, SessionProps, setShared, Stepper } from "./kit";

const STEPS = [
  { key: "setup", label: "Arrive" },
  { key: "positions", label: "Positions" },
  { key: "feedback", label: "Brainstorm" },
  { key: "decide", label: "Find a solution" },
  { key: "done", label: "Close" },
];

const POSITION_MINUTES = 5;

interface Position {
  suggest: string;
  why: string;
  needs: string;
}

interface Draft {
  title: string;
  body: string;
  editor?: string;
}

type IdeaKind = "solution" | "spike";
interface Idea {
  kind: IdeaKind;
  text: string;
  by: string;
  at: string;
}
interface Comment {
  text: string;
  by: string;
  at: string;
}
interface Option {
  id: string;
  kind: IdeaKind;
  text: string;
  by: string;
  origin: string;
}

const SPIKE_TEMPLATE = "We try … until [date]. We will know more when …";
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Shared text input: local while typing, synced to everyone shortly after. */
function useSharedDraft(remote: Draft | undefined, save: (d: Draft) => void, userId: string) {
  const [local, setLocal] = useState<Draft | undefined>(remote);
  const typed = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (Date.now() - typed.current > 1500) setLocal(remote);
  }, [remote]);
  const edit = (patch: Partial<Draft>) => {
    const next = { title: "", body: "", ...local, ...patch, editor: userId };
    setLocal(next);
    typed.current = Date.now();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save(next), 500);
  };
  return { local, edit };
}

function KindBadge({ kind }: { kind: IdeaKind }) {
  return kind === "spike" ? (
    <Badge className="bg-violet-100 text-violet-800">Spike experiment</Badge>
  ) : (
    <Badge className="bg-sky-100 text-sky-800">Solution</Badge>
  );
}

export function ConflictResolution({ session, reload }: SessionProps) {
  const { team, user, members, nameOf } = useTeam();
  const st = session.state;
  const step: string = ["setup", "positions", "feedback", "decide", "done"].includes(st.cstep) ? st.cstep : "setup";
  const parties: string[] = st.cparties ?? [];
  const isParty = parties.includes(user.id);
  const act = useAction();
  const now = useNow(1000);
  const share = (patch: Record<string, unknown>) => setShared(session, patch, reload);

  /* ---------- Arrive */
  const [selected, setSelected] = useState<string[]>(parties.length ? parties : members.map((m) => m.user_id));
  const [topic, setTopic] = useState<string>(st.c_topic ?? session.topic ?? "");

  /* ---------- Positions (written alone, revealed when all are done or time is up) */
  const posKey = (uid: string) => `c_pos_${uid}`;
  const doneKey = (uid: string) => `c_done_${uid}`;
  const bsDoneKey = (uid: string) => `c_bsdone_${uid}`;
  const [mine, setMine] = useState<Position>((st[posKey(user.id)] as Position) ?? { suggest: "", why: "", needs: "" });
  const deadline = st.c_pos_start ? new Date(st.c_pos_start).getTime() + POSITION_MINUTES * 60_000 : 0;
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const done = parties.filter((p) => st[doneKey(p)]);
  const allDone = parties.length > 0 && parties.every((p) => st[doneKey(p)]);
  const moving = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Save my answers continuously, so nothing is lost when the time runs out
  useEffect(() => {
    if (step !== "positions" || !isParty || st[doneKey(user.id)]) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => share({ [posKey(user.id)]: mine }), 1200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine]);
  useEffect(() => {
    if (step !== "positions" || !deadline || moving.current) return;
    if (!allDone && remaining > 0) return;
    if (!allDone && !isParty) return;
    moving.current = true;
    beep();
    (async () => {
      try {
        if (isParty && !st[doneKey(user.id)]) await share({ [posKey(user.id)]: mine, [doneKey(user.id)]: true });
        await share({ cstep: "feedback", c_bs_start: new Date().toISOString(), ...Object.fromEntries(members.map((m) => [bsDoneKey(m.user_id), false])) });
      } finally {
        moving.current = false;
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, allDone, remaining, deadline]);

  /* ---------- Feedback: alternative solutions, spike ideas and comments from everyone */
  const ideas = Object.keys(st)
    .filter((k) => k.startsWith("c_idea_") && st[k])
    .map((k) => ({ id: k, ...(st[k] as Idea) }))
    .sort((x, y) => x.at.localeCompare(y.at));
  const commentsOf = (ideaId: string) =>
    Object.keys(st)
      .filter((k) => k.startsWith("c_cmt_" + ideaId + "__") && st[k])
      .map((k) => ({ id: k, ...(st[k] as Comment) }))
      .sort((x, y) => x.at.localeCompare(y.at));
  const [ideaText, setIdeaText] = useState("");
  const [ideaKind, setIdeaKind] = useState<IdeaKind>("solution");
  const [commentText, setCommentText] = useState<Record<string, string>>({});

  /* ---------- Find a solution: everyone marks each option with Agree or Disagree & commit */
  const voteKey = (opt: string, uid: string) => `c_v_${opt}__${uid}`;
  const vote = (opt: string, uid: string) => st[voteKey(opt, uid)] as "agree" | "commit" | null | undefined;
  const resetVotesFor = (opt: string) => Object.fromEntries(members.map((m) => [voteKey(opt, m.user_id), null]));
  const resetVotes = {};
  const newKind: IdeaKind = st.c_newkind ?? "solution";
  const { local: draft, edit } = useSharedDraft(st.c_draft as Draft | undefined, (d) => share({ c_draft: d, ...resetVotesFor("new") }), user.id);
  const itemId: string | undefined = st.c_item_id;

  const options: Option[] = [
    ...parties
      .filter((p) => (st[posKey(p)] as Position | undefined)?.suggest?.trim())
      .map((p) => ({ id: "pos-" + p, kind: "solution" as IdeaKind, text: (st[posKey(p)] as Position).suggest.trim(), by: p, origin: "Position" })),
    ...ideas.map((i) => ({ id: i.id, kind: i.kind, text: i.text, by: i.by, origin: i.kind === "spike" ? "Spike idea" : "Alternative" })),
  ];
  const newOption: Option | undefined = draft?.body?.trim()
    ? { id: "new", kind: newKind, text: draft.body.trim(), by: draft.editor ?? user.id, origin: "Newly formulated" }
    : undefined;
  const loggable = (opt: string) => members.every((m) => vote(opt, m.user_id) === "agree" || vote(opt, m.user_id) === "commit");

  // Everyone who marked the logged option also accepts the playbook item once it exists
  useEffect(() => {
    const logged = st.c_logged as string | undefined;
    if (!itemId || !logged || !vote(logged, user.id)) return;
    supabase().from("ft_item_acceptances").upsert({ item_id: itemId, team_id: team.id, user_id: user.id }).then(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  /* ---------- Brainstorm timer: 5 minutes, everyone clicks "I'm done"; then all move on together */
  const bsDeadline = st.c_bs_start ? new Date(st.c_bs_start).getTime() + POSITION_MINUTES * 60_000 : 0;
  const bsRemaining = Math.max(0, Math.ceil((bsDeadline - now) / 1000));
  const bsDone = members.filter((m) => st[bsDoneKey(m.user_id)]).map((m) => m.user_id);
  const bsAllDone = members.every((m) => bsDone.includes(m.user_id));
  const bsMoving = useRef(false);
  useEffect(() => {
    if (step !== "feedback" || bsMoving.current) return;
    if (!st.c_bs_start) {
      // Sessions that reached the brainstorm before the timer existed
      bsMoving.current = true;
      share({ c_bs_start: new Date().toISOString() }).finally(() => (bsMoving.current = false));
      return;
    }
    if (!bsAllDone && bsRemaining > 0) return;
    bsMoving.current = true;
    beep();
    share({ cstep: "decide", c_chosen: null, ...resetVotes }).finally(() => (bsMoving.current = false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, bsAllDone, bsRemaining, st.c_bs_start]);

  let content: React.ReactNode = null;

  /* ================================================================ Arrive */
  if (step === "setup") {
    content = (
      <Card>
        <h2 className="text-xl font-bold">Conflict resolution</h2>
        <p className="mt-2 max-w-3xl text-slate-600">
          Each of you first writes down your position alone: what you suggest, why you think it works best, and which needs and concerns
          are behind it. Then everyone brainstorms alternatives and spike experiments, and together you find a solution.
        </p>
        <div className="mt-5">
          <Field label="What is the conflict about? (topic or decision)">
            <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Do we raise money now or grow on revenue?" />
          </Field>
        </div>
        <h3 className="mb-2 mt-5 text-sm font-semibold text-slate-700">Who is in the conflict?</h3>
        <div className="flex flex-wrap gap-2">
          {members.map((m) => {
            const on = selected.includes(m.user_id);
            return (
              <button
                key={m.user_id}
                onClick={() => setSelected(on ? selected.filter((x) => x !== m.user_id) : [...selected, m.user_id])}
                className={cx(
                  "flex items-center gap-2 rounded-full border-2 py-1 pl-1 pr-3 text-sm font-semibold transition",
                  on ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-white text-slate-500",
                )}
              >
                <Avatar name={m.display_name} userId={m.user_id} size={6} />
                {m.display_name}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Everyone else joins the brainstorm and the decision. The whole team is recommended, but not necessary.
        </p>
        <div className="mt-5">
          <Rules
            items={[
              "Write your position alone first.",
              "Read the others' answers to understand, not to counter.",
              "Look for a solution that serves everyone's needs, not for a winner.",
            ]}
          />
        </div>
        <NavButtons
          onNext={() =>
            act.run(() =>
              share({
                cstep: "positions",
                cparties: selected,
                c_topic: topic.trim(),
                c_pos_start: new Date().toISOString(),
                ...Object.fromEntries(selected.map((p) => [doneKey(p), false])),
              }),
            )
          }
          nextDisabled={selected.length < 2 || !topic.trim()}
          nextLabel="Start: write your positions →"
        />
        {(selected.length < 2 || !topic.trim()) && (
          <p className="mt-2 text-right text-xs text-slate-400">Add the topic and choose at least two founders.</p>
        )}
      </Card>
    );
  }

  /* ================================================================ Positions */
  if (step === "positions") {
    const mm = Math.floor(remaining / 60);
    const ss = String(remaining % 60).padStart(2, "0");
    const iAmDone = !!st[doneKey(user.id)];
    content = (
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <Card>
          {isParty ? (
            <>
              <h2 className="text-xl font-bold">Your position</h2>
              <p className="mb-4 text-slate-500">Write alone. The others see it when everyone is done or the time is up.</p>
              <div className="space-y-3">
                <Field label="What I suggest to do">
                  <Textarea rows={3} value={mine.suggest} disabled={iAmDone} onChange={(e) => setMine({ ...mine, suggest: e.target.value })} />
                </Field>
                <Field label="Why I think it will work out best">
                  <Textarea rows={3} value={mine.why} disabled={iAmDone} onChange={(e) => setMine({ ...mine, why: e.target.value })} />
                </Field>
                <Field label="My underlying needs and concerns (why I prefer my way)">
                  <Textarea rows={3} value={mine.needs} disabled={iAmDone} onChange={(e) => setMine({ ...mine, needs: e.target.value })} />
                </Field>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-xl font-bold">The parties write their positions</h2>
              <p className="text-slate-500">You support. Their answers appear in the next step, where you can add ideas too.</p>
            </>
          )}
        </Card>
        <Card className="text-center lg:sticky lg:top-6 lg:self-start">
          <div className="text-xs font-bold uppercase tracking-widest text-slate-400">Time left</div>
          <div className={cx("text-5xl font-extrabold tabular-nums", remaining < 60 && "text-rose-600")}>
            {mm}:{ss}
          </div>
          <div className="mt-4 space-y-2 text-left">
            {parties.map((p) => (
              <div key={p} className="flex items-center gap-2 text-sm font-semibold">
                <Avatar name={nameOf(p)} userId={p} size={6} />
                <span className="flex-1">{nameOf(p)}</span>
                {done.includes(p) ? <span className="text-emerald-600">Done ✓</span> : <span className="text-slate-400">writing…</span>}
              </div>
            ))}
          </div>
          {isParty && !iAmDone && (
            <Button
              className="mt-4 w-full"
              variant="success"
              disabled={act.busy}
              onClick={() => act.run(() => share({ [posKey(user.id)]: mine, [doneKey(user.id)]: true }))}
            >
              ✓ I&apos;m done
            </Button>
          )}
        </Card>
      </div>
    );
  }

  /* ---------- Positions side by side (used in Feedback and Find a solution) */
  const positionsView = (
    <div className={cx("grid gap-4", parties.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
      {parties.map((p) => {
        const pos = st[posKey(p)] as Position | undefined;
        return (
          <Card key={p}>
            <div className="mb-3 flex items-center gap-2 font-bold">
              <Avatar name={nameOf(p)} userId={p} size={8} />
              {p === user.id ? "My position" : nameOf(p)}
            </div>
            <dl className="space-y-3 text-sm">
              {(
                [
                  ["suggest", "Suggests"],
                  ["why", "Why it works best"],
                  ["needs", "Underlying needs and concerns"],
                ] as const
              ).map(([k, label]) => (
                <div key={k} className={cx(k === "needs" && "rounded-xl bg-brand-soft p-3")}>
                  <dt className="font-semibold text-slate-500">{label}</dt>
                  <dd className="whitespace-pre-wrap">{pos?.[k] || "–"}</dd>
                </div>
              ))}
            </dl>
          </Card>
        );
      })}
    </div>
  );

  /* ================================================================ Feedback */
  if (step === "feedback") {
    content = (
      <div className="space-y-6">
        {positionsView}
        <Card>
          <h2 className="text-xl font-bold">Brainstorm: alternatives and spike experiments</h2>
          <p className="mb-4 text-slate-500">
            Everyone, also the team members who are not part of the conflict, brainstorms alternative solutions that serve both sides&apos;
            needs, or a spike experiment to find out more. Comment on each other&apos;s ideas.
          </p>

          <div className="rounded-xl bg-slate-50 p-4">
            <div className="mb-2 flex flex-wrap gap-2">
              {(["solution", "spike"] as IdeaKind[]).map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    setIdeaKind(k);
                    if (k === "spike" && !ideaText.trim()) setIdeaText(SPIKE_TEMPLATE);
                    if (k === "solution" && ideaText === SPIKE_TEMPLATE) setIdeaText("");
                  }}
                  className={cx(
                    "rounded-full px-3 py-1 text-sm font-semibold",
                    ideaKind === k ? "bg-brand text-white" : "bg-white text-slate-500 ring-1 ring-line",
                  )}
                >
                  {k === "spike" ? "Spike experiment" : "Alternative solution"}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Textarea
                rows={2}
                value={ideaText}
                onChange={(e) => setIdeaText(e.target.value)}
                placeholder={ideaKind === "spike" ? SPIKE_TEMPLATE : "A solution that serves both sides' needs…"}
              />
              <Button
                className="self-start"
                disabled={!ideaText.trim() || ideaText === SPIKE_TEMPLATE}
                onClick={() =>
                  act.run(async () => {
                    await share({ ["c_idea_" + newId()]: { kind: ideaKind, text: ideaText.trim(), by: user.id, at: new Date().toISOString() } });
                    setIdeaText("");
                  })
                }
              >
                Add
              </Button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {ideas.length === 0 && <Empty>No ideas yet.</Empty>}
            {ideas.map((i) => (
              <div key={i.id} className="rounded-xl border border-line p-3">
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <KindBadge kind={i.kind} />
                    <div className="mt-1 whitespace-pre-wrap font-semibold">{i.text}</div>
                    <div className="text-xs text-slate-400">by {nameOf(i.by)}</div>
                  </div>
                  {i.by === user.id && (
                    <button className="text-slate-400 hover:text-rose-600" aria-label="Remove idea" onClick={() => share({ [i.id]: null })}>
                      ✕
                    </button>
                  )}
                </div>
                <div className="mt-2 space-y-1 pl-3">
                  {commentsOf(i.id).map((c) => (
                    <div key={c.id} className="text-sm text-slate-600">
                      <b>{nameOf(c.by)}:</b> {c.text}
                    </div>
                  ))}
                  <div className="flex gap-2 pt-1">
                    <Input
                      className="!py-1 text-sm"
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
                          await share({ ["c_cmt_" + i.id + "__" + newId()]: { text: commentText[i.id].trim(), by: user.id, at: new Date().toISOString() } });
                          setCommentText({ ...commentText, [i.id]: "" });
                        })
                      }
                    >
                      Send
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-line pt-4">
            <div className="text-center">
              <div className="text-xs font-bold uppercase tracking-widest text-slate-400">Time left</div>
              <div className={cx("text-3xl font-extrabold tabular-nums", bsRemaining < 60 && "text-rose-600")}>
                {Math.floor(bsRemaining / 60)}:{String(bsRemaining % 60).padStart(2, "0")}
              </div>
            </div>
            <div className="flex flex-1 flex-wrap gap-2">
              {members.map((m) => (
                <span
                  key={m.user_id}
                  className={cx(
                    "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold",
                    bsDone.includes(m.user_id) ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500",
                  )}
                >
                  <Avatar name={m.display_name} userId={m.user_id} size={6} />
                  {m.display_name} {bsDone.includes(m.user_id) ? "✓ done" : "· brainstorming…"}
                </span>
              ))}
            </div>
            {bsDone.includes(user.id) ? (
              <Button variant="ghost" onClick={() => share({ [bsDoneKey(user.id)]: false })}>
                I want to add more
              </Button>
            ) : (
              <Button variant="success" onClick={() => share({ [bsDoneKey(user.id)]: true })}>
                ✓ I&apos;m done
              </Button>
            )}
          </div>
          <p className="mt-2 text-right text-xs text-slate-400">
            Everyone moves on to &quot;Find a solution&quot; when all are done or the 5 minutes are over.
          </p>
        </Card>
      </div>
    );
  }

  /* ================================================================ Find a solution */
  if (step === "decide") {
    const typeOf = (o: Option): DecisionType =>
      o.kind === "spike" ? "spike" : members.some((m) => vote(o.id, m.user_id) === "commit") ? "disagree_commit" : "agreed";

    const logDecision = (o: Option) =>
      act.run(async () => {
        const type = typeOf(o);
        const item = check(
          await supabase()
            .from("ft_playbook_items")
            .insert({
              team_id: team.id,
              chapter: "decisions",
              title: String(st.c_topic || "Decision").trim().slice(0, 120),
              body: type === "spike" && !o.text.toLowerCase().startsWith("spike") ? "Spike experiment: " + o.text : o.text,
              status: "experiment",
              decision_type: type,
              created_by: user.id,
            })
            .select()
            .single(),
        );
        check(
          await supabase()
            .from("ft_sessions")
            .update({ outcome: { mode: "resolved", decision_type: type, text: o.text, decided_at: new Date().toISOString() } })
            .eq("id", session.id),
        );
        await share({ c_item_id: item.id, c_logged: o.id, cstep: "done" });
      });

    const voteRow = (o: Option) => {
      const ready = loggable(o.id);
      return (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {members.map((m) => {
            const v = vote(o.id, m.user_id);
            return (
              <span
                key={m.user_id}
                title={m.display_name}
                className={cx(
                  "flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 text-xs font-semibold",
                  v === "agree" ? "bg-emerald-100 text-emerald-800" : v === "commit" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-400",
                )}
              >
                <Avatar name={m.display_name} userId={m.user_id} size={6} />
                {v === "agree" ? "agrees" : v === "commit" ? "commits" : "…"}
              </span>
            );
          })}
          <span className="ml-auto flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={vote(o.id, user.id) === "agree" ? "success" : "secondary"}
              onClick={() => share({ [voteKey(o.id, user.id)]: vote(o.id, user.id) === "agree" ? null : "agree" })}
            >
              ✓ Agree
            </Button>
            <Button
              size="sm"
              variant={vote(o.id, user.id) === "commit" ? "primary" : "secondary"}
              onClick={() => share({ [voteKey(o.id, user.id)]: vote(o.id, user.id) === "commit" ? null : "commit" })}
            >
              Disagree &amp; commit
            </Button>
            {ready && (
              <Button size="sm" disabled={act.busy} onClick={() => logDecision(o)}>
                Log this decision →
              </Button>
            )}
          </span>
        </div>
      );
    };

    const optionCard = (o: Option) => (
      <div key={o.id} className={cx("rounded-xl border-2 p-3", loggable(o.id) ? "border-emerald-400 bg-emerald-50" : "border-line bg-white")}>
        <div className="flex flex-wrap items-center gap-2">
          <KindBadge kind={o.kind} />
          <span className="text-xs text-slate-400">
            {o.origin} · {nameOf(o.by)}
          </span>
        </div>
        <div className="mt-1 whitespace-pre-wrap font-semibold">{o.text}</div>
        {voteRow(o)}
      </div>
    );

    content = (
      <div className="space-y-6">
        {positionsView}
        <Card>
          <h2 className="text-xl font-bold">Find a solution</h2>
          <p className="mb-4 text-slate-500">
            Everyone marks each option with <b>Agree</b> or <b>Disagree &amp; commit</b>. As soon as everyone has marked the same option, it
            can be logged as the decision.
          </p>
          <div className="space-y-3">
            {options.map(optionCard)}

            <div className="rounded-xl border-2 border-dashed border-line p-3">
              <div className="mb-2 font-semibold">Formulate a new solution or spike experiment</div>
              <div className="mb-2 flex flex-wrap gap-2">
                {(["solution", "spike"] as IdeaKind[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => share({ c_newkind: k, ...resetVotesFor("new") })}
                    className={cx("rounded-full px-3 py-1 text-sm font-semibold", newKind === k ? "bg-brand text-white" : "bg-white text-slate-500 ring-1 ring-line")}
                  >
                    {k === "spike" ? "Spike experiment" : "New solution"}
                  </button>
                ))}
              </div>
              <Textarea
                rows={3}
                value={draft?.body ?? ""}
                placeholder={newKind === "spike" ? SPIKE_TEMPLATE : "We agree to …"}
                onChange={(e) => edit({ body: e.target.value })}
              />
              {draft?.editor && <p className="mt-1 text-xs text-slate-400">Last change by {nameOf(draft.editor)}. Changes reset the marks on it.</p>}
              {newOption && voteRow(newOption)}
            </div>
          </div>
          <NavButtons onBack={() => share({ cstep: "feedback" })} />
        </Card>
      </div>
    );
  }

  /* ================================================================ Close */
  if (step === "done") {
    const type = (session.outcome?.decision_type as DecisionType | undefined) ?? "agreed";
    content = (
      <Card className="text-center">
        <Badge className={DECISION_TYPES[type].className}>{DECISION_TYPES[type].label}</Badge>
        <h2 className="mx-auto mt-3 max-w-2xl whitespace-pre-wrap text-2xl font-extrabold">{session.outcome?.text}</h2>
        <InfoNote className="mx-auto mt-4 max-w-xl text-left">
          Logged in the playbook chapter <b>{CHAPTERS.decisions.name}</b> as an experiment. It shows up in your daily journal run, and you
          come back to it in your recaps.
        </InfoNote>
        {session.status !== "done" && (
          <Button
            className="mt-6"
            onClick={async () => {
              await setSessionStatus(session.id, "done");
              reload();
            }}
          >
            End session
          </Button>
        )}
      </Card>
    );
  }

  return (
    <div>
      <Stepper steps={STEPS} current={step} />
      {st.c_topic && step !== "setup" && (
        <div className="mb-6 rounded-2xl border border-line bg-white p-5">
          <div className="text-xs font-bold uppercase tracking-widest text-slate-400">The conflict is about</div>
          <div className="mt-1 text-xl font-bold">{st.c_topic}</div>
        </div>
      )}
      {content}
      <ErrorNote>{act.error}</ErrorNote>
    </div>
  );
}
