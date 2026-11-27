"use client";

import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, cx, Empty, Spinner, useAction } from "@/components/ui";
import { REFLECTION_SOURCES } from "@/lib/constants";

const FEEDBACK_MINUTES = 2;
import { loadReflectionItems, setSessionStatus } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { ReflectionItem, ReflectionLearning } from "@/lib/types";
import { NavButtons, Rules, SessionProps, setShared, SpeakerRow, SpeakTimer, Stepper } from "./kit";

/** What a founder chose to show the team: a snapshot, so private data stays private otherwise. */
interface SharedItem {
  id: string;
  question: string;
  source: ReflectionItem["source"];
  learnings: { date: string; text: string }[];
  gains: { date: string; text: string }[];
}

const shareKey = (uid: string) => `osw_share_${uid}`;
const posKey = (uid: string) => `osw_pos_${uid}`;

function SharedItemView({ item }: { item: SharedItem }) {
  return (
    <div>
      <Badge className="bg-violet-100 text-violet-800">{REFLECTION_SOURCES[item.source]}</Badge>
      <h2 className="mt-2 text-2xl font-extrabold">“{item.question}”</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {(
          [
            { key: "learnings", label: "Learnings", box: "bg-sky-50", head: "text-sky-700" },
            { key: "gains", label: "Gains", box: "bg-emerald-50", head: "text-emerald-700" },
          ] as const
        ).map((f) => (
          <div key={f.key} className={cx("rounded-xl p-4 text-sm", f.box)}>
            <div className={cx("mb-2 text-xs font-bold uppercase tracking-wide", f.head)}>{f.label}</div>
            {item[f.key].length === 0 ? (
              <p className="text-slate-400">–</p>
            ) : (
              <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {item[f.key].map((l, i) => (
                  <div key={i}>
                    <div className="text-xs font-bold text-slate-500">{fmtDate(l.date)}</div>
                    <p className="whitespace-pre-wrap text-ink">{l.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OpenSelfwork({ session, reload }: SessionProps) {
  const { team, user, members, nameOf } = useTeam();
  const st = session.state;
  const step: string = st.step ?? "intro";
  const idx: number = st.speakerIndex ?? 0;
  const phase: "sharing" | "responses" = st.phase ?? "sharing";
  const responder: number = st.responderIndex ?? 0;
  const go = (patch: Record<string, unknown>) => setShared(session, patch, reload);
  const act = useAction();
  const speaker = members[idx];
  const responders = members.filter((m) => m.user_id !== speaker?.user_id);
  const isMe = speaker?.user_id === user.id;

  // My own reflection items with learnings & gains (private, only loaded for myself)
  const { data: mine } = useLive(
    async () => {
      const [items, learnings] = await Promise.all([
        loadReflectionItems(team.id, user.id),
        supabase().from("ft_reflection_learnings").select("*").eq("team_id", team.id).eq("user_id", user.id).order("created_at", { ascending: false }),
      ]);
      return { items: items.filter((i) => i.active), learnings: check(learnings) as ReflectionLearning[] };
    },
    [team.id, user.id],
  );
  if (!mine) return <Spinner />;

  const sharedOf = (uid: string): SharedItem[] => (st[shareKey(uid)] as SharedItem[] | undefined) ?? [];
  const shared = speaker ? sharedOf(speaker.user_id) : [];
  const pos: number = speaker ? Math.min(st[posKey(speaker.user_id)] ?? 0, Math.max(0, shared.length - 1)) : 0;
  const current = shared[pos];

  function snapshot(item: ReflectionItem): SharedItem {
    const ls = mine!.learnings.filter((l) => l.reflection_item_id === item.id);
    return {
      id: item.id,
      question: item.question,
      source: item.source,
      learnings: ls.filter((l) => l.learnings.trim()).map((l) => ({ date: l.created_at, text: l.learnings })),
      gains: ls.filter((l) => l.gains.trim()).map((l) => ({ date: l.created_at, text: l.gains })),
    };
  }

  const shareItem = (item: ReflectionItem) =>
    act.run(async () => {
      const list = [...sharedOf(user.id).filter((s) => s.id !== item.id), snapshot(item)];
      await setShared(session, { [shareKey(user.id)]: list, [posKey(user.id)]: list.length - 1 }, reload);
    });

  const nextSpeaker = () =>
    idx < members.length - 1 ? go({ speakerIndex: idx + 1, phase: "sharing", responderIndex: 0 }) : go({ step: "done" });

  const steps = [
    { key: "intro", label: "Explanation" },
    { key: "round", label: "Sharing" },
    { key: "done", label: "Close" },
  ];

  return (
    <div>
      <Stepper steps={steps} current={step} />
      {step === "intro" && (
        <Card>
          <h2 className="text-xl font-bold">Open selfwork session</h2>
          <p className="mt-2 text-slate-600">
            Work openly on yourself, with your co-founders as witnesses. One founder after another shares their reflection items, one
            by one, together with the learnings and gains from their recaps, and tells in their own words what happened, how things
            are going and what their goal is. Afterwards, the co-founders can give feedback, advice and suggestions, up to 2 minutes
            each. When a founder has shared everything they want to share, the next founder follows, until everyone has shared.
          </p>
          <div className="mt-4">
            <Rules
              items={[
                "The sharing founder decides which reflection items to show. Nothing is shared automatically.",
                "While someone shares: listen, don't interrupt, don't comment.",
                `Optionally, after a founder has shared, each co-founder gives feedback for up to ${FEEDBACK_MINUTES} minutes: feedback, advice and suggestions.`,
              ]}
            />
          </div>
          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold text-slate-500">Order</div>
            <SpeakerRow members={members} />
          </div>
          <NavButtons onNext={() => go({ step: "round", speakerIndex: 0, phase: "sharing", responderIndex: 0 })} nextLabel="Begin →" />
        </Card>
      )}

      {step === "round" && speaker && (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <Card>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{isMe ? "Your turn to share" : `${speaker.display_name} shares`}</h2>
                <SpeakerRow members={members} current={speaker.user_id} done={members.slice(0, idx).map((m) => m.user_id)} />
              </div>

              {phase === "sharing" &&
                (current ? (
                  <>
                    <div className="mb-3 text-xs font-semibold text-slate-400">
                      Reflection item {pos + 1} of {shared.length} shared
                    </div>
                    <SharedItemView item={current} />
                    <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                      {isMe ? "Now tell in your own words what happened, how things are going, what's your goal here." : `${speaker.display_name} tells what happened, how things are going and what their goal is. Listen.`}
                    </p>
                    {shared.length > 1 && (
                      <div className="mt-4 flex flex-wrap gap-1">
                        {shared.map((s, i) => (
                          <button
                            key={s.id}
                            onClick={() => go({ [posKey(speaker.user_id)]: i })}
                            className={cx("rounded-full px-3 py-1 text-xs font-semibold", i === pos ? "bg-brand text-white" : "bg-slate-100 text-slate-500")}
                          >
                            {i + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <Empty>
                    {isMe ? "Choose a reflection item on the right to share it." : `Waiting for ${speaker.display_name} to share a reflection item.`}
                  </Empty>
                ))}

              {phase === "sharing" && (
                <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-line pt-4">
                  <Button variant="ghost" onClick={() => (idx > 0 ? go({ speakerIndex: idx - 1, phase: "sharing" }) : go({ step: "intro" }))}>
                    ← Back
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" disabled={!current} onClick={() => go({ phase: "responses", responderIndex: 0 })}>
                      Feedback ({FEEDBACK_MINUTES} min each)
                    </Button>
                    <Button disabled={!current} onClick={nextSpeaker}>
                      {idx < members.length - 1 ? `Done: ${members[idx + 1].display_name} is next →` : "Done: close the session →"}
                    </Button>
                  </div>
                </div>
              )}
            </Card>

            {phase === "responses" && responders[responder] && (
              <SpeakTimer
                session={session}
                reload={reload}
                timerKey={`osw-${idx}-${responder}`}
                seconds={FEEDBACK_MINUTES * 60}
                speaker={`Feedback from ${responders[responder].display_name} to ${speaker.display_name}`}
                startLabel={`Start ${FEEDBACK_MINUTES} minutes for ${responders[responder].display_name}`}
                whileRunning={
                  <div className="mt-4 space-y-3">
                    <p className="text-lg font-bold text-brand-dark">Give feedback, advice and suggestions to {speaker.display_name}</p>
                    {responders[responder].user_id === user.id && (
                      <Button
                        variant="secondary"
                        onClick={() => (responder < responders.length - 1 ? go({ responderIndex: responder + 1, timer: null }) : nextSpeaker())}
                      >
                        ✓ Done
                      </Button>
                    )}
                  </div>
                }
                onFinishedAction={
                  responder < responders.length - 1 ? (
                    <Button size="lg" onClick={() => go({ responderIndex: responder + 1, timer: null })}>
                      Next feedback: {responders[responder + 1].display_name}
                    </Button>
                  ) : (
                    <Button size="lg" onClick={nextSpeaker}>
                      {idx < members.length - 1 ? `Next: ${members[idx + 1].display_name} shares` : "Close the session"}
                    </Button>
                  )
                }
              />
            )}
            {phase === "responses" && (
              <Button variant="ghost" onClick={() => go({ phase: "sharing" })}>
                ← Back to {speaker.display_name}&apos;s reflection items
              </Button>
            )}
          </div>

          <Card className="!bg-slate-50">
            {isMe ? (
              <>
                <h3 className="font-bold">Your reflection items</h3>
                <p className="mb-3 text-xs text-slate-500">Share them one by one. Only what you share becomes visible to your co-founders.</p>
                {mine.items.length === 0 ? (
                  <p className="text-sm text-slate-400">You have no active reflection items.</p>
                ) : (
                  <div className="space-y-2">
                    {mine.items.map((item) => {
                      const isShared = sharedOf(user.id).some((s) => s.id === item.id);
                      const count = mine.learnings.filter((l) => l.reflection_item_id === item.id).length;
                      return (
                        <div key={item.id} className="rounded-xl border border-line bg-white p-3">
                          <div className="text-sm font-semibold">{item.question}</div>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-400">{count} recap{count === 1 ? "" : "s"}</span>
                            <Button size="sm" variant={isShared ? "secondary" : "primary"} disabled={act.busy} onClick={() => shareItem(item)}>
                              {isShared ? "Show again" : "Share"}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-500">
                Listen to {nameOf(speaker.user_id)}. When it&apos;s your turn, your reflection items appear here.
              </p>
            )}
          </Card>
        </div>
      )}

      {step === "done" && (
        <Card className="text-center">
          <h2 className="text-xl font-bold">Thank you for working on yourselves, together</h2>
          <div className="mt-6 flex justify-center gap-2">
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
      )}
    </div>
  );
}
