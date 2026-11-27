"use client";

import Link from "next/link";
import { useState } from "react";
import { EntryCard } from "@/components/journal/EntryCard";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, cx, Empty, ErrorNote, Field, Spinner, Textarea, useAction } from "@/components/ui";
import { REFLECTION_SOURCES } from "@/lib/constants";
import { loadReflectionItems } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { JournalEntry, ReflectionLearning } from "@/lib/types";

export default function RecapPage() {
  const { team, user } = useTeam();
  const [index, setIndex] = useState(0);
  const [learnings, setLearnings] = useState("");
  const [gains, setGains] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const act = useAction();

  const { data } = useLive(
    async () => {
      const sb = supabase();
      const [items, entries, prev] = await Promise.all([
        loadReflectionItems(team.id, user.id),
        sb.from("ft_journal_entries").select("*").eq("team_id", team.id).eq("user_id", user.id).eq("category", "personal").not("reflection_item_id", "is", null).order("entry_date", { ascending: false }),
        sb.from("ft_reflection_learnings").select("*").eq("team_id", team.id).eq("user_id", user.id).order("created_at", { ascending: false }),
      ]);
      return {
        items: items.filter((i) => i.active),
        entries: check(entries) as JournalEntry[],
        prev: check(prev) as ReflectionLearning[],
      };
    },
    [team.id, user.id],
  );

  if (!data) return <Spinner />;
  const done = index >= data.items.length;
  const item = data.items[index];

  function go(i: number) {
    setIndex(i);
    setLearnings("");
    setGains("");
    setShowAll(false);
  }

  const back = (
    <Link href={`/t/${team.id}/selfdev`} className="text-sm font-semibold text-slate-500 hover:text-ink">
      Exit
    </Link>
  );

  if (data.items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex justify-between">
          <h1 className="text-2xl font-extrabold">Recap</h1>
          {back}
        </div>
        <Empty>You have no active reflection items yet. Add one in Self-development first.</Empty>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Recap</h1>
          <p className="text-slate-500">Look at your reflections item by item. What did you learn, what did you gain? Only you can see this.</p>
        </div>
        {back}
      </div>

      <div className="mb-6 flex gap-1">
        {data.items.map((it, i) => (
          <button
            key={it.id}
            title={it.question}
            onClick={() => go(i)}
            className={cx("h-2 flex-1 rounded-full", saved[it.id] ? "bg-emerald-500" : i < index ? "bg-brand" : i === index ? "bg-brand/50" : "bg-slate-200")}
          />
        ))}
      </div>

      {done ? (
        <Card className="text-center">
          <div className="text-5xl">✓</div>
          <h2 className="mt-3 text-xl font-bold">Recap done</h2>
          <p className="mt-1 text-slate-500">Your learnings and gains are saved with your reflection items. Be kind to yourself.</p>
          <div className="mt-6 flex justify-center gap-2">
            <Link href={`/t/${team.id}/selfdev`} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white">
              Back to Self-development
            </Link>
          </div>
        </Card>
      ) : (
        (() => {
          const last = data.prev.find((p) => p.reflection_item_id === item.id);
          const all = data.entries.filter((e) => e.reflection_item_id === item.id);
          const since = last ? all.filter((e) => e.created_at > last.created_at) : all;
          const shown = showAll ? all : since;
          return (
            <div className="space-y-4">
              <Card>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge className="bg-violet-100 text-violet-800">{REFLECTION_SOURCES[item.source]}</Badge>
                  <span className="text-xs text-slate-400">
                    Reflection item {index + 1} of {data.items.length}
                  </span>
                </div>
                <h2 className="text-2xl font-extrabold">{item.question}</h2>

                <div className="mb-2 mt-5 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                    {showAll ? `All reflections (${all.length})` : last ? `Reflections since your last recap (${since.length})` : `Your reflections (${all.length})`}
                  </h3>
                  {last && all.length > since.length && (
                    <button className="text-sm font-semibold text-brand" onClick={() => setShowAll((s) => !s)}>
                      {showAll ? "Only since last recap" : "Show all"}
                    </button>
                  )}
                </div>
                {shown.length === 0 ? (
                  <Empty>No reflections {last && !showAll ? "since your last recap" : "yet"}.</Empty>
                ) : (
                  <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                    {shown.map((e) => (
                      <div key={e.id}>
                        <div className="mb-1 text-xs font-semibold text-slate-400">{fmtDate(e.entry_date)}</div>
                        <EntryCard entry={e} />
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Learnings" hint="(what do I understand now?)">
                    <Textarea rows={5} value={learnings} onChange={(e) => setLearnings(e.target.value)} />
                  </Field>
                  <Field label="Gains" hint="(what has changed for the better?)">
                    <Textarea rows={5} value={gains} onChange={(e) => setGains(e.target.value)} />
                  </Field>
                </div>
                {last && (
                  <p className="mt-3 text-xs text-slate-400">
                    Last recap {fmtDate(last.created_at)}: {[last.learnings, last.gains].filter(Boolean).join(" · ").slice(0, 160)}
                  </p>
                )}
                <ErrorNote>{act.error}</ErrorNote>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Button
                    disabled={act.busy || (!learnings.trim() && !gains.trim())}
                    onClick={() =>
                      act.run(async () => {
                        check(
                          await supabase().from("ft_reflection_learnings").insert({
                            team_id: team.id,
                            user_id: user.id,
                            reflection_item_id: item.id,
                            learnings: learnings.trim(),
                            gains: gains.trim(),
                          }),
                        );
                        setSaved((s) => ({ ...s, [item.id]: true }));
                        go(index + 1);
                      })
                    }
                  >
                    Save & next
                  </Button>
                  <Button variant="ghost" onClick={() => go(index + 1)}>
                    Skip
                  </Button>
                  {index > 0 && (
                    <Button variant="ghost" className="ml-auto" onClick={() => go(index - 1)}>
                      ← Back
                    </Button>
                  )}
                </div>
              </Card>
            </div>
          );
        })()
      )}
    </div>
  );
}
