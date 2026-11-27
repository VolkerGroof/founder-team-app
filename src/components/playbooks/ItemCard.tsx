"use client";

import { useEffect, useState } from "react";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Badge, Button, Card, cx, ErrorNote, Field, Input, Modal, Spinner, Textarea, useAction } from "@/components/ui";
import { CHAPTERS, DECISION_TYPES, ITEM_STATUS } from "@/lib/constants";
import { allAccepted, PlaybookData } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { check, supabase } from "@/lib/supabase";
import type { Chapter, ItemSituation, ItemStatus, PlaybookItem, PlaybookVersion } from "@/lib/types";

/* ------------------------------------------------------------------ Editor */

export function ItemEditor({
  item,
  chapter,
  sourceQuestionKey,
  defaultTitle = "",
  defaultBody = "We agree ",
  onDone,
  onCancel,
}: {
  item?: PlaybookItem;
  chapter: Chapter;
  sourceQuestionKey?: string;
  defaultTitle?: string;
  defaultBody?: string;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const { team, user } = useTeam();
  const [title, setTitle] = useState(item?.title ?? defaultTitle);
  const [body, setBody] = useState(item?.body ?? defaultBody);
  const { busy, error, run } = useAction();
  return (
    <div className="space-y-3">
      <Field label="Title">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Meetings start on time" autoFocus />
      </Field>
      <Field label="Agreement" hint={'(“We agree to …” or “We agree that …”)'}>
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} />
      </Field>
      {item && <p className="text-xs text-slate-400">Changing the text asks every founder to accept it again.</p>}
      <ErrorNote>{error}</ErrorNote>
      <div className="flex gap-2">
        <Button
          disabled={busy || !title.trim() || !body.trim()}
          onClick={() =>
            run(async () => {
              const sb = supabase();
              if (item) {
                check(await sb.from("ft_playbook_items").update({ title: title.trim(), body: body.trim() }).eq("id", item.id));
              } else {
                check(
                  await sb.from("ft_playbook_items").insert({
                    team_id: team.id,
                    chapter,
                    title: title.trim(),
                    body: body.trim(),
                    status: "experiment",
                    source_question_key: sourceQuestionKey ?? null,
                    created_by: user.id,
                  }),
                );
              }
              onDone();
            })
          }
        >
          {item ? "Save changes" : "Propose agreement"}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ History */

export function VersionHistory({ itemId }: { itemId: string }) {
  const { nameOf } = useTeam();
  const [versions, setVersions] = useState<PlaybookVersion[] | null>(null);
  useEffect(() => {
    supabase()
      .from("ft_playbook_item_versions")
      .select("*")
      .eq("item_id", itemId)
      .order("changed_at", { ascending: false })
      .then(({ data }) => setVersions((data ?? []) as PlaybookVersion[]));
  }, [itemId]);
  if (versions === null) return <Spinner />;
  return (
    <ol className="relative space-y-4 border-l-2 border-line pl-5">
      {versions.map((v, i) => (
        <li key={v.id} className="relative">
          <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-brand" />
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold">{fmtDateTime(v.changed_at)}</span>
            <span>by {nameOf(v.changed_by)}</span>
            {ITEM_STATUS[v.status] && <Badge className={ITEM_STATUS[v.status].className}>{ITEM_STATUS[v.status].label}</Badge>}
            {!v.active && <Badge className="bg-slate-200 text-slate-500">Inactive</Badge>}
            {i === 0 && <Badge className="bg-brand-soft text-brand-dark">Current</Badge>}
            {i === versions.length - 1 && <Badge>Created</Badge>}
          </div>
          <div className="font-semibold">{v.title}</div>
          {v.body && <p className="whitespace-pre-wrap text-sm text-slate-600">{v.body}</p>}
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ Acceptance */

export function AcceptanceBar({
  acceptedBy,
  onAccept,
  onWithdraw,
  compact,
}: {
  acceptedBy: string[];
  onAccept: () => void;
  onWithdraw: () => void;
  compact?: boolean;
}) {
  const { members, user } = useTeam();
  const ids = members.map((m) => m.user_id);
  const all = allAccepted(acceptedBy, ids);
  const mine = acceptedBy.includes(user.id);
  if (all && compact) return null;
  return (
    <div className={cx("flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs", all ? "bg-emerald-50" : "bg-amber-50")}>
      <span className={cx("font-bold", all ? "text-emerald-700" : "text-amber-800")}>{all ? "Agreed by all" : "Proposal"}</span>
      {members.map((m) => {
        const ok = acceptedBy.includes(m.user_id);
        return (
          <span
            key={m.user_id}
            className={cx("flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 font-semibold", ok ? "bg-emerald-100 text-emerald-800" : "bg-white text-slate-500")}
          >
            <Avatar name={m.display_name} userId={m.user_id} size={6} />
            {m.display_name} {ok ? "✓" : "…"}
          </span>
        );
      })}
      <span className="ml-auto">
        {mine ? (
          !all && (
            <button onClick={onWithdraw} className="font-semibold text-slate-500 hover:text-ink">
              Withdraw my acceptance
            </button>
          )
        ) : (
          <Button size="sm" variant="success" onClick={onAccept}>
            ✓ I agree
          </Button>
        )}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ Situations */

function SituationEditor({
  itemId,
  situation,
  onDone,
}: {
  itemId: string;
  situation?: ItemSituation;
  onDone: () => void;
}) {
  const { team, user } = useTeam();
  const [title, setTitle] = useState(situation?.title ?? "");
  const [description, setDescription] = useState(situation?.description ?? "");
  const { busy, error, run } = useAction();
  return (
    <div className="space-y-2 rounded-xl border border-line bg-white p-3">
      <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Situation, e.g. A customer emergency on a weekend" />
      <Textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={2}
        placeholder="What the agreement looks like in this situation…"
      />
      <ErrorNote>{error}</ErrorNote>
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={busy || !title.trim()}
          onClick={() =>
            run(async () => {
              const sb = supabase();
              if (situation) {
                check(await sb.from("ft_item_situations").update({ title: title.trim(), description: description.trim(), updated_at: new Date().toISOString() }).eq("id", situation.id));
              } else {
                check(
                  await sb
                    .from("ft_item_situations")
                    .insert({ item_id: itemId, team_id: team.id, title: title.trim(), description: description.trim(), created_by: user.id }),
                );
              }
              onDone();
            })
          }
        >
          {situation ? "Save" : "Propose situation"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Card */

export function AgreementCard({
  item,
  pb,
  onChanged,
  showChapter,
}: {
  item: PlaybookItem;
  pb: PlaybookData;
  onChanged: () => void;
  showChapter?: boolean;
}) {
  const { team, user } = useTeam();
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState(false);
  const [addingSituation, setAddingSituation] = useState(false);
  const [editingSituation, setEditingSituation] = useState<string | null>(null);
  const { error, run } = useAction();
  const situations = pb.situations.filter((s) => s.item_id === item.id);

  const update = (patch: Partial<PlaybookItem>) =>
    run(async () => {
      check(await supabase().from("ft_playbook_items").update(patch).eq("id", item.id));
      onChanged();
    });

  const accept = (table: "ft_item_acceptances" | "ft_situation_acceptances", key: "item_id" | "situation_id", id: string) =>
    run(async () => {
      check(await supabase().from(table).upsert({ [key]: id, team_id: team.id, user_id: user.id }));
      onChanged();
    });
  const withdraw = (table: "ft_item_acceptances" | "ft_situation_acceptances", key: "item_id" | "situation_id", id: string) =>
    run(async () => {
      check(await supabase().from(table).delete().eq(key, id).eq("user_id", user.id));
      onChanged();
    });

  return (
    <Card className={cx(!item.active && "opacity-60")}>
      {editing ? (
        <ItemEditor
          item={item}
          chapter={item.chapter}
          onDone={() => {
            setEditing(false);
            onChanged();
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {showChapter && <Badge>{CHAPTERS[item.chapter].name}</Badge>}
            {item.decision_type && <Badge className={DECISION_TYPES[item.decision_type].className}>{DECISION_TYPES[item.decision_type].label}</Badge>}
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              {(["experiment", "habit"] as ItemStatus[]).map((s) => (
                <button
                  key={s}
                  title={ITEM_STATUS[s].hint}
                  onClick={() => item.status !== s && update({ status: s })}
                  className={cx("rounded-md px-2 py-1 transition", item.status === s ? ITEM_STATUS[s].className + " shadow-sm" : "text-slate-500 hover:text-ink")}
                >
                  {ITEM_STATUS[s].label}
                </button>
              ))}
            </div>
            <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-500">
              <span>{item.active ? "Active" : "Inactive"}</span>
              <button
                role="switch"
                aria-checked={item.active}
                onClick={() => update({ active: !item.active })}
                className={cx("relative h-5 w-9 rounded-full transition", item.active ? "bg-brand" : "bg-slate-300")}
              >
                <span className={cx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", item.active ? "left-[18px]" : "left-0.5")} />
              </button>
            </label>
          </div>
          <h3 className="text-lg font-bold">{item.title}</h3>
          <p className="mt-1 whitespace-pre-wrap text-slate-700">{item.body}</p>

          <div className="mt-3">
            <AcceptanceBar
              acceptedBy={pb.accepted[item.id] ?? []}
              onAccept={() => accept("ft_item_acceptances", "item_id", item.id)}
              onWithdraw={() => withdraw("ft_item_acceptances", "item_id", item.id)}
            />
          </div>

          {(situations.length > 0 || addingSituation) && (
            <div className="mt-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Situations</div>
              {situations.map((s) =>
                editingSituation === s.id ? (
                  <SituationEditor
                    key={s.id}
                    itemId={item.id}
                    situation={s}
                    onDone={() => {
                      setEditingSituation(null);
                      onChanged();
                    }}
                  />
                ) : (
                  <div key={s.id} className="rounded-xl bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold">{s.title}</div>
                      <div className="flex gap-1">
                        <button className="text-xs font-semibold text-slate-400 hover:text-ink" onClick={() => setEditingSituation(s.id)}>
                          Edit
                        </button>
                        <button
                          className="text-xs font-semibold text-slate-400 hover:text-rose-600"
                          onClick={() =>
                            confirm("Delete this situation?") &&
                            run(async () => {
                              check(await supabase().from("ft_item_situations").delete().eq("id", s.id));
                              onChanged();
                            })
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    {s.description && <p className="mb-2 whitespace-pre-wrap text-sm text-slate-600">{s.description}</p>}
                    <AcceptanceBar
                      compact
                      acceptedBy={pb.situationAccepted[s.id] ?? []}
                      onAccept={() => accept("ft_situation_acceptances", "situation_id", s.id)}
                      onWithdraw={() => withdraw("ft_situation_acceptances", "situation_id", s.id)}
                    />
                  </div>
                ),
              )}
              {addingSituation && (
                <SituationEditor
                  itemId={item.id}
                  onDone={() => {
                    setAddingSituation(false);
                    onChanged();
                  }}
                />
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-1 border-t border-line pt-3">
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setAddingSituation(true)}>
              + Situation
            </Button>
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setHistory(true)}>
              ⟲ History
            </Button>
            {!item.active && (
              <Button
                variant="ghost"
                size="sm"
                className="text-slate-400 hover:text-rose-600"
                onClick={() =>
                  confirm(`Delete "${item.title}" for the whole team? Its situations and history are deleted too. This cannot be undone.`) &&
                  run(async () => {
                    check(await supabase().from("ft_playbook_items").delete().eq("id", item.id));
                    onChanged();
                  })
                }
              >
                Delete
              </Button>
            )}
          </div>
          <ErrorNote>{error}</ErrorNote>
        </>
      )}
      <Modal open={history} onClose={() => setHistory(false)} title={`History: ${item.title}`}>
        {history && <VersionHistory itemId={item.id} />}
      </Modal>
    </Card>
  );
}
