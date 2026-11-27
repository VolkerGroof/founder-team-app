"use client";

import { useEffect, useRef, useState } from "react";
import { AgreementCard, ItemEditor } from "@/components/playbooks/ItemCard";
import { NewPokerForm, PokerBoard } from "@/components/playbooks/PokerBoard";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Badge, Button, Card, cx, Empty, ErrorNote, InfoNote, Modal, Spinner, Textarea, useAction } from "@/components/ui";
import { ANSWER_MINUTES, SETUP_CHAPTERS as CHAPTER_ORDER, CHAPTERS, PLAYBOOK_QUESTIONS, PlaybookQuestion, TOLERANCE_BEHAVIOURS, TOLERANCE_LEVELS } from "@/lib/constants";
import { loadPlaybook, PLAYBOOK_TABLES, setSessionStatus } from "@/lib/data";
import { useLive, useNow } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { Chapter, Member, PlaybookAnswer, Poker } from "@/lib/types";
import { beep, SessionProps, setShared } from "./kit";

type Phase = "intro" | "answer" | "discuss" | "tolerance" | "finished";

const keyFor = (q: PlaybookQuestion, target?: string) => (target ? `${q.key}__${target}` : q.key);

function keysOf(chapter: Chapter, members: Member[]) {
  return PLAYBOOK_QUESTIONS[chapter].flatMap((q) => (q.aboutOthers ? members.map((m) => keyFor(q, m.user_id)) : [q.key]));
}

const qText = (q: PlaybookQuestion, name: string) => q.text.split("{name}").join(name);

