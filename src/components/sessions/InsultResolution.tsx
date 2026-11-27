"use client";

import { useEffect, useRef, useState } from "react";
import { ItemEditor } from "@/components/playbooks/ItemCard";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Button, Card, cx, Field, InfoNote, Input, Modal, Select, Textarea } from "@/components/ui";
import { SPEAK_MINUTES } from "@/lib/constants";
import { setSessionStatus } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { createSessions } from "./ScheduleForm";
import { useNow } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import { beep, NavButtons, Rules, SessionProps, setShared, SpeakTimer, Stepper } from "./kit";

/** Two-way: both parties tell their side and are mirrored, then both acknowledge and repair together. */
const STEPS = [
  { key: "setup", label: "Arrive" },
  { key: "assess", label: "Assess" },
  { key: "read", label: "Read" },
  { key: "tell1", label: "Tell 1" },
  { key: "mirror1", label: "Mirror 1" },
  { key: "tell2", label: "Tell 2" },
  { key: "mirror2", label: "Mirror 2" },
  { key: "acknowledge", label: "Acknowledge" },
  { key: "repair", label: "Repair" },
  { key: "close", label: "Close" },
];

// Older sessions used one-way step names
const LEGACY: Record<string, string> = { tell: "tell1", mirror: "mirror1", perspective: "tell2" };

function Prompts({ items }: { items: string[] }) {
  return (
    <div className="mx-auto mt-4 grid max-w-2xl gap-2 text-left sm:grid-cols-3">
      {items.map((p) => (
        <div key={p} className="rounded-xl bg-brand-soft px-4 py-3 font-bold text-brand-dark">
          {p}
        </div>
      ))}
    </div>
  );
}

function Pair({ a, b, speaking }: { a: string; b: string; speaking?: string }) {
  const { nameOf } = useTeam();
  const person = (uid: string) => (
    <div className="flex flex-col items-center gap-1">
      <Avatar name={nameOf(uid)} userId={uid} size={14} highlight={speaking === uid} />
      <span className="font-bold">{nameOf(uid)}</span>
      {speaking && <span className="text-xs text-slate-400">{speaking === uid ? "speaks" : "listens"}</span>}
    </div>
  );
  return (
    <div className="flex flex-wrap items-center justify-center gap-4 text-center">
      {person(a)}
      <span className="text-2xl text-slate-300">⇄</span>
      {person(b)}
    </div>
  );
}

