"use client";

import Link from "next/link";
import { useState } from "react";
import { EntryCard } from "@/components/journal/EntryCard";
import { JournalWeek } from "@/components/journal/JournalWeek";
import { PeerReviewRequests } from "@/components/selfdev/PeerReviewRequests";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, cx, Empty, Input, PageHeader, Spinner } from "@/components/ui";
import { REFLECTION_SOURCES } from "@/lib/constants";
import { loadReflectionItems } from "@/lib/data";
import { fmtDate } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { JournalEntry, ReflectionItem, ReflectionLearning } from "@/lib/types";

export default function SelfDevPage() {
  const { team, user } = useTeam();
  const [areaOpen, setAreaOpen] = useState(false);
  const [showReflections, setShowReflections] = useState<string | null>(null);
  const [showRetired, setShowRetired] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const { data, reload } = useLive(
    async () => {
      const sb = supabase();
      const [items, entries, learnings] = await Promise.all([
        loadReflectionItems(team.id, user.id),
        sb.from("ft_journal_entries").select("*").eq("team_id", team.id).eq("user_id", user.id).eq("category", "personal").not("reflection_item_id", "is", null).order("entry_date", { ascending: false }),
        sb.from("ft_reflection_learnings").select("*").eq("team_id", team.id).eq("user_id", user.id).order("created_at", { ascending: false }),
      ]);
      return { items, entries: check(entries) as JournalEntry[], learnings: check(learnings) as ReflectionLearning[] };
    },
    [team.id, user.id],
    { tables: ["ft_reflection_items", "ft_journal_entries", "ft_reflection_learnings"] },
  );

  async function update(id: string, patch: Partial<ReflectionItem>) {
    check(await supabase().from("ft_reflection_items").update(patch).eq("id", id));
    reload();
  }

  if (!data) return <Spinner />;
  const active = data.items.filter((i) => i.active);
  const retired = data.items.filter((i) => !i.active);

  const renderItem = (item: ReflectionItem) => {
    const reflections = data.entries.filter((e) => e.reflection_item_id === item.id);
    const learnings = data.learnings.filter((l) => l.reflection_item_id === item.id && (l.learnings.trim() || l.gains.trim()));
    return (
      <Card key={item.id} className={cx(!item.active && "opacity-70")}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap gap-2">
              <Badge className="bg-violet-100 text-violet-800">{REFLECTION_SOURCES[item.source]}</Badge>
              {!item.active && item.retired_at && <Badge>Retired {fmtDate(item.retired_at)}</Badge>}
            </div>
            {editId === item.id ? (
              <div className="flex gap-2">
                <Input value={editText} onChange={(e) => setEditText(e.target.value)} />
                <Button
                  size="sm"
                  onClick={async () => {
                    await update(item.id, { question: editText.trim() });
                    setEditId(null);
                  }}
                >
                  Save
                </Button>
              </div>
            ) : (
              <h3 className="text-lg font-bold">{item.question}</h3>
            )}
            {item.goal && editId !== item.id && (
              <p className="mt-1 text-sm text-slate-500">
                <b className="text-slate-600">Goal:</b> {item.goal}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditId(item.id);
                setEditText(item.question);
              }}
            >
              Edit
            </Button>
            {item.active ? (
              <Button variant="ghost" size="sm" onClick={() => update(item.id, { active: false, retired_at: new Date().toISOString() })}>
                Retire
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => update(item.id, { active: true, retired_at: null })}>
                Reactivate
              </Button>
            )}
          </div>
        </div>

        <div className="mt-4">
          {learnings.length === 0 ? (
            <p className="text-sm text-slate-400">No learnings and gains yet. They are collected in your recaps.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {(
                [
                  { key: "learnings", label: "Learnings", box: "bg-sky-50", head: "text-sky-700" },
                  { key: "gains", label: "Gains", box: "bg-emerald-50", head: "text-emerald-700" },
                ] as const
              ).map((f) => {
                const list = learnings.filter((l) => l[f.key].trim());
                return (
                  <div key={f.key} className={cx("rounded-xl p-4 text-sm", f.box)}>
                    <div className={cx("mb-2 text-xs font-bold uppercase tracking-wide", f.head)}>{f.label}</div>
                    {list.length === 0 ? (
                      <p className="text-slate-400">–</p>
                    ) : (
                      <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                        {list.map((l) => (
                          <div key={l.id}>
                            <div className="text-xs font-bold text-slate-500">{fmtDate(l.created_at)}</div>
                            <p className="whitespace-pre-wrap text-ink">{l[f.key]}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-3 border-t border-line pt-3">
          <Button variant="ghost" size="sm" onClick={() => setShowReflections(showReflections === item.id ? null : item.id)}>
            {showReflections === item.id ? "Hide reflections" : `Show reflections (${reflections.length})`}
          </Button>
          {showReflections === item.id && (
            <div className="mt-3 space-y-2">
              {reflections.length === 0 ? (
                <Empty>No reflections yet. Add them in the journal below or in your daily journal run.</Empty>
              ) : (
                reflections.map((r) => (
                  <div key={r.id}>
                    <div className="mb-1 text-xs font-semibold text-slate-400">{fmtDate(r.entry_date)}</div>
                    <EntryCard entry={r} />
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Self-development"
        subtitle={
          <>
            <b className="text-ink">How it works:</b> Choose a reflection item and start daily reflections. The more honest you can view
            yourself without self-pressure or bad feelings, your subconscious system will change automatically.
          </>
        }
        actions={
          <>
            <Link href={`/t/${team.id}/selfdev/new`} className="inline-flex items-center rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-slate-50">
              + Add reflection item
            </Link>
            <Link
              href={`/t/${team.id}/selfdev/recap`}
              className={cx(
                "inline-flex items-center rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark",
                active.length === 0 && "pointer-events-none opacity-50",
              )}
            >
              ▶ Start a recap
            </Link>
          </>
        }
      />

      <PeerReviewRequests />

      <section className="rounded-2xl border border-line bg-white/60">
        <button onClick={() => setAreaOpen((o) => !o)} className="flex w-full items-center justify-between px-5 py-4 text-left">
          <span className="text-lg font-bold">
            My reflection items <span className="font-normal text-slate-400">({active.length})</span>
          </span>
          <span className="text-slate-400">{areaOpen ? "▲" : "▼"}</span>
        </button>
        {areaOpen && (
          <div className="space-y-3 px-5 pb-5">
            {active.length === 0 ? (
              <Empty>
                No reflection items yet.{" "}
                <Link className="font-semibold text-brand" href={`/t/${team.id}/selfdev/new`}>
                  Add your first one
                </Link>
                , e.g. &quot;Have I led by example today?&quot;
              </Empty>
            ) : (
              active.map(renderItem)
            )}
            {retired.length > 0 && (
              <div className="pt-2">
                <button className="text-sm font-semibold text-slate-500 hover:text-ink" onClick={() => setShowRetired((s) => !s)}>
                  {showRetired ? "Hide" : "Show"} retired reflection items ({retired.length})
                </button>
                {showRetired && <div className="mt-3 space-y-3">{retired.map(renderItem)}</div>}
              </div>
            )}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">My reflections</h2>
        <JournalWeek personalOnly addLabel="+ Add a reflection" />
      </section>


    </div>
  );
}
