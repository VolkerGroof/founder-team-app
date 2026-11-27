"use client";

import { useState } from "react";
import { EmojiTextarea } from "@/components/EmojiTextarea";
import { useTeam } from "@/components/TeamContext";
import { Button, ErrorNote, Field, Input, Select, Textarea, useAction } from "@/components/ui";
import { CATEGORIES } from "@/lib/constants";
import { today } from "@/lib/dates";
import { check, supabase } from "@/lib/supabase";
import type { Category, JournalEntry, PlaybookItem, ReflectionItem } from "@/lib/types";

export type EntryDraft = Partial<JournalEntry> & { category: Category };

interface Props {
  initial: EntryDraft;
  experiments: PlaybookItem[];
  reflectionItems: ReflectionItem[];
  /** Hide the category picker (e.g. in the daily run) */
  fixedCategory?: boolean;
  /** Hide experiment / reflection pickers (when they are given by context) */
  fixedLink?: boolean;
  submitLabel?: string;
  onSaved: (entry: JournalEntry) => void;
  onCancel?: () => void;
  onDelete?: () => void;
  extraActions?: React.ReactNode;
  /** Second save button, e.g. "Save & add another" */
  secondarySubmit?: { label: string; onSaved: (entry: JournalEntry) => void };
}

export function TensionFields({
  noticed,
  effect,
  wish,
  set,
}: {
  noticed: string;
  effect: string;
  wish: string;
  set: (k: "noticed" | "effect" | "wish", v: string) => void;
}) {
  return (
    <div className="space-y-3">
      <Field label="What I noticed">
        <EmojiTextarea value={noticed} onChange={(v) => set("noticed", v)} placeholder="Describe what happened, as factual as possible." />
      </Field>
      <Field label="What it does to me">
        <EmojiTextarea value={effect} onChange={(v) => set("effect", v)} placeholder="Feelings, thoughts, body sensations…" />
      </Field>
      <Field label="What I wish">
        <EmojiTextarea value={wish} onChange={(v) => set("wish", v)} placeholder="What would you like instead?" />
      </Field>
    </div>
  );
}

