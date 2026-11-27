"use client";

import { useState } from "react";
import { useTeam } from "@/components/TeamContext";
import { Button, ErrorNote, Field, Input, Select, Textarea, useAction } from "@/components/ui";
import { RECURRENCE, SESSION_TYPES } from "@/lib/constants";
import { toLocalInput } from "@/lib/dates";
import { check, supabase } from "@/lib/supabase";
import type { Recurrence, Session, SessionType } from "@/lib/types";

const OCCURRENCES: Record<Recurrence, number> = { none: 1, weekly: 26, biweekly: 13, monthly: 6, six_weeks: 5 };

export function nextOccurrence(start: Date, recurrence: Recurrence, i: number): Date {
  const d = new Date(start);
  if (recurrence === "weekly") d.setDate(d.getDate() + 7 * i);
  if (recurrence === "biweekly") d.setDate(d.getDate() + 14 * i);
  if (recurrence === "six_weeks") d.setDate(d.getDate() + 42 * i);
  if (recurrence === "monthly") d.setMonth(d.getMonth() + i);
  return d;
}

export async function createSessions(opts: {
  teamId: string;
  userId: string;
  type: SessionType;
  title: string;
  topic?: string;
  playbook?: string | null;
  start: Date;
  durationMin: number;
  recurrence: Recurrence;
  status?: Session["status"];
}): Promise<Session[]> {
  const count = OCCURRENCES[opts.recurrence];
  const seriesId = count > 1 ? crypto.randomUUID() : null;
  const rows = Array.from({ length: count }, (_, i) => ({
    team_id: opts.teamId,
    type: opts.type,
    title: opts.title,
    topic: opts.topic ?? "",
    playbook: opts.playbook ?? null,
    scheduled_at: nextOccurrence(opts.start, opts.recurrence, i).toISOString(),
    duration_min: opts.durationMin,
    series_id: seriesId,
    recurrence: opts.recurrence,
    is_private: !!SESSION_TYPES[opts.type].private,
    created_by: opts.userId,
    status: i === 0 && opts.status ? opts.status : "scheduled",
  }));
  return check(await supabase().from("ft_sessions").insert(rows).select()) as Session[];
}

export function ScheduleForm({
  defaultType = "weekly_hygiene",
  fixedType = false,
  onDone,
}: {
  defaultType?: SessionType;
  /** Hide the session type picker (e.g. when opened from the Playbook page) */
  fixedType?: boolean;
  onDone: (first: Session, startNow: boolean) => void;
}) {
  const { team, user } = useTeam();
  const [type, setType] = useState<SessionType>(defaultType);
  const [title, setTitle] = useState(SESSION_TYPES[defaultType].name);
  const [topic, setTopic] = useState("");
  const [when, setWhen] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return toLocalInput(d);
  });
  const [duration, setDuration] = useState(SESSION_TYPES[defaultType].defaultMinutes);
  const [recurrence, setRecurrence] = useState<Recurrence>(SESSION_TYPES[defaultType].suggested);
  const { busy, error, run, setError } = useAction();

  function changeType(t: SessionType) {
    setType(t);
    setTitle(SESSION_TYPES[t].name);
    setDuration(SESSION_TYPES[t].defaultMinutes);
    setRecurrence(SESSION_TYPES[t].suggested);
  }

  async function submit(startNow: boolean) {
    if (type === "deciding" && !topic.trim()) return setError("Please enter the topic of concern.");
    await run(async () => {
      if (startNow && !SESSION_TYPES[type].private) {
        // A co-founder may already have started this session: join it instead of opening a second one
        const { data: live } = await supabase()
          .from("ft_sessions")
          .select("*")
          .eq("team_id", team.id)
          .eq("type", type)
          .eq("status", "live")
          .order("created_at", { ascending: false })
          .limit(1);
        if (live?.length) {
          onDone(live[0] as Session, true);
          return;
        }
      }
      const rows = await createSessions({
        teamId: team.id,
        userId: user.id,
        type,
        title: title.trim() || SESSION_TYPES[type].name,
        topic: topic.trim(),
        playbook: null,
        start: startNow ? new Date() : new Date(when),
        durationMin: duration,
        recurrence: startNow ? "none" : recurrence,
        status: startNow ? "live" : "scheduled",
      });
      onDone(rows[0], startNow);
    });
  }

  return (
    <div className="space-y-4">
      {!fixedType && (
        <Field label="Session type">
          <Select value={type} onChange={(e) => changeType(e.target.value as SessionType)}>
            {(Object.keys(SESSION_TYPES) as SessionType[]).filter((t) => t !== "honest_sharing").map((t) => (
              <option key={t} value={t}>
                {SESSION_TYPES[t].name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <p className={fixedType ? "text-sm text-slate-500" : "-mt-2 text-sm text-slate-500"}>{SESSION_TYPES[type].description}</p>
      {SESSION_TYPES[type].private && <p className="-mt-2 text-sm font-semibold text-violet-700">Only visible to you.</p>}

      {type === "deciding" && (
        <Field label="Topic of concern">
          <Textarea value={topic} onChange={(e) => setTopic(e.target.value)} rows={2} placeholder="What do we need to decide or resolve?" />
        </Field>
      )}
      {type === "insult_resolution" && (
        <Field label="What is it about?" hint="(optional, a few neutral words)">
          <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. the comment in last Monday's meeting" />
        </Field>
      )}
      <Field label="Title">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date & time">
          <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
        <Field label="Duration (minutes)">
          <Input type="number" min={10} step={5} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Repeat">
        <Select value={recurrence} onChange={(e) => setRecurrence(e.target.value as Recurrence)}>
          {(Object.keys(RECURRENCE) as Recurrence[]).map((r) => (
            <option key={r} value={r}>
              {RECURRENCE[r]}
            </option>
          ))}
        </Select>
      </Field>
      {recurrence !== "none" && (
        <p className="-mt-2 text-xs text-slate-400">Creates the next {OCCURRENCES[recurrence]} appointments (about 6 months). You can delete single ones later.</p>
      )}
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => submit(false)} disabled={busy}>
          Schedule
        </Button>
        <Button variant="secondary" onClick={() => submit(true)} disabled={busy}>
          Start now instead
        </Button>
      </div>
    </div>
  );
}
