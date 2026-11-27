"use client";

import { useEffect, useRef, useState } from "react";
import { EntryCard } from "@/components/journal/EntryCard";
import { ItemEditor } from "@/components/playbooks/ItemCard";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Badge, Button, Card, cx, Empty, ErrorNote, InfoNote, Input, Spinner, Textarea, useAction } from "@/components/ui";
import { CHAPTERS, ITEM_STATUS } from "@/lib/constants";
import { loadItems, revealEntry, setSessionStatus } from "@/lib/data";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { JournalEntry } from "@/lib/types";
import { NavButtons, SessionProps, setShared, SpeakerRow, Stepper } from "./kit";

const STEPS = [
  { key: "praise", label: "Praise" },
  { key: "experiments", label: "Experiments" },
  { key: "tensions", label: "Tensions" },
  { key: "news", label: "News" },
  { key: "done", label: "Close" },
];

export function WeeklyHygiene({ session, reload }: SessionProps) {
  const { team, user, members, nameOf } = useTeam();
  const st = session.state;
  const step: string = st.step && st.step !== "intro" ? st.step : "praise";
  const act = useAction();
  const [editingItem, setEditingItem] = useState(false);
  const [resolveText, setResolveText] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<string>(st.newsNotes ?? "");

  const currentExpId: string | null = (st.expIds ?? [])[st.expIndex ?? 0] ?? null;
  const { data, reload: reloadData } = useLive(
    async () => {
      const sb = supabase();
      const teamCats = ["praise", "experiment", "tension", "news"];
      const counts = async (category: string, item?: string | null) => {
        const { data, error } = await sb.rpc("ft_unrevealed_counts", { p_team: team.id, p_category: category, ...(item ? { p_item: item } : {}) });
        if (error) throw error;
        return Object.fromEntries((data as { user_id: string; open_count: number }[]).map((r) => [r.user_id, r.open_count])) as Record<string, number>;
      };
      const [mine, revealedHere, openTensions, items, praiseOpen, tensionOpen, newsOpen, expOpen] = await Promise.all([
        sb.from("ft_journal_entries").select("*").eq("team_id", team.id).eq("user_id", user.id).is("revealed_at", null).in("category", teamCats).order("entry_date"),
        sb.from("ft_journal_entries").select("*").eq("revealed_session_id", session.id).order("revealed_at"),
        sb.from("ft_journal_entries").select("*").eq("team_id", team.id).eq("category", "tension").not("revealed_at", "is", null).order("revealed_at"),
        loadItems(team.id),
        counts("praise"),
        counts("tension"),
        counts("news"),
        currentExpId ? counts("experiment", currentExpId) : Promise.resolve({} as Record<string, number>),
      ]);
      return {
        mine: check(mine) as JournalEntry[],
        revealedHere: check(revealedHere) as JournalEntry[],
        tensions: (check(openTensions) as JournalEntry[]).filter((t) => !t.resolved || t.revealed_session_id === session.id),
        items,
        praiseOpen,
        tensionOpen,
        newsOpen,
        expOpen,
      };
    },
    [team.id, user.id, session.id, currentExpId],
    { tables: ["ft_journal_entries", "ft_playbook_items"], intervalMs: 3000 },
  );

  // News: reveal my own news once everyone is ready (each client reveals its own entries)
  const newsReady: string[] = members.filter((m) => st[`newsReady_${m.user_id}`]).map((m) => m.user_id);
  const allReady = st.newsRevealAll || members.every((m) => newsReady.includes(m.user_id));
  const revealingNews = useRef(false);
  useEffect(() => {
    if (step !== "news" || !allReady || !data || revealingNews.current) return;
    const myNews = data.mine.filter((e) => e.category === "news");
    if (!myNews.length) return;
    revealingNews.current = true;
    Promise.all(myNews.map((e) => revealEntry(e.id, session.id))).finally(() => {
      revealingNews.current = false;
      reloadData();
    });
  }, [step, allReady, data, session.id, reloadData]);

  useEffect(() => setNotes(st.newsNotes ?? ""), [st.newsNotes]);

  // Praise: the database counts each founder's unrevealed praise (count only, never content)
  const praiseOpen: Record<string, number | undefined> = data?.praiseOpen ?? {};
  const allPraiseRevealed = members.every((m) => praiseOpen[m.user_id] === 0);
  const allZero = (c: Record<string, number> | undefined) => members.every((m) => c?.[m.user_id] === 0);
  const statusChips = (c: Record<string, number> | undefined, what: string) => (
    <div className="mt-4 flex flex-wrap gap-2">
      {members.map((m) => {
        const open = c?.[m.user_id];
        return (
          <span
            key={m.user_id}
            className={cx("flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold", open === 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500")}
          >
            <Avatar name={m.display_name} userId={m.user_id} size={6} />
            {m.display_name} {open === 0 ? "✓ all revealed" : open === undefined ? "· …" : `· ${open} ${what} to reveal`}
          </span>
        );
      })}
    </div>
  );

  if (!data) return <Spinner />;

  const go = (patch: Record<string, unknown>) => act.run(() => setShared(session, patch, reload));
  const reveal = (id: string) =>
    act.run(async () => {
      await revealEntry(id, session.id);
      reloadData();
    });
  const myOf = (cat: string) => data.mine.filter((e) => e.category === cat);
  const hereOf = (cat: string) => data.revealedHere.filter((e) => e.category === cat);

  const experimentIds: string[] = st.expIds ?? data.items.filter((i) => i.active && i.status === "experiment").map((i) => i.id);

  let content: React.ReactNode = null;

  if (step === "praise") {
    const praises = hereOf("praise");
    content = (
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <h2 className="text-xl font-bold">Praise</h2>
          <p className="mb-4 text-slate-500">Reveal your praise, then speak it out loud, looking at the person.</p>
          {praises.length === 0 ? (
            <Empty>No praise revealed yet.</Empty>
          ) : (
            <div className="space-y-3">
              {praises.map((p) => (
                <div key={p.id} className="flex items-start gap-3">
                  <Avatar name={nameOf(p.user_id)} userId={p.user_id} />
                  <div className="flex-1">
                    <div className="mb-1 text-sm font-semibold">
                      {nameOf(p.user_id)} → {p.about_user_id ? nameOf(p.about_user_id) : "the whole team"}
                    </div>
                    <EntryCard entry={p} />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
            {members.map((m) => {
              const open = praiseOpen[m.user_id];
              return (
                <span
                  key={m.user_id}
                  className={cx(
                    "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold",
                    open === 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500",
                  )}
                >
                  <Avatar name={m.display_name} userId={m.user_id} size={6} />
                  {m.display_name}{" "}
                  {open === 0 ? "✓ all revealed" : open === undefined ? "· …" : `· ${open} to reveal`}
                </span>
              );
            })}
          </div>
          <NavButtons
            nextDisabled={!allPraiseRevealed}
            onNext={() => go({ step: "experiments", expIndex: 0, expIds: data.items.filter((i) => i.active && i.status === "experiment").map((i) => i.id) })}
          />
          {!allPraiseRevealed && <p className="mt-2 text-right text-xs text-slate-400">Continue once every founder has revealed all their praise.</p>}
        </Card>
        <MyEntries title="Your praise (private)" entries={myOf("praise")} onReveal={reveal} revealAll={() => act.run(async () => { await Promise.all(myOf("praise").map((e) => revealEntry(e.id, session.id))); reloadData(); })} />
      </div>
    );
  }

  if (step === "experiments") {
    const idx: number = Math.min(st.expIndex ?? 0, Math.max(0, experimentIds.length - 1));
    const item = data.items.find((i) => i.id === experimentIds[idx]);
    const entries = item ? data.revealedHere.filter((e) => e.playbook_item_id === item.id) : [];
    const myEntries = item ? data.mine.filter((e) => e.playbook_item_id === item.id) : [];
    const setStatus = (status: "habit" | "deactivated" | "experiment") =>
      act.run(async () => {
        const patch = status === "deactivated" ? { active: false } : { status, active: true };
        check(await supabase().from("ft_playbook_items").update(patch).eq("id", item!.id));
        reloadData();
      });
    content =
      experimentIds.length === 0 ? (
        <Card>
          <h2 className="text-xl font-bold">Experiments</h2>
          <Empty>There are no agreements in experiment status right now.</Empty>
          <NavButtons onBack={() => go({ step: "praise" })} onNext={() => go({ step: "tensions", tensionTurn: 0, tensionRound: 1, tensionPassed: [] })} />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Card>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge>
                Experiment {idx + 1} of {experimentIds.length}
              </Badge>
              {item && <Badge>{CHAPTERS[item.chapter].name}</Badge>}
              {item && (item.active ? <Badge className={ITEM_STATUS[item.status].className}>{ITEM_STATUS[item.status].label}</Badge> : <Badge className="bg-slate-200 text-slate-500">Inactive</Badge>)}
            </div>
            {item && !editingItem && (
              <>
                <h2 className="text-xl font-bold">{item.title}</h2>
                {item.body && <p className="mt-1 whitespace-pre-wrap text-slate-600">{item.body}</p>}
              </>
            )}
            {item && editingItem && (
              <ItemEditor item={item} chapter={item.chapter} onDone={() => { setEditingItem(false); reloadData(); }} onCancel={() => setEditingItem(false)} />
            )}
            <h3 className="mb-2 mt-5 text-sm font-bold uppercase tracking-wider text-slate-400">Experiences shared ({entries.length})</h3>
            {entries.length === 0 ? (
              <Empty>No experiences revealed for this experiment yet.</Empty>
            ) : (
              <div className="space-y-2">
                {entries.map((e) => (
                  <EntryCard key={e.id} entry={e} showAuthor />
                ))}
              </div>
            )}
            {item && (
              <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                <div className="mb-2 text-sm font-bold">What do we decide?</div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setEditingItem(true)}>
                    ✎ Change the agreement
                  </Button>
                  <Button size="sm" variant={item.active && item.status === "habit" ? "success" : "secondary"} onClick={() => setStatus("habit")}>
                    ✓ It&apos;s a habit now
                  </Button>
                  <Button size="sm" variant={!item.active ? "primary" : "secondary"} onClick={() => setStatus("deactivated")}>
                    Deactivate
                  </Button>
                  {(item.status !== "experiment" || !item.active) && (
                    <Button size="sm" variant="ghost" onClick={() => setStatus("experiment")}>
                      Undo: keep as experiment
                    </Button>
                  )}
                </div>
              </div>
            )}
            {statusChips(data.expOpen, "experiences")}
            <NavButtons
              nextDisabled={!allZero(data.expOpen)}
              onBack={() => (idx > 0 ? go({ expIndex: idx - 1 }) : go({ step: "praise" }))}
              onNext={() =>
                idx < experimentIds.length - 1
                  ? go({ expIndex: idx + 1 })
                  : go({ step: "tensions", tensionTurn: 0, tensionRound: 1, tensionPassed: [] })
              }
              nextLabel={idx < experimentIds.length - 1 ? "Next experiment →" : "On to tensions →"}
            />
            {!allZero(data.expOpen) && <p className="mt-2 text-right text-xs text-slate-400">Continue once every founder has revealed their experiences with this experiment.</p>}
          </Card>
          <div className="space-y-4">
            <MyEntries title="Your experiences with this experiment" entries={myEntries} onReveal={reveal} />
            <Card className="!p-3">
              <div className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-slate-400">All experiments</div>
              {experimentIds.map((id, i) => {
                const it = data.items.find((x) => x.id === id);
                if (!it) return null;
                return (
                  <button
                    key={id}
                    onClick={() => go({ expIndex: i })}
                    className={cx("flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm", i === idx ? "bg-brand-soft font-semibold" : "hover:bg-slate-50")}
                  >
                    <span className="truncate">{it.title}</span>
                    {it.active ? <Badge className={ITEM_STATUS[it.status].className}>{ITEM_STATUS[it.status].label}</Badge> : <Badge className="bg-slate-200 text-slate-500">Inactive</Badge>}
                  </button>
                );
              })}
            </Card>
          </div>
        </div>
      );
  }

  if (step === "tensions") {
    const passed: string[] = st.tensionPassed ?? [];
    const active = members.filter((m) => !passed.includes(m.user_id));
    const turn: number = st.tensionTurn ?? 0;
    const round: number = st.tensionRound ?? 1;
    const current = active.length ? active[turn % active.length] : null;
    const isMe = current?.user_id === user.id;
    const myTensions = myOf("tension");
    const open = data.tensions.filter((t) => !t.resolved);
    const tensionsDone = allZero(data.tensionOpen) && open.length === 0;
    const resolvedHere = data.tensions.filter((t) => t.resolved && t.revealed_session_id === session.id);
    const nextTurn = (extraPassed?: string) => {
      const newPassed = extraPassed ? [...passed, extraPassed] : passed;
      const remaining = members.filter((m) => !newPassed.includes(m.user_id));
      let t = extraPassed ? turn : turn + 1;
      let r = round;
      if (remaining.length && t >= remaining.length) {
        t = 0;
        r += 1;
      }
      go({ tensionTurn: t, tensionRound: r, tensionPassed: newPassed });
    };
    content = (
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">Tensions · Round {round}</h2>
              {current && (
                <span className="text-sm font-semibold text-brand-dark">
                  {isMe ? "Your turn: reveal one tension" : `${current.display_name}'s turn`}
                </span>
              )}
            </div>
            <p className="mb-3 text-slate-500">
              One tension at a time. The founder whose turn it is reveals one tension, reads it out: what I noticed, what it does to
              me, what I wish. Discuss it, then resolve it or keep it open.
            </p>
            <SpeakerRow members={members} current={current?.user_id} done={passed} />
            {statusChips(data.tensionOpen, "tensions")}
            {!current && <InfoNote className="mt-4">All founders have revealed all their tensions. Resolve what&apos;s still open or keep it for next time.</InfoNote>}
          </Card>

          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">On the table ({open.length} open)</h3>
          {open.length === 0 && <Empty>No open tensions.</Empty>}
          {open.map((t) => (
            <EntryCard key={t.id} entry={t} showAuthor>
              {t.revealed_session_id !== session.id && <div className="mt-2 text-xs font-semibold text-rose-600">Carried over from an earlier session</div>}
              <div className="mt-3 flex flex-wrap gap-2 border-t border-rose-200 pt-3">
                <Input
                  className="min-w-48 flex-1 !py-1.5 text-sm"
                  placeholder="Resolution (optional): what do we do?"
                  value={resolveText[t.id] ?? ""}
                  onChange={(e) => setResolveText((r) => ({ ...r, [t.id]: e.target.value }))}
                />
                <Button
                  size="sm"
                  variant="success"
                  onClick={() =>
                    act.run(async () => {
                      check(await supabase().rpc("ft_resolve_tension", { p_entry: t.id, p_resolution: resolveText[t.id] ?? "" }));
                      reloadData();
                    })
                  }
                >
                  {resolveText[t.id]?.trim() ? "Save resolution" : "Mark resolved"}
                </Button>
              </div>
            </EntryCard>
          ))}
          {resolvedHere.length > 0 && (
            <details className="rounded-2xl border border-line bg-white p-4">
              <summary className="cursor-pointer text-sm font-bold text-slate-500">Resolved in this session ({resolvedHere.length})</summary>
              <div className="mt-3 space-y-2">
                {resolvedHere.map((t) => (
                  <EntryCard key={t.id} entry={t} showAuthor />
                ))}
              </div>
            </details>
          )}
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="ghost" onClick={() => go({ step: "experiments" })}>
              ← Back
            </Button>
            <div className="flex gap-2">
              {current && (
                <Button variant="secondary" onClick={() => nextTurn()}>
                  Next founder →
                </Button>
              )}
              {!tensionsDone && (
                <span className="self-center text-xs text-slate-400">Continue once all tensions are revealed and resolved.</span>
              )}
              <Button disabled={!tensionsDone} onClick={() => go({ step: "news", newsRevealAll: false, ...Object.fromEntries(members.map((m) => [`newsReady_${m.user_id}`, false])) })}>On to news →</Button>
            </div>
          </div>
        </div>
        <div className="space-y-4">
          <MyEntries
            title="Your tensions (private)"
            entries={myTensions}
            onReveal={isMe ? (id) => act.run(async () => { await revealEntry(id, session.id); reloadData(); }) : undefined}
            disabledHint={isMe ? undefined : "Wait for your turn to reveal."}
          />
          {isMe && !passed.includes(user.id) && (
            <Button variant="secondary" className="w-full" onClick={() => nextTurn(user.id)}>
              I have no (more) tensions to reveal
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (step === "news") {
    const news = hereOf("news");
    const iAmReady = newsReady.includes(user.id);
    content = (
      <div className="space-y-4">
        <Card>
          <h2 className="text-xl font-bold">News</h2>
          <p className="mb-4 text-slate-500">News are revealed together. When everyone is ready, all news appear at once.</p>
          {!allReady ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-3">
                {members.map((m) => (
                  <span key={m.user_id} className={cx("flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold", newsReady.includes(m.user_id) ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500")}>
                    <Avatar name={m.display_name} userId={m.user_id} size={6} />
                    {m.display_name} {newsReady.includes(m.user_id) ? "✓ ready" : "…"}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {!iAmReady && (
                  <Button onClick={() => go({ [`newsReady_${user.id}`]: true })}>
                    I&apos;m ready ({myOf("news").length} news to reveal)
                  </Button>
                )}
                <Button variant="ghost" onClick={() => go({ newsRevealAll: true })}>
                  Don&apos;t wait, reveal now
                </Button>
              </div>
            </div>
          ) : news.length === 0 ? (
            <Empty>No news this week.</Empty>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {news.map((n) => (
                <EntryCard key={n.id} entry={n} showAuthor />
              ))}
            </div>
          )}
        </Card>
        {allReady && (
          <Card>
            <h3 className="mb-2 font-bold">What do we do? (shared notes)</h3>
            <Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => go({ newsNotes: notes })} placeholder="Actions, owners, follow-ups…" />
            <p className="mt-1 text-xs text-slate-400">Saved for everyone when you click outside the field.</p>
          </Card>
        )}
        {statusChips(data.newsOpen, "news")}
        <NavButtons nextDisabled={!allZero(data.newsOpen)} onBack={() => go({ step: "tensions" })} onNext={() => go({ step: "done" })} nextLabel="Close the session →" />
        {!allZero(data.newsOpen) && <p className="mt-2 text-right text-xs text-slate-400">Continue once all news are revealed.</p>}
      </div>
    );
  }

  if (step === "done") {
    content = (
      <Card className="text-center">
        <div className="text-5xl">🙌</div>
        <h2 className="mt-3 text-xl font-bold">Weekly hygiene done</h2>
        <p className="mt-1 text-slate-500">
          {hereOf("praise").length} praise · {hereOf("experiment").length} experiences · {data.tensions.filter((t) => t.resolved && t.revealed_session_id === session.id).length} tensions resolved ·{" "}
          {hereOf("news").length} news
        </p>
        {st.newsNotes && (
          <div className="mx-auto mt-4 max-w-lg rounded-xl bg-slate-50 p-4 text-left text-sm">
            <div className="mb-1 font-bold">Notes</div>
            <p className="whitespace-pre-wrap">{st.newsNotes}</p>
          </div>
        )}
        <div className="mt-6 flex justify-center gap-2">
          {session.status !== "done" && (
            <Button onClick={() => act.run(async () => { await setSessionStatus(session.id, "done"); reload(); })}>End session</Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <div>
      <Stepper steps={STEPS} current={step} />
      {content}
      <ErrorNote>{act.error}</ErrorNote>
    </div>
  );
}

function MyEntries({
  title,
  entries,
  onReveal,
  revealAll,
  disabledHint,
}: {
  title: string;
  entries: JournalEntry[];
  onReveal?: (id: string) => void;
  revealAll?: () => void;
  disabledHint?: string;
}) {
  return (
    <Card className="!bg-slate-50">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-bold">{title}</h3>
        {revealAll && entries.length > 1 && (
          <Button size="sm" variant="ghost" onClick={revealAll}>
            Reveal all
          </Button>
        )}
      </div>
      <p className="mb-3 text-xs text-slate-500">Only you see these until you reveal them.</p>
      {entries.length === 0 ? (
        <p className="text-sm text-slate-400">Nothing (more) to reveal.</p>
      ) : (
        <div className="space-y-2">
          {entries.map((e) => (
            <EntryCard key={e.id} entry={e} compact>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-slate-400">{e.entry_date}</span>
                {onReveal ? (
                  <Button size="sm" onClick={() => onReveal(e.id)}>
                    Reveal
                  </Button>
                ) : (
                  disabledHint && <span className="text-xs text-slate-400">{disabledHint}</span>
                )}
              </div>
            </EntryCard>
          ))}
        </div>
      )}
    </Card>
  );
}