export function InsultResolution({ session, reload }: SessionProps) {
  const { members, user, nameOf } = useTeam();
  const st = session.state;
  const rawStep: string = st.step ?? "setup";
  const step: string = LEGACY[rawStep] ?? rawStep;
  const p1: string | undefined = st.hurtId;
  const p2: string | undefined = st.otherId;
  const go = (patch: Record<string, unknown>) => setShared(session, patch, reload);
  const [sel1, setSel1] = useState<string>(p1 ?? user.id);
  const [sel2, setSel2] = useState<string>(p2 ?? members.find((m) => m.user_id !== user.id)?.user_id ?? "");
  const [agreementOpen, setAgreementOpen] = useState(false);
  const [followUp, setFollowUp] = useState("");
  const ratings: Record<string, number> = Object.fromEntries(
    members.filter((m) => st[`rating_${m.user_id}`]).map((m) => [m.user_id, st[`rating_${m.user_id}`] as number]),
  );

  const stepIdx = Math.max(0, STEPS.findIndex((s) => s.key === step));
  const back = () => go({ step: STEPS[Math.max(0, stepIdx - 1)].key });
  const next = (patch: Record<string, unknown> = {}) => go({ step: STEPS[Math.min(STEPS.length - 1, stepIdx + 1)].key, ...patch });

  /* ---------- Assess (3 min) and Read (3 min): everyone, also third parties, works alone first */
  const now = useNow(1000);
  type Marks = { insulted: boolean; avoiding: boolean; titfortat: boolean };
  type Assessment = { marks: Record<string, Marks>; statement?: string; statements?: Record<string, string> };
  const emptyMarks: Marks = { insulted: false, avoiding: false, titfortat: false };
  const assessmentOf = (uid: string) => st[`ia_${uid}`] as Assessment | undefined;
  const [mine, setMine] = useState<Assessment>(assessmentOf(user.id) ?? { marks: {}, statements: {} });
  const yesFor = (a: Assessment | undefined, party: string) => !!a && MARK_KEYS.some((k) => a.marks[party]?.[k]);
  const MARK_KEYS: (keyof Marks)[] = ["insulted", "avoiding", "titfortat"];
  const phaseStart = step === "assess" ? st.ia_start : step === "read" ? st.ia_read_start : undefined;
  const deadline = phaseStart ? new Date(phaseStart).getTime() + 3 * 60_000 : 0;
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const doneKey = (uid: string) => (step === "assess" ? `ia_done_${uid}` : `ia_read_${uid}`);
  const phaseDone = members.filter((m) => st[doneKey(m.user_id)]).map((m) => m.user_id);
  const allPhaseDone = members.every((m) => phaseDone.includes(m.user_id));
  const moving = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Save my assessment continuously so nothing is lost when time runs out
  useEffect(() => {
    if (step !== "assess" || st[`ia_done_${user.id}`]) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => go({ [`ia_${user.id}`]: mine }), 1000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine]);

  // Move on together when everyone is done or the 3 minutes are over
  useEffect(() => {
    if ((step !== "assess" && step !== "read") || !deadline || moving.current) return;
    if (!allPhaseDone && remaining > 0) return;
    moving.current = true;
    beep();
    (async () => {
      try {
        if (step === "assess") {
          if (!st[`ia_done_${user.id}`]) await go({ [`ia_${user.id}`]: mine, [`ia_done_${user.id}`]: true });
          await go({ step: "read", ia_read_start: new Date().toISOString() });
        } else {
          await go({ step: "tell1" });
        }
      } finally {
        moving.current = false;
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, allPhaseDone, remaining, deadline]);

  // If both clicked "OK for now" at the same moment, record it once both flags are in
  const bothOk = !!p1 && !!p2 && !!st[`okNow_${p1}`] && !!st[`okNow_${p2}`];
  useEffect(() => {
    if (!bothOk || session.outcome) return;
    supabase()
      .from("ft_sessions")
      .update({ outcome: { resolved: true, decided_at: new Date().toISOString() } })
      .eq("id", session.id)
      .then(() => reload());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bothOk, !!session.outcome]);

  const timerBox = (
    <Card className="text-center lg:sticky lg:top-6 lg:self-start">
      <div className="text-xs font-bold uppercase tracking-widest text-slate-400">Time left</div>
      <div className={cx("text-5xl font-extrabold tabular-nums", remaining < 60 && "text-rose-600")}>
        {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
      </div>
      <div className="mt-4 space-y-2 text-left">
        {members.map((m) => (
          <div key={m.user_id} className="flex items-center gap-2 text-sm font-semibold">
            <Avatar name={m.display_name} userId={m.user_id} size={6} />
            <span className="flex-1">{m.display_name}</span>
            {phaseDone.includes(m.user_id) ? <span className="text-emerald-600">Done ✓</span> : <span className="text-slate-400">…</span>}
          </div>
        ))}
      </div>
      {!phaseDone.includes(user.id) && (
        <Button
          className="mt-4 w-full"
          variant="success"
          onClick={() => go(step === "assess" ? { [`ia_${user.id}`]: mine, [doneKey(user.id)]: true } : { [doneKey(user.id)]: true })}
        >
          ✓ I&apos;m done
        </Button>
      )}
    </Card>
  );

  const MARK_LABELS: [keyof Marks, string][] = [
    ["insulted", "insulted"],
    ["avoiding", "avoiding"],
    ["titfortat", "titfortat"],
  ];

  /** Full sentence for a mark, about `party` in relation to the other party, from the reader's point of view */
  const markSentence = (key: keyof Marks, party: string) => {
    const otherParty = party === p1 ? p2! : p1!;
    const me = party === user.id;
    const who = me ? "I" : nameOf(party);
    const whom = otherParty === user.id ? "me" : nameOf(otherParty);
    // Subject form for the other party ("something I said", not "something me said")
    const whomSubject = otherParty === user.id ? "I" : nameOf(otherParty);
    if (key === "insulted")
      return me
        ? `I feel insulted or hurt by ${whom}: something ${whomSubject} said or did wounded me, and it still affects me.`
        : `${who} feels insulted or hurt by ${whom}: something ${whomSubject} said or did wounded ${who}, and it still affects them.`;
    if (key === "avoiding")
      return me
        ? `I avoid ${whom}: I keep distance, hold back, or only talk to ${whom} when I have to.`
        : `${who} avoids ${whom}: keeps distance, holds back, or only talks to ${whom} when they have to.`;
    return me
      ? `I am in tit-for-tat mode with ${whom}: I pay back what ${whomSubject} did, with small digs, blocking or cold reactions, and it goes back and forth.`
      : `${who} is in tit-for-tat mode with ${whom}: pays back what ${whomSubject} did, with small digs, blocking or cold reactions, and it goes back and forth.`;
  };

  // Tell / mirror for one direction: speaker tells, listener mirrors, speaker confirms being understood
  const tellStep = (speaker: string, listener: string, n: 1 | 2) => {
    const me = user.id === speaker ? "speaker" : user.id === listener ? "listener" : "witness";
    return (
      <div className="space-y-4">
        <InfoNote>
          {me === "speaker" ? (
            <b>You tell what happened from your side. Take your time.</b>
          ) : me === "listener" ? (
            <b>
              Listen to {nameOf(speaker)}. Don&apos;t interrupt, don&apos;t explain, just take it in. Afterwards you will be asked to reframe
              their position until they feel understood. Then your turn comes.
            </b>
          ) : (
            <span>
              {nameOf(speaker)} tells, {nameOf(listener)} listens.
            </span>
          )}
        </InfoNote>
        <SpeakTimer
          session={session}
          reload={reload}
          timerKey={`ir-tell-${n}`}
          seconds={SPEAK_MINUTES * 60}
          speaker={`${nameOf(speaker)} tells`}
          startLabel={`Start ${SPEAK_MINUTES} minutes for ${nameOf(speaker)}`}
          onFinishedAction={<Button onClick={() => next()}>Continue: mirroring →</Button>}
          whileRunning={
            me === "speaker" ? (
              <div className="mt-4">
                <Button variant="secondary" onClick={() => next({ timer: null })}>
                  ✓ Done
                </Button>
              </div>
            ) : null
          }
        >
          <Prompts items={["What happened was …", "How it landed with me …", "What it touched in me …"]} />
        </SpeakTimer>
        <NavButtons onBack={back} />
      </div>
    );
  };

  /**
   * Mirror loop: the listener mirrors (5 min, can finish early), then the speaker answers whether they feel understood.
   * If not: the speaker tells again, or the listener mirrors again. Until the speaker feels understood.
   */
  const mirrorStep = (speaker: string, listener: string, n: 1 | 2) => {
    const understood = !!st[`understood${n}`];
    const round: number = st[`mirrorRound${n}`] ?? 0;
    const phase: "mirror" | "check" | "retell" = st[`mirrorPhase${n}`] ?? "mirror";
    const setPhase = (p: "mirror" | "check" | "retell", nextRound = round) =>
      go({ [`mirrorPhase${n}`]: p, [`mirrorRound${n}`]: nextRound, timer: null });

    let body: React.ReactNode;
    if (understood) {
      body = (
        <Card className="text-center">
          <div className="text-lg font-bold text-emerald-700">✓ {nameOf(speaker)} feels understood</div>
        </Card>
      );
    } else if (phase === "mirror") {
      body = (
        <SpeakTimer
          session={session}
          reload={reload}
          timerKey={`ir-mirror-${n}-${round}`}
          seconds={SPEAK_MINUTES * 60}
          speaker={`${nameOf(listener)} mirrors back${round > 0 ? ` · round ${round + 1}` : ""}`}
          startLabel={`Start ${SPEAK_MINUTES} minutes for ${nameOf(listener)}`}
          onFinishedAction={<Button onClick={() => setPhase("check")}>{nameOf(speaker)}: do you feel understood? →</Button>}
          whileRunning={
            user.id === listener ? (
              <div className="mt-4">
                <Button variant="secondary" onClick={() => setPhase("check")}>
                  ✓ I&apos;m done
                </Button>
              </div>
            ) : null
          }
        >
          <p className="mx-auto max-w-xl text-slate-500">
            {user.id === listener
              ? `Repeat in your own words what you heard from ${nameOf(speaker)}, without adding anything or interpreting.`
              : `${nameOf(listener)} repeats in their own words what they heard from ${nameOf(speaker)}.`}
          </p>
          <Prompts items={["What I heard you say is …", "It landed with you as …", "Did I get it right?"]} />
        </SpeakTimer>
      );
    } else if (phase === "retell") {
      body = (
        <SpeakTimer
          session={session}
          reload={reload}
          timerKey={`ir-retell-${n}-${round}`}
          seconds={SPEAK_MINUTES * 60}
          speaker={`${nameOf(speaker)} tells again`}
          startLabel={`Start ${SPEAK_MINUTES} minutes for ${nameOf(speaker)}`}
          onFinishedAction={<Button onClick={() => setPhase("mirror", round + 1)}>{nameOf(listener)} mirrors again →</Button>}
          whileRunning={
            user.id === speaker ? (
              <div className="mt-4">
                <Button variant="secondary" onClick={() => setPhase("mirror", round + 1)}>
                  ✓ I&apos;m done
                </Button>
              </div>
            ) : null
          }
        >
          <p className="mx-auto max-w-xl text-slate-500">
            {user.id === speaker ? "Tell what was missing or not understood yet." : `${nameOf(speaker)} tells what was missing. Listen.`}
          </p>
        </SpeakTimer>
      );
    } else {
      body = (
        <Card className="text-center">
          <div className="text-lg font-bold">{user.id === speaker ? "Do you feel understood?" : `${nameOf(speaker)}, do you feel understood?`}</div>
          {user.id === speaker ? (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="success" onClick={() => go({ [`understood${n}`]: true })}>
                Yes, I feel understood
              </Button>
              <Button variant="secondary" onClick={() => setPhase("retell")}>
                Not yet: I tell again
              </Button>
              <Button variant="secondary" onClick={() => setPhase("mirror", round + 1)}>
                Not yet: {nameOf(listener)} mirrors again
              </Button>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-400">Only {nameOf(speaker)} can answer this.</p>
          )}
          {round > 0 && <p className="mt-3 text-xs text-slate-400">Round {round + 1}</p>}
        </Card>
      );
    }

    return (
      <div className="space-y-4">
        {body}
        <NavButtons
          onBack={back}
          onNext={understood ? () => next() : undefined}
          nextLabel={n === 1 ? `Now ${nameOf(listener)} tells →` : "Continue →"}
        />
      </div>
    );
  };


  let content: React.ReactNode = null;

  if (step === "setup") {
    content = (
      <Card>
        <h2 className="text-xl font-bold">Insult resolution</h2>
        <p className="mt-2 text-slate-600">
          A slight, a snub or an insult, small or big, can quietly poison the trust between founders. This guided conversation helps you
          repair it. Both of you tell your side and are heard, then you acknowledge each other and find what helps.
        </p>
        {session.topic && (
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
            <span className="font-semibold">About: </span>
            {session.topic}
          </div>
        )}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Field label="Party 1 (speaks first)">
            <Select value={sel1} onChange={(e) => setSel1(e.target.value)}>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.display_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Party 2">
            <Select value={sel2} onChange={(e) => setSel2(e.target.value)}>
              {members
                .filter((m) => m.user_id !== sel1)
                .map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.display_name}
                  </option>
                ))}
            </Select>
          </Field>
        </div>
        {members.length > 2 && <p className="mt-2 text-sm text-slate-500">The other co-founders are witnesses and hold the space.</p>}
        <div className="mt-5">
          <Rules
            items={[
              "One speaks, the other listens. No interrupting.",
              "While listening: do not defend, explain or justify. Your turn to tell comes.",
              "Speak about yourself: what happened, how it landed, what it touched in you.",
              "Assume there was no bad intention, and that the hurt is real anyway.",
              "Either of you can ask for a pause at any time.",
            ]}
          />
        </div>
        <NavButtons
          onNext={() =>
            go({
              step: "assess",
              ia_start: new Date().toISOString(),
              ...Object.fromEntries(members.flatMap((m) => [[`ia_done_${m.user_id}`, false], [`ia_read_${m.user_id}`, false]])),
              hurtId: sel1,
              otherId: sel2,
              understood1: false,
              understood2: false,
              mirrorRound1: 0,
              mirrorPhase1: "mirror",
              mirrorRound2: 0,
              mirrorPhase2: "mirror",
              ...Object.fromEntries(members.map((m) => [`rating_${m.user_id}`, null])),
            })
          }
          nextDisabled={!sel1 || !sel2 || sel1 === sel2}
          nextLabel="Begin →"
        />
      </Card>
    );
  }

  if (p1 && p2 && step === "assess") {
    const iAmDone = !!st[`ia_done_${user.id}`];
    const setMark = (party: string, key: keyof Marks, value: boolean) =>
      setMine((a) => ({ ...a, marks: { ...a.marks, [party]: { ...(a.marks[party] ?? emptyMarks), [key]: value } } }));
    content = (
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <Card>
          <h2 className="text-xl font-bold">How do you see it?</h2>
          <p className="mb-4 text-slate-500">
            Alone, without talking: for each of the two, read the statements and mark Yes if you feel or think it is true, No if not. Everyone takes part, also the other team members.
          </p>
          <div className="space-y-4">
            {[p1, p2].map((party) => (
              <div key={party} className="rounded-xl border border-line p-4">
                <div className="mb-3 flex items-center gap-2 font-bold">
                  <Avatar name={nameOf(party)} userId={party} size={8} />
                  {party === user.id ? "Me" : nameOf(party)}
                </div>
                <div className="space-y-2">
                  {MARK_LABELS.map(([key, label]) => {
                    const on = !!mine.marks[party]?.[key];
                    return (
                      <div key={key} className="flex items-center justify-between gap-3">
                        <span className="text-sm leading-snug">
                          {markSentence(key, party)}
                        </span>
                        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-sm font-semibold">
                          {[true, false].map((v) => (
                            <button
                              key={String(v)}
                              disabled={iAmDone}
                              onClick={() => setMark(party, key, v)}
                              className={cx(
                                "rounded-md px-3 py-1 transition",
                                on === v ? (v ? "bg-rose-500 text-white shadow-sm" : "bg-white text-ink shadow-sm") : "text-slate-500",
                              )}
                            >
                              {v ? "Yes" : "No"}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {yesFor(mine, party) && (
                  <div className="mt-3">
                    <Field
                      label={`Why do you think so about ${party === user.id ? "yourself" : nameOf(party)}? What could be the initial conflict: a situation or a decision?`}
                    >
                      <Textarea
                        rows={3}
                        value={mine.statements?.[party] ?? ""}
                        disabled={iAmDone}
                        onChange={(e) => setMine({ ...mine, statements: { ...(mine.statements ?? {}), [party]: e.target.value } })}
                      />
                    </Field>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
        {timerBox}
      </div>
    );
  }

  if (p1 && p2 && step === "read") {
    content = (
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <InfoNote>Read everyone&apos;s view quietly. Then you come together and start with {nameOf(p1)} telling.</InfoNote>
          <div className="grid gap-4 md:grid-cols-2">
            {members.map((m) => {
              const a = assessmentOf(m.user_id);
              return (
                <Card key={m.user_id}>
                  <div className="mb-3 flex items-center gap-2 font-bold">
                    <Avatar name={m.display_name} userId={m.user_id} size={8} />
                    {m.user_id === user.id ? "My view" : `${m.display_name}'s view`}
                  </div>
                  {!a ? (
                    <p className="text-sm text-slate-400">No answers.</p>
                  ) : (
                    <>
                      <div className="space-y-3 text-sm">
                        {[p1, p2].filter((party) => yesFor(a, party)).map((party) => (
                          <div key={party} className="space-y-1">
                            {MARK_KEYS.filter((key) => a.marks[party]?.[key]).map((key) => (
                              <div key={party + key} className="flex items-start gap-2">
                                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                                {markSentence(key, party)}
                              </div>
                            ))}
                            {a.statements?.[party] && (
                              <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3">
                                <span className="font-semibold">Why: </span>
                                {a.statements[party]}
                              </p>
                            )}
                          </div>
                        ))}
                        {![p1, p2].some((party) => MARK_LABELS.some(([key]) => a.marks[party]?.[key])) && (
                          <div className="text-slate-400">Sees no insult, avoidance or tit for tat.</div>
                        )}
                      </div>
                      {a.statement && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm">{a.statement}</p>}
                    </>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
        {timerBox}
      </div>
    );
  }

  if (p1 && p2 && step === "tell1") content = tellStep(p1, p2, 1);
  if (p1 && p2 && step === "mirror1") content = mirrorStep(p1, p2, 1);
  if (p1 && p2 && step === "tell2") content = tellStep(p2, p1, 2);
  if (p1 && p2 && step === "mirror2") content = mirrorStep(p2, p1, 2);

  if (p1 && p2 && step === "acknowledge") {
    content = (
      <div className="space-y-4">
        <Card>
          <h2 className="text-xl font-bold">Acknowledge</h2>
          <p className="mt-1 text-slate-500">
            Both can now acknowledge, do a handshake, propose a solution, utter a wish, or apologise if they want.
          </p>
          <Prompts items={["I see that when I …", "… it hurt you, because …", "I'm sorry for …"]} />
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {[p1, p2].map((uid) => {
              const doneAck = !!st[`ack_${uid}`];
              return (
                <div key={uid} className={cx("flex items-center gap-3 rounded-xl p-3", doneAck ? "bg-emerald-50" : "bg-slate-50")}>
                  <Avatar name={nameOf(uid)} userId={uid} size={8} />
                  <span className="flex-1 font-semibold">{nameOf(uid)}</span>
                  {doneAck ? (
                    <span className="text-sm font-semibold text-emerald-700">✓ done</span>
                  ) : user.id === uid ? (
                    <Button size="sm" variant="success" onClick={() => go({ [`ack_${uid}`]: true })}>
                      ✓ I&apos;m done
                    </Button>
                  ) : (
                    <span className="text-sm text-slate-400">…</span>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
        <InfoNote>Just receive it. You don&apos;t have to forgive anything right now.</InfoNote>
        <NavButtons onBack={back} onNext={() => next()} nextDisabled={!st[`ack_${p1}`] || !st[`ack_${p2}`]} nextLabel="On to repair →" />
      </div>
    );
  }

  if (p1 && p2 && step === "repair") {
    content = (
      <div className="space-y-4">
        <Card>
          <h2 className="text-xl font-bold">Repair</h2>
          <p className="mt-1 text-slate-500">
            Both say what would help them, and what they can offer. Find something concrete: a gesture, a different way of doing
            things, an agreement for the future.
          </p>
          <Prompts items={["What would help me is …", "What I can offer is …", "From now on we …"]} />
          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setAgreementOpen(true)}>
              + Write an agreement into the playbook (Collab Game)
            </Button>
          </div>
          {st.agreementAdded && <p className="mt-2 text-sm text-emerald-600">Agreement added as an experiment ✓</p>}
        </Card>
        <NavButtons onBack={back} onNext={() => next()} nextLabel="Close →" />
        <Modal open={agreementOpen} onClose={() => setAgreementOpen(false)} title="New agreement · Collab Game">
          {agreementOpen && (
            <ItemEditor
              chapter="collab"
              onDone={() => {
                setAgreementOpen(false);
                go({ agreementAdded: true });
              }}
              onCancel={() => setAgreementOpen(false)}
            />
          )}
        </Modal>
      </div>
    );
  }

  if (p1 && p2 && step === "close") {
    const done = session.outcome;
    content = (
      <Card>
        <h2 className="text-xl font-bold">How does it feel now?</h2>
        <p className="mt-1 text-slate-500">Each of you says honestly how resolved it feels. It&apos;s okay if it isn&apos;t fully resolved yet.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {[p1, p2].map((uid) => (
            <div key={uid} className="rounded-2xl border border-line p-4">
              <div className="mb-3 flex items-center gap-2 font-bold">
                <Avatar name={nameOf(uid)} userId={uid} size={8} />
                {nameOf(uid)}
              </div>
              <div className="flex flex-wrap gap-1">
                {[1, 2, 3, 4, 5].map((v) => (
                  <button
                    key={v}
                    disabled={user.id !== uid}
                    onClick={() => go({ [`rating_${uid}`]: v })}
                    className={cx(
                      "h-10 w-10 rounded-xl border-2 font-bold transition disabled:cursor-default",
                      ratings[uid] === v ? "border-brand bg-brand text-white" : "border-line bg-white",
                      user.id === uid && "hover:border-brand",
                    )}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <div className="mt-2 text-xs text-slate-400">1 = not resolved at all · 5 = fully resolved</div>
            </div>
          ))}
        </div>

        {done ? (
          <div className="mt-6 rounded-2xl bg-emerald-50 p-4 text-emerald-900">
            {done.resolved ? (
              <b>OK for now for both of you. Thank you both for your courage.</b>
            ) : (
              <b>Not fully resolved yet. Follow-up {done.follow_up ? `on ${fmtDateTime(done.follow_up)}` : "planned"}, in your Team Schedule.</b>
            )}
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-end gap-3 border-t border-line pt-5">
            <div className="flex flex-wrap items-center gap-2">
              {[p1, p2].map((uid) => (
                <span
                  key={uid}
                  className={cx(
                    "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold",
                    st[`okNow_${uid}`] ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500",
                  )}
                >
                  <Avatar name={nameOf(uid)} userId={uid} size={6} />
                  {nameOf(uid)} {st[`okNow_${uid}`] ? "✓ OK for now" : "…"}
                </span>
              ))}
              {(user.id === p1 || user.id === p2) && !st[`okNow_${user.id}`] && (
                <Button
                  variant="success"
                  onClick={async () => {
                    const otherParty = user.id === p1 ? p2 : p1;
                    await setShared(session, { [`okNow_${user.id}`]: true }, reload);
                    // When both are OK for now, record it
                    if (st[`okNow_${otherParty}`]) {
                      check(
                        await supabase()
                          .from("ft_sessions")
                          .update({ outcome: { resolved: true, ratings, decided_at: new Date().toISOString() } })
                          .eq("id", session.id),
                      );
                      reload();
                    }
                  }}
                >
                  ✓ OK for now
                </Button>
              )}
            </div>
            <div className="flex items-end gap-2">
              <Field label="Or follow up on (date & time)">
                <Input type="datetime-local" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
              </Field>
              <Button
                variant="secondary"
                disabled={!followUp}
                onClick={async () => {
                  const sb = supabase();
                  // Only one follow-up in the books: if a co-founder already planned it, keep theirs
                  const { data: fresh } = await sb.from("ft_sessions").select("outcome").eq("id", session.id).single();
                  if (fresh?.outcome) {
                    reload();
                    return;
                  }
                  const start = new Date(followUp);
                  const [follow] = await createSessions({
                    teamId: session.team_id,
                    userId: user.id,
                    type: "insult_resolution",
                    title: "Follow-up: Insult resolution",
                    topic: [session.topic, `Follow-up for ${nameOf(p1)} and ${nameOf(p2)}`].filter(Boolean).join(" · "),
                    start,
                    durationMin: session.duration_min,
                    recurrence: "none",
                  });
                  // The follow-up opens directly as an insult resolution
                  check(await sb.from("ft_sessions").update({ state: { kind: "insult" } }).eq("id", follow.id));
                  check(
                    await sb
                      .from("ft_sessions")
                      .update({ outcome: { resolved: false, follow_up: start.toISOString(), follow_up_session: follow.id, ratings, decided_at: new Date().toISOString() } })
                      .eq("id", session.id),
                  );
                  reload();
                }}
              >
                Not yet: plan follow-up
              </Button>
            </div>
          </div>
        )}
        {session.status !== "done" && (
          <div className="mt-6">
            <Button
              disabled={!done}
              onClick={async () => {
                await setSessionStatus(session.id, "done");
                reload();
              }}
            >
              End session
            </Button>
            {!done && <p className="mt-2 text-xs text-slate-400">You can end the session once it is OK for now for both of you, or a follow-up is planned.</p>}
          </div>
        )}
      </Card>
    );
  }

  const speaking = step === "tell1" ? p1 : step === "tell2" ? p2 : undefined;

  return (
    <div>
      <Stepper steps={STEPS} current={step} />
      {p1 && p2 && step !== "setup" && (
        <Card className="mb-6">
          <Pair a={p1} b={p2} speaking={speaking} />
        </Card>
      )}
      {content}
      {step !== "setup" && (!p1 || !p2) && (
        <Card>
          <p>Please start from the beginning.</p>
          <Button className="mt-3" onClick={() => go({ step: "setup" })}>
            Back to start
          </Button>
        </Card>
      )}
    </div>
  );
}
