"use client";

import { useTeam } from "@/components/TeamContext";
import { Button, Card } from "@/components/ui";
import { HONEST_SHARING_STARTERS, SPEAK_MINUTES } from "@/lib/constants";
import { setSessionStatus } from "@/lib/data";
import { NavButtons, Rules, SessionProps, setShared, SpeakerRow, SpeakTimer, Stepper } from "./kit";

export function HonestSharing({ session, reload }: SessionProps) {
  const { members, user } = useTeam();
  const st = session.state;
  const step: string = st.step ?? "intro";
  const idx: number = st.speakerIndex ?? 0;
  const round: number = st.round ?? 1;
  const go = (patch: Record<string, unknown>) => setShared(session, patch, reload);
  const speaker = members[idx % Math.max(members.length, 1)];

  const steps = [
    { key: "intro", label: "Explanation" },
    { key: "speaking", label: "Sharing" },
    { key: "done", label: "Close" },
  ];

  return (
    <div>
      <Stepper steps={steps} current={step} />
      {step === "intro" && (
        <Card>
          <h2 className="text-xl font-bold">Honest sharing training</h2>
          <p className="mt-2 text-slate-600">
            You learn to share what <i>is</i>, without acting out aggression. One founder speaks for {SPEAK_MINUTES} minutes, using the
            three sentence starters again and again. The others listen attentively and observe, without commenting and without reacting.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {HONEST_SHARING_STARTERS.map((s, i) => (
              <div key={s} className="rounded-2xl bg-brand-soft p-4">
                <div className="text-xs font-bold text-brand-dark">Sentence starter {i + 1}</div>
                <div className="mt-1 text-lg font-bold">{s}</div>
              </div>
            ))}
          </div>
          <div className="mt-5">
            <Rules
              items={[
                `Each speaker has exactly ${SPEAK_MINUTES} minutes. The timer runs to the end, so silence is part of it.`,
                "Listeners: stay present, keep eye contact, no nodding, no comments, no facial reactions.",
                "Speak about yourself, in I-statements. No accusations, no analysing the others.",
                "Rest between speakers. Start the next round only when everyone is ready.",
              ]}
            />
          </div>
          <div className="mt-5">
            <div className="mb-2 text-sm font-semibold text-slate-500">Speaking order</div>
            <SpeakerRow members={members} />
          </div>
          <NavButtons onNext={() => go({ step: "speaking", speakerIndex: 0, round: 1 })} nextLabel="Begin →" />
        </Card>
      )}

      {step === "speaking" && speaker && (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <SpeakTimer
              session={session}
              reload={reload}
              timerKey={`hs-${round}-${idx}`}
              seconds={SPEAK_MINUTES * 60}
              startLabel={`Start ${SPEAK_MINUTES} minutes for ${speaker.display_name}`}
              speaker={`${speaker.user_id === user.id ? "You speak" : `${speaker.display_name} speaks`} · Round ${round}`}
              onFinishedAction={
                idx < members.length - 1 ? (
                  <Button size="lg" onClick={() => go({ speakerIndex: idx + 1 })}>
                    Ready: {members[idx + 1].display_name} is next
                  </Button>
                ) : (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button size="lg" variant="secondary" onClick={() => go({ speakerIndex: 0, round: round + 1 })}>
                      Another round
                    </Button>
                    <Button size="lg" onClick={() => go({ step: "done" })}>
                      Finish
                    </Button>
                  </div>
                )
              }
            >
              <div className="mx-auto mt-4 max-w-md space-y-2">
                {HONEST_SHARING_STARTERS.map((s) => (
                  <div key={s} className="rounded-xl bg-brand-soft px-4 py-2 text-lg font-bold text-brand-dark">
                    {s}
                  </div>
                ))}
              </div>
              {speaker.user_id !== user.id && (
                <p className="mt-4 text-sm text-slate-500">You listen: attentive, present, without comment or reaction.</p>
              )}
            </SpeakTimer>
          </div>
          <Card>
            <div className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-400">Order</div>
            <SpeakerRow members={members} current={speaker.user_id} done={members.slice(0, idx).map((m) => m.user_id)} />
            <div className="mt-5 border-t border-line pt-4">
              <Button variant="ghost" size="sm" onClick={() => confirm("Skip to the next speaker?") && go({ speakerIndex: Math.min(idx + 1, members.length - 1), timer: null })}>
                Skip speaker
              </Button>
            </div>
          </Card>
        </div>
      )}

      {step === "done" && (
        <Card className="text-center">
          <h2 className="text-xl font-bold">Thank you for sharing</h2>
          <p className="mt-1 text-slate-500">Take a moment of silence together before you go back to work.</p>
          <div className="mt-6 flex justify-center gap-2">
            {session.status !== "done" && <Button onClick={async () => { await setSessionStatus(session.id, "done"); reload(); }}>End session</Button>}
          </div>
        </Card>
      )}
    </div>
  );
}