export function EntryForm({
  initial,
  experiments,
  reflectionItems,
  fixedCategory,
  fixedLink,
  submitLabel = "Save",
  onSaved,
  onCancel,
  onDelete,
  extraActions,
  secondarySubmit,
}: Props) {
  const { team, user, members } = useTeam();
  const [d, setD] = useState<EntryDraft>({
    entry_date: today(),
    body: "",
    noticed: "",
    effect: "",
    wish: "",
    about_user_id: null,
    playbook_item_id: null,
    reflection_item_id: null,
    is_learning: false,
    ...initial,
  });
  const { busy, error, run, setError } = useAction();
  const set = <K extends keyof EntryDraft>(k: K, v: EntryDraft[K]) => setD((p) => ({ ...p, [k]: v }));
  const activeRefs = reflectionItems.filter((r) => r.active || r.id === d.reflection_item_id);

  const isEmpty =
    d.category === "tension" ? !(d.noticed?.trim() || d.effect?.trim() || d.wish?.trim()) : !d.body?.trim();

  async function save(after: (entry: JournalEntry) => void = onSaved) {
    if (isEmpty) return setError("Please write something first.");
    if (d.category === "experiment" && !d.playbook_item_id) return setError("Please choose the experiment this is about.");
    await run(async () => {
      let context_label = "";
      if (d.category === "experiment") context_label = experiments.find((x) => x.id === d.playbook_item_id)?.title ?? d.context_label ?? "";
      if (d.category === "personal" && d.reflection_item_id)
        context_label = reflectionItems.find((x) => x.id === d.reflection_item_id)?.question ?? d.context_label ?? "";
      const row = {
        team_id: team.id,
        user_id: user.id,
        entry_date: d.entry_date,
        category: d.category,
        body: d.category === "tension" ? "" : d.body ?? "",
        noticed: d.category === "tension" ? d.noticed ?? "" : "",
        effect: d.category === "tension" ? d.effect ?? "" : "",
        wish: d.category === "tension" ? d.wish ?? "" : "",
        about_user_id: d.category === "praise" ? d.about_user_id || null : null,
        playbook_item_id: d.category === "experiment" ? d.playbook_item_id : null,
        reflection_item_id: d.category === "personal" ? d.reflection_item_id || null : null,
        is_learning: d.category === "personal" ? !!d.is_learning : false,
        context_label,
        updated_at: new Date().toISOString(),
      };
      const sb = supabase();
      const saved = d.id
        ? check(await sb.from("ft_journal_entries").update(row).eq("id", d.id).select().single())
        : check(await sb.from("ft_journal_entries").insert(row).select().single());
      after(saved as JournalEntry);
    });
  }

  return (
    <div className="space-y-4">
      {!fixedCategory && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <Select value={d.category} onChange={(e) => set("category", e.target.value as Category)}>
              <optgroup label="Team">
                {(["praise", "experiment", "tension", "news"] as Category[]).map((c) => (
                  <option key={c} value={c}>
                    {CATEGORIES[c].label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Personal">
                <option value="personal">Personal</option>
              </optgroup>
            </Select>
          </Field>
          <Field label="Date">
            <Input type="date" value={d.entry_date} onChange={(e) => set("entry_date", e.target.value)} />
          </Field>
        </div>
      )}

      {d.category === "praise" && (
        <>
          <Field label="Praise for">
            <Select value={d.about_user_id ?? ""} onChange={(e) => set("about_user_id", e.target.value || null)}>
              <option value="">The whole team</option>
              {members
                .filter((m) => m.user_id !== user.id)
                .map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.display_name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="What I appreciate">
            <EmojiTextarea value={d.body ?? ""} onChange={(v) => set("body", v)} autoFocus placeholder="I really appreciated how you…" />
          </Field>
        </>
      )}

      {d.category === "experiment" && (
        <>
          {!fixedLink && (
            <Field label="Experiment">
              {experiments.length === 0 ? (
                <div className="text-sm text-slate-500">No agreements in experiment status yet. Create them in Playbooks.</div>
              ) : (
                <Select value={d.playbook_item_id ?? ""} onChange={(e) => set("playbook_item_id", e.target.value || null)}>
                  <option value="">Choose…</option>
                  {experiments.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
          <Field label="How did it go?">
            <EmojiTextarea value={d.body ?? ""} onChange={(v) => set("body", v)} autoFocus placeholder="What happened, what worked, what didn't…" />
          </Field>
        </>
      )}

      {d.category === "tension" && (
        <TensionFields noticed={d.noticed ?? ""} effect={d.effect ?? ""} wish={d.wish ?? ""} set={(k, v) => set(k, v)} />
      )}

      {d.category === "news" && (
        <Field label="What should the team know?">
          <EmojiTextarea value={d.body ?? ""} onChange={(v) => set("body", v)} autoFocus />
        </Field>
      )}

      {d.category === "personal" && (
        <>
          {!fixedLink && (
            <Field label="Personal Reflection Item">
              <Select value={d.reflection_item_id ?? ""} onChange={(e) => set("reflection_item_id", e.target.value || null)}>
                <option value="">Unrelated / free note</option>
                {activeRefs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.question}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="My reflection">
            <EmojiTextarea value={d.body ?? ""} onChange={(v) => set("body", v)} autoFocus rows={4} />
          </Field>
        </>
      )}

      {d.revealed_at && (
        <p className="text-xs text-slate-400">This entry has been shared with the team in a session. Changes are visible to them.</p>
      )}

      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => save()} disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </Button>
        {secondarySubmit && (
          <Button variant="secondary" onClick={() => save(secondarySubmit.onSaved)} disabled={busy}>
            {secondarySubmit.label}
          </Button>
        )}
        {extraActions}
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        {onDelete && (
          <Button
            variant="danger"
            className="ml-auto"
            onClick={() =>
              confirm("Delete this entry?") &&
              run(async () => {
                check(await supabase().from("ft_journal_entries").delete().eq("id", d.id!));
                onDelete();
              })
            }
          >
            Delete
          </Button>
        )}
      </div>
    </div>
  );
}