export function PlaybookSetup({ session, reload }: SessionProps) {
  const { team, user, members, nameOf } = useTeam();
  const st = session.state;
  const phase: Phase = st.phase ?? "intro";
  const chapter: Chapter = st.chapter ?? "mission";
  const questions = PLAYBOOK_QUESTIONS[chapter];
  const qIndex: number = Math.min(st.qIndex ?? 0, questions.length - 1);
  const answerStart: Record<string, string> = st.answerStart ?? {};
  const doneKey = (ch: string, uid: string) => `done_${ch}_${uid}`;
  const done = members.filter((m) => st[doneKey(chapter, m.user_id)]).map((m) => m.user_id);
  const act = useAction();
  const now = useNow(1000);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);
  const transitioning = useRef(false);
  const beeped = useRef(false);

  const go = (patch: Record<string, unknown>) => act.run(() => setShared(session, patch, reload));

  const { data, reload: reloadData } = useLive(
    async () => {
      const sb = supabase();
      const [answers, pb, pokers] = await Promise.all([
        sb.from("ft_playbook_answers").select("*").eq("team_id", team.id).eq("chapter", chapter),
        loadPlaybook(team.id),
        sb.from("ft_poker").select("*").eq("session_id", session.id).order("created_at"),
      ]);
      return { answers: check(answers) as PlaybookAnswer[], pb, pokers: check(pokers) as Poker[] };
    },
    [team.id, chapter, session.id],
    { tables: ["ft_playbook_answers", "ft_playbook_reveals", "ft_poker", ...PLAYBOOK_TABLES], intervalMs: 3000 },
  );

  // Fill the answer fields with my saved answers once
  useEffect(() => {
    if (!data) return;
    setDrafts((d) => {
      const next = { ...d };
      for (const a of data.answers) if (a.user_id === user.id && next[a.question_key] === undefined) next[a.question_key] = a.answer;
      return next;
    });
  }, [data, user.id]);

  const deadline = answerStart[chapter] ? new Date(answerStart[chapter]).getTime() + ANSWER_MINUTES * 60_000 : 0;
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const everyoneDone = members.every((m) => done.includes(m.user_id));

  // When all are done or time is over: reveal all answers of the chapter and move on to the discussion
  useEffect(() => {
    if (phase !== "answer" || !deadline || transitioning.current) return;
    if (!everyoneDone && remaining > 0) return;
    if (!beeped.current) {
      beeped.current = true;
      beep();
    }
    transitioning.current = true;
    (async () => {
      try {
        await saveAll();
        const rows = keysOf(chapter, members).map((k) => ({ team_id: team.id, chapter, question_key: k }));
        await supabase().from("ft_playbook_reveals").upsert(rows);
        await setShared(session, { phase: "discuss", qIndex: 0 }, reload);
      } finally {
        transitioning.current = false;
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, everyoneDone, remaining, deadline]);

  async function saveAnswer(key: string, value: string) {
    check(
      await supabase()
        .from("ft_playbook_answers")
        .upsert(
          { team_id: team.id, user_id: user.id, chapter, question_key: key, answer: value, updated_at: new Date().toISOString() },
          { onConflict: "team_id,user_id,chapter,question_key" },
        ),
    );
  }

  async function saveAll() {
    await Promise.all(Object.entries(drafts).map(([k, v]) => saveAnswer(k, v ?? "")));
  }

  async function startChapter(ch: Chapter) {
    await act.run(async () => {
      // Hide earlier answers of this chapter again (rerun)
      check(await supabase().from("ft_playbook_reveals").delete().eq("team_id", team.id).eq("chapter", ch));
      beeped.current = false;
      await setShared(
        session,
        {
          chapter: ch,
          phase: "answer",
          qIndex: 0,
          answerStart: { ...answerStart, [ch]: new Date().toISOString() },
          ...Object.fromEntries(members.map((m) => [doneKey(ch, m.user_id), false])),
        },
        reload,
      );
    });
  }

  async function startTolerance(step: "intro" | "play" = "intro") {
    await act.run(async () => {
      const sb = supabase();
      const existing = check(
        await sb.from("ft_poker").select("id, topic").eq("session_id", session.id).eq("kind", "tolerance"),
      ) as { id: string; topic: string }[];
      // Make sure the whole standard series is there, even if a situation was added before
      const missing = TOLERANCE_BEHAVIOURS.filter((t) => !existing.some((e) => e.topic === t));
      let first = existing.find((e) => e.topic === TOLERANCE_BEHAVIOURS[0])?.id;
      if (missing.length) {
        const rows = missing.map((topic) => ({
          team_id: team.id,
          kind: "tolerance",
          chapter: "mission",
          topic,
          session_id: session.id,
          created_by: user.id,
        }));
        const created = check(await sb.from("ft_poker").insert(rows).select("id, topic")) as { id: string; topic: string }[];
        first ??= created.find((c) => c.topic === TOLERANCE_BEHAVIOURS[0])?.id;
      }
      await setShared(session, { chapter: "mission", phase: "tolerance", tolStep: step, pokerId: first ?? null }, reload);
    });
  }

  if (!data) return <Spinner />;

  /* ---------------------------------------------------------------- header */
  const header = (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      {CHAPTER_ORDER.map((ch, i) => {
        const current = phase !== "intro" && phase !== "finished" && ch === chapter;
        const passed = phase === "finished" || (phase !== "intro" && CHAPTER_ORDER.indexOf(chapter) > i);
        return (
          <div
            key={ch}
            className={cx(
              "flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold",
              current ? "bg-brand text-white" : passed ? "bg-brand-soft text-brand-dark" : "bg-slate-100 text-slate-400",
            )}
          >
            <span>{passed && !current ? "✓" : i + 1}</span>
            {CHAPTERS[ch].name}
            {current && (
              <span className="rounded-full bg-white/25 px-2 text-xs">
                {phase === "answer" ? "Answer alone" : phase === "discuss" ? "Agree together" : "Tolerance poker"}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );

  /* ---------------------------------------------------------------- intro */
  if (phase === "intro") {
    return (
      <div>
        {header}
        <Card>
          <h2 className="text-xl font-bold">Playbook setup</h2>
          <div className="mt-2 max-w-3xl space-y-2 text-slate-600">
            <p>Three rounds of discussion that help you to set the ground for your team&apos;s teaming:</p>
            <p>
              <b>Mission Game</b> (define what you are here for and your limits of tolerance), <b>Collab Game</b> (how we decide
              together) and <b>Truth Game</b> (how we give feedback and know we are on track).
            </p>
            <p>
              Agreements go into the playbook and will be clarified and improved through experiments until you call them a habit.
              Agreements can at any time be called in question and redefined together.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button size="lg" onClick={() => startChapter("mission")} disabled={act.busy}>
              ▶ Start with the Mission Game
            </Button>
          </div>
          <div className="mt-6 border-t border-line pt-4">
            <div className="mb-2 text-sm font-semibold text-slate-500">Or rerun a single part to amend your playbook:</div>
            <div className="flex flex-wrap gap-2">
              {CHAPTER_ORDER.map((ch) => (
                <Button key={ch} variant="secondary" size="sm" onClick={() => startChapter(ch)} disabled={act.busy}>
                  {CHAPTERS[ch].name}
                </Button>
              ))}
              <Button variant="secondary" size="sm" onClick={() => startTolerance()} disabled={act.busy}>
                Tolerance poker
              </Button>
            </div>
          </div>
          <ErrorNote>{act.error}</ErrorNote>
        </Card>
      </div>
    );
  }

  /* ---------------------------------------------------------------- answer alone */
  if (phase === "answer") {
    const iAmDone = done.includes(user.id);
    const mm = Math.floor(remaining / 60);
    const ss = String(remaining % 60).padStart(2, "0");
    const others = members.filter((m) => m.user_id !== user.id);
    return (
      <div>
        {header}
        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <InfoNote>
              Answer alone and then discuss together.
            </InfoNote>
            {questions.map((q, i) => (
              <Card key={q.key}>
                <div className="mb-1 text-xs font-bold text-slate-400">Question {i + 1}</div>
                {q.aboutOthers ? (
                  <>
                    <h3 className="mb-3 text-lg font-bold">{qText(q, "your co-founder")}</h3>
                    <div className="space-y-3">
                      {others.length === 0 && <p className="text-sm text-slate-400">No co-founders in the team yet.</p>}
                      {others.map((m) => {
                        const k = keyFor(q, m.user_id);
                        return (
                          <div key={k}>
                            <div className="mb-1 flex items-center gap-2 text-sm font-semibold">
                              <Avatar name={m.display_name} userId={m.user_id} size={6} />
                              {qText(q, m.display_name)}
                            </div>
                            <Textarea
                              value={drafts[k] ?? ""}
                              onChange={(e) => setDrafts((d) => ({ ...d, [k]: e.target.value }))}
                              onBlur={(e) => saveAnswer(k, e.target.value)}
                              rows={3}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <h3 className="mb-3 text-lg font-bold">{q.text}</h3>
                    <Textarea
                      value={drafts[q.key] ?? ""}
                      onChange={(e) => setDrafts((d) => ({ ...d, [q.key]: e.target.value }))}
                      onBlur={(e) => saveAnswer(q.key, e.target.value)}
                      rows={4}
                    />
                  </>
                )}
              </Card>
            ))}
          </div>
          <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <Card className="text-center">
              <div className="text-xs font-bold uppercase tracking-widest text-slate-400">Time left</div>
              <div className={cx("text-5xl font-extrabold tabular-nums", remaining < 60 && "text-rose-600")}>
                {mm}:{ss}
              </div>
              <div className="mt-4 space-y-2 text-left">
                {members.map((m) => (
                  <div key={m.user_id} className="flex items-center gap-2 text-sm font-semibold">
                    <Avatar name={m.display_name} userId={m.user_id} size={6} />
                    <span className="flex-1">{m.display_name}</span>
                    {done.includes(m.user_id) ? <span className="text-emerald-600">Done ✓</span> : <span className="text-slate-400">writing…</span>}
                  </div>
                ))}
              </div>
              {!iAmDone ? (
                <Button
                  className="mt-4 w-full"
                  variant="success"
                  disabled={act.busy}
                  onClick={() =>
                    act.run(async () => {
                      await saveAll();
                      await setShared(session, { [doneKey(chapter, user.id)]: true }, reload);
                    })
                  }
                >
                  ✓ I&apos;m done
                </Button>
              ) : (
                <p className="mt-4 text-sm text-slate-500">Waiting for the others. You can still edit your answers.</p>
              )}
            </Card>
            <ErrorNote>{act.error}</ErrorNote>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------------- discuss */
  if (phase === "discuss") {
    const q = questions[qIndex];
    const items = data.pb.items.filter((i) => i.chapter === chapter && i.source_question_key === q.key);
    const answersFor = (key: string) => data.answers.filter((a) => a.question_key === key && a.answer.trim());
    const isLast = qIndex === questions.length - 1;
    const nextStep = () => {
      if (!isLast) return go({ qIndex: qIndex + 1 });
      if (chapter === "mission") return startTolerance();
      if (chapter === "collab") return startChapter("truth");
      return go({ phase: "finished" });
    };
    return (
      <div>
        {header}
        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <Card>
              <Badge>
                {CHAPTERS[chapter].name} · Question {qIndex + 1} of {questions.length}
              </Badge>
              <h2 className="mt-2 text-2xl font-extrabold">{q.aboutOthers ? qText(q, "each co-founder") : q.text}</h2>

              {q.aboutOthers ? (
                <div className="mt-5 space-y-5">
                  {members.map((target) => {
                    const list = answersFor(keyFor(q, target.user_id));
                    return (
                      <div key={target.user_id}>
                        <div className="mb-2 flex items-center gap-2 font-bold">
                          <Avatar name={target.display_name} userId={target.user_id} size={8} />
                          About {target.display_name}
                        </div>
                        {list.length === 0 ? (
                          <p className="text-sm text-slate-400">No written answers.</p>
                        ) : (
                          <div className="space-y-2 pl-10">
                            {list.map((a) => (
                              <div key={a.id} className="rounded-2xl bg-slate-50 p-3">
                                <div className="text-sm font-bold">{nameOf(a.user_id)}</div>
                                <p className="whitespace-pre-wrap text-slate-700">{a.answer}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {answersFor(q.key).length === 0 && <Empty>No written answers. Talk it through.</Empty>}
                  {answersFor(q.key).map((a) => (
                    <div key={a.id} className="flex gap-3">
                      <Avatar name={nameOf(a.user_id)} userId={a.user_id} />
                      <div className="flex-1 rounded-2xl bg-slate-50 p-3">
                        <div className="text-sm font-bold">{nameOf(a.user_id)}</div>
                        <p className="whitespace-pre-wrap text-slate-700">{a.answer}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold">Agreements from this question</h3>
              <Button onClick={() => setAdding(true)}>+ Write an agreement</Button>
            </div>
            {items.length === 0 ? (
              <InfoNote>Digest an agreement out of the answers. Anyone can write it, then all of you click &quot;I agree&quot;.</InfoNote>
            ) : (
              <div className="space-y-3">
                {items.map((i) => (
                  <AgreementCard key={i.id} item={i} pb={data.pb} onChanged={reloadData} />
                ))}
              </div>
            )}

            <div className="flex justify-between gap-2 pt-2">
              <Button variant="ghost" onClick={() => qIndex > 0 && go({ qIndex: qIndex - 1 })} disabled={qIndex === 0}>
                ← Previous question
              </Button>
              <Button onClick={nextStep} disabled={act.busy}>
                {!isLast
                  ? "Next question →"
                  : chapter === "mission"
                    ? "Continue: tolerance poker →"
                    : chapter === "collab"
                      ? "Continue: Truth Game →"
                      : "Finish the setup →"}
              </Button>
            </div>
            <ErrorNote>{act.error}</ErrorNote>
          </div>

          <Card className="!p-3 lg:sticky lg:top-6 lg:self-start">
            <div className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-slate-400">{CHAPTERS[chapter].name}</div>
            {questions.map((qq, i) => (
              <button
                key={qq.key}
                onClick={() => go({ qIndex: i })}
                className={cx("block w-full rounded-lg px-2 py-2 text-left text-sm", i === qIndex ? "bg-brand-soft font-semibold" : "hover:bg-slate-50")}
              >
                <span className="mr-1 text-slate-400">{i + 1}.</span> {qText(qq, "…")}
                {data.pb.items.some((it) => it.source_question_key === qq.key) && <span className="ml-1 text-emerald-600">✓</span>}
              </button>
            ))}
          </Card>
        </div>

        <Modal open={adding} onClose={() => setAdding(false)} title="New agreement">
          {adding && (
            <ItemEditor
              chapter={chapter}
              sourceQuestionKey={q.key}
              onDone={() => {
                setAdding(false);
                reloadData();
              }}
              onCancel={() => setAdding(false)}
            />
          )}
        </Modal>
      </div>
    );
  }

  /* ---------------------------------------------------------------- tolerance poker */
  if (phase === "tolerance") {
    // Standard series first, in its fixed order; situations the team added follow in the order they were added
    const rank = (p: Poker) => {
      const i = TOLERANCE_BEHAVIOURS.indexOf(p.topic);
      return i === -1 ? TOLERANCE_BEHAVIOURS.length : i;
    };
    const pokers = data.pokers
      .filter((p) => p.kind === "tolerance")
      .sort((a, b) => rank(a) - rank(b) || a.created_at.localeCompare(b.created_at));
    const idx = Math.max(0, pokers.findIndex((p) => p.id === st.pokerId));
    const current = pokers[idx];
    const tolStep: "intro" | "play" | "extra" = st.tolStep ?? "play";

    // First page: what tolerance poker is, and the cards
    if (tolStep === "intro") {
      return (
        <div>
          {header}
          <Card>
            <h2 className="text-xl font-bold">Tolerance poker</h2>
            <div className="mt-2 max-w-3xl space-y-2 text-slate-600">
              <p>Tolerance Poker helps you as a team to know how the others think about certain situations and find an agreement.</p>
              <p>
                You will get a series of situations and vote with one of the cards. They get revealed when everyone is done. Then you
                can discuss and find an agreement. At the end of the series you can add further situations you want to clarify.
              </p>
              <p>This will help you to bring up discussions earlier to clarify and keep the spirit clean.</p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {TOLERANCE_LEVELS.map((l) => (
                <div key={l.value} className="flex min-h-32 flex-col items-center justify-center rounded-2xl border-2 border-line bg-white p-3 text-center">
                  <span className="text-3xl font-extrabold">{l.card}</span>
                  <span className="mt-1 text-sm font-bold">{l.name}</span>
                  <span className="mt-1 text-[11px] leading-tight text-slate-500">{l.text}</span>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <Button size="lg" onClick={() => startTolerance("play")} disabled={act.busy}>
                ▶ Start round 1
              </Button>
            </div>
            <ErrorNote>{act.error}</ErrorNote>
          </Card>
        </div>
      );
    }

    // End of the series: add more situations (loops back into voting) or move on
    if (tolStep === "extra" || !current) {
      return (
        <div>
          {header}
          <Card>
            <h2 className="text-xl font-bold">Something else to clarify?</h2>
            <p className="mt-1 mb-4 text-slate-500">Add a situation you want to vote on, or continue with the Collab Game.</p>
            <NewPokerForm kind="tolerance" sessionId={session.id} chapter="mission" onCreated={(id) => go({ tolStep: "play", pokerId: id })} />
          </Card>
          <div className="mt-4 flex justify-between gap-2">
            <Button variant="ghost" onClick={() => pokers.length && go({ tolStep: "play", pokerId: pokers[pokers.length - 1].id })} disabled={!pokers.length}>
              ← Previous round
            </Button>
            <Button size="lg" onClick={() => startChapter("collab")} disabled={act.busy}>
              Nothing more to clarify: Collab Game →
            </Button>
          </div>
          <ErrorNote>{act.error}</ErrorNote>
        </div>
      );
    }

    const isLastPoker = idx === pokers.length - 1;
    return (
      <div>
        {header}
        <div className="mb-3 text-sm font-semibold text-slate-500">
          Round {idx + 1} of {pokers.length}
        </div>
        <PokerBoard key={current.id} pokerId={current.id} chapter="mission" />
        <div className="mt-4 flex justify-between gap-2">
          <Button
            variant="ghost"
            onClick={() => (idx > 0 ? go({ pokerId: pokers[idx - 1].id }) : go({ tolStep: "intro" }))}
            disabled={act.busy}
          >
            ← {idx > 0 ? "Previous round" : "Explanation"}
          </Button>
          <Button onClick={() => (isLastPoker ? go({ tolStep: "extra" }) : go({ pokerId: pokers[idx + 1].id }))}
            disabled={act.busy || !(current.revealed || current.playbook_item_id)}
            title={current.revealed || current.playbook_item_id ? undefined : "Available when the cards are revealed"}
          >
            Next round →
          </Button>
        </div>
        <ErrorNote>{act.error}</ErrorNote>
      </div>
    );
  }

  /* ---------------------------------------------------------------- finished */
  const count = data.pb.items.filter((i) => i.active).length;
  return (
    <div>
      {header}
      <Card className="text-center">
        <div className="text-5xl">🙌</div>
        <h2 className="mt-3 text-xl font-bold">Your playbook is set up</h2>
        <p className="mt-1 text-slate-500">
          {count} active agreements. Experiments now show up in everyone&apos;s daily journal run. You can rerun any part and amend the
          playbook at any time.
        </p>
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
    </div>
  );
}
