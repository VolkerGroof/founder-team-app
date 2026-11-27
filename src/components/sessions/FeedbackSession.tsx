"use client";

import { useEffect, useRef, useState } from "react";
import { EntryForm } from "@/components/journal/EntryForm";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Button, Card, cx, Modal } from "@/components/ui";
import { SPEAK_MINUTES } from "@/lib/constants";
import { setSessionStatus } from "@/lib/data";
import { NavButtons, Rules, SessionProps, setShared, SpeakTimer, Stepper } from "./kit";

export function FeedbackSession({ session, reload }: SessionProps) {
  const { members, user, nameOf } = useTeam();
  const st = session.state;
  const step: string = st.step ?? "intro";
  const pairIndex: number = st.pairIndex ?? 0;
  const go = (patch: Record<string, unknown>) => setShared(session, patch, reload);
  const [noteOpen, setNoteOpen] = useState(false);

  const TEAM = "team";
  // Every founder gives feedback to every other founder; the last round: each founder gives feedback to us as a team
  const pairs = [
    ...members.flatMap((g) => members.filter((r) => r.user_id !== g.user_id).map((r) => ({ giver: g.user_id, receiver: r.user_id }))),
    ...members.map((g) => ({ giver: g.user_id, receiver: TEAM })),
  ];
  const receiverName = (r: string) => (r === TEAM ? "us as a team" : nameOf(r));
  const pair = pairs[pairIndex];

  const nextPair = () => (pairIndex < pairs.length - 1 ? go({ pairIndex: pairIndex + 1, timer: null }) : go({ step: "done", timer: null }));

  // Start the feedback for everyone once all founders are ready
  const allReady = members.every((m) => st[`fb_ready_${m.user_id}`]);
  const starting = useRef(false);
  useEffect(() => {
    if (step !== "prep" || !allReady || starting.current) return;
    starting.current = true;
    go({ step: "pairs", pairIndex: 0, timer: null }).finally(() => (starting.current = false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, allReady]);

  const steps = [
    { key: "intro", label: "Explanation" },
    { key: "prep", label: "Preparation" },
    { key: "pairs", label: "Feedback" },
    { key: "done", label: "Close" },
  ];

  const rules = (
    <Rules
      items={[
        "Giver: uses one of the two threads or expresses the feedback in their own words.",
        "Receiver: only questions for understanding. No answer, no self-explanation, no justification.",
        "Take it in. You decide later what you do with it.",
      ]}
    />
  );

  return (
    <div>
      <Stepper steps={steps} current={step} />
      {step === "intro" && (
        <Card>
          <h2 className="text-xl font-bold">Feedback session</h2>
          <div className="mt-2 space-y-3 text-slate-600">
            <p>
              Feedback can be tough to take. It can also be tough to give. Still, the more truthful and really felt it is, the more you
              will benefit as a team.
            </p>
            <p>
              Even when you are wrong, it is good not to hold back and to express what you feel and think: for the giver, because you
              have it off your mind; for the receiver, to think about it.
            </p>
            <p>
              Sometimes it is really hard to take. Then you have to resist reacting immediately, although it triggers your defence. Just
              take it and live with it for at least a couple of days. Maybe you can see it differently, or let it pass.
            </p>
            <p>Only come back to it after some days, when you feel calm about it.</p>
          </div>
          <div className="mt-4">{rules}</div>
          <NavButtons
            onNext={() => go({ step: "prep", ...Object.fromEntries(members.map((m) => [`fb_ready_${m.user_id}`, false])) })}
            nextLabel="Continue →"
          />
        </Card>
      )}

      {step === "prep" && (
        <Card>
          <h2 className="text-xl font-bold">Preparation</h2>
          <div className="mt-2 space-y-3 text-slate-600">
            <p>Try to give the feedback from an open heart.</p>
            <p>
              If you feel anger or resentment, express it verbally: &quot;I am angry that this or that happens.&quot; or &quot;I resent you for
              …&quot;. Try to express it in the most neutral way you can. Also express sadness, happiness or shame if it turns up while
              speaking.
            </p>
            <p>It is better to express it, because the others will feel it anyway. The truth expressed is better.</p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            {members.map((m) => (
              <span
                key={m.user_id}
                className={cx(
                  "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold",
                  st[`fb_ready_${m.user_id}`] ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500",
                )}
              >
                <Avatar name={m.display_name} userId={m.user_id} size={6} />
                {m.display_name} {st[`fb_ready_${m.user_id}`] ? "✓ ready" : "…"}
              </span>
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            {!st[`fb_ready_${user.id}`] && (
              <Button variant="success" onClick={() => go({ [`fb_ready_${user.id}`]: true })}>
                ✓ I&apos;m ready
              </Button>
            )}
          </div>
          <p className="mt-2 text-right text-xs text-slate-400">The feedback starts as soon as everyone is ready.</p>
        </Card>
      )}

      {step === "pairs" && pair && (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <Card>
              <div className="flex flex-wrap items-center justify-center gap-4 py-2 text-center">
                <div className="flex flex-col items-center gap-1">
                  <Avatar name={nameOf(pair.giver)} userId={pair.giver} size={14} highlight />
                  <span className="font-bold">{nameOf(pair.giver)}</span>
                  <span className="text-xs text-slate-400">gives</span>
                </div>
                <span className="text-3xl text-slate-300">→</span>
                <div className="flex flex-col items-center gap-1">
                  {pair.receiver === TEAM ? (
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-lg font-extrabold text-brand-dark">We</span>
                  ) : (
                    <Avatar name={nameOf(pair.receiver)} userId={pair.receiver} size={14} />
                  )}
                  <span className="font-bold">{pair.receiver === TEAM ? "Us as a team" : nameOf(pair.receiver)}</span>
                  <span className="text-xs text-slate-400">{pair.receiver === TEAM ? "how we behave as a team" : "receives"}</span>
                </div>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {[
                  { title: "Thread 1", items: ["What I noticed …", "What it means to me or to us as a team …", "What I need …", "I wish …"] },
                  {
                    title: "Thread 2",
                    items: ["About …", "I think you did well in …", "I think you didn't do well in …", "I think you can improve … in this way …"],
                  },
                ].map((thread) => (
                  <div key={thread.title} className="rounded-2xl bg-brand-soft p-4">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-dark">{thread.title}</div>
                    <ol className="space-y-2">
                      {thread.items.map((t, i) => (
                        <li key={t} className="flex gap-2 font-bold">
                          <span className="text-brand-dark">{i + 1}</span>
                          {t}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
              {pair.receiver === user.id && (
                <div className="mt-4 rounded-xl bg-violet-50 p-3 text-sm text-violet-900">
                  You receive. Only ask questions for understanding.{" "}
                  <button className="font-semibold underline" onClick={() => setNoteOpen(true)}>
                    Write a private note to your journal
                  </button>
                </div>
              )}
            </Card>
            <SpeakTimer
              session={session}
              reload={reload}
              timerKey={`fb-${pairIndex}`}
              seconds={SPEAK_MINUTES * 60}
              speaker={`${nameOf(pair.giver)} gives feedback to ${receiverName(pair.receiver)}`}
              startLabel={`Start my ${SPEAK_MINUTES} minutes`}
              startableBy={pair.giver === user.id}
              waitingLabel={`Waiting for ${nameOf(pair.giver)} to start.`}
              onFinishedAction={<Button onClick={nextPair}>{pairIndex < pairs.length - 1 ? "Next pair →" : "Finish →"}</Button>}
              whileRunning={
                pair.giver === user.id ? (
                  <div className="mt-4">
                    <Button variant="secondary" onClick={nextPair}>
                      ✓ I&apos;m done
                    </Button>
                  </div>
                ) : null
              }
            />
            <NavButtons onBack={() => (pairIndex > 0 ? go({ pairIndex: pairIndex - 1, timer: null }) : go({ step: "prep" }))} />
          </div>
          <div className="space-y-4">
            {rules}
            <Card className="!p-3">
              <div className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-slate-400">
                Rounds ({pairIndex + 1}/{pairs.length})
              </div>
              {pairs.map((p, i) => (
                <div key={i}>
                  <button
                    onClick={() => go({ pairIndex: i, timer: null })}
                    className={cx("block w-full rounded-lg px-2 py-1 text-left text-sm", i === pairIndex ? "bg-brand-soft font-semibold" : i < pairIndex ? "text-slate-400" : "hover:bg-slate-50")}
                  >
                    {nameOf(p.giver)} → {receiverName(p.receiver)}
                  </button>
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      {step === "done" && (
        <Card className="text-center">
          <h2 className="text-xl font-bold">Feedback round complete</h2>
          <p className="mt-1 text-slate-500">Let it sink in. Turn what resonates into reflection items in Self-development.</p>
          <div className="mt-6 flex justify-center gap-2">
            {session.status !== "done" && <Button onClick={async () => { await setSessionStatus(session.id, "done"); reload(); }}>End session</Button>}
          </div>
        </Card>
      )}

      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title="Private note">
        {noteOpen && (
          <EntryForm
            initial={{ category: "personal", body: `Feedback from ${pair ? nameOf(pair.giver) : ""}: ` }}
            experiments={[]}
            reflectionItems={[]}
            fixedCategory
            fixedLink
            onSaved={() => setNoteOpen(false)}
            onCancel={() => setNoteOpen(false)}
          />
        )}
      </Modal>
    </div>
  );
}
