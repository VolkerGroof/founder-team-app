"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ScheduleForm } from "@/components/sessions/ScheduleForm";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, Empty, Modal, PageHeader, Spinner } from "@/components/ui";
import { RECURRENCE, SESSION_TYPES } from "@/lib/constants";
import { loadSessions } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import type { Session, SessionType } from "@/lib/types";

const SESSION_GROUPS: { title: string; types: (SessionType | "conflict_resolution")[] }[] = [
  { title: "Team Spirit Work", types: ["weekly_hygiene", "open_selfwork"] },
  { title: "Collaboration", types: ["delegation_poker", "deciding", "insult_resolution", "feedback"] },
];

export default function SessionsPage() {
  const { team } = useTeam();
  const router = useRouter();
  const [scheduling, setScheduling] = useState<SessionType | null>(null);
  const { data } = useLive(() => loadSessions(team.id), [team.id], { tables: ["ft_sessions"] });

  if (!data) return <Spinner />;
  const now = Date.now();
  const live = data.filter((s) => s.status === "live");
  const upcoming = data.filter((s) => s.status === "scheduled" && new Date(s.scheduled_at).getTime() >= now - 6 * 3600_000).slice(0, 60);
  const past = data
    .filter((s) => s.status === "done")
    .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at))
    .slice(0, 60);

  const row = (s: Session) => (
    <li key={s.id}>
      <Link href={`/t/${team.id}/sessions/${s.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:text-brand">
        <div>
          <div className="font-semibold">{s.title}</div>
          <div className="text-sm text-slate-500">
            {fmtDateTime(s.scheduled_at)}
            {s.recurrence !== "none" && ` · ${RECURRENCE[s.recurrence]}`}
            {s.topic && ` · ${s.topic}`}
          </div>
        </div>
        <div className="flex gap-2">
          {s.is_private && <Badge className="bg-violet-100 text-violet-800">Private</Badge>}
          {(s.outcome?.mode === "consent" || s.outcome?.mode === "picked") && <Badge className="bg-emerald-100 text-emerald-800">Decided</Badge>}
          {(s.outcome?.mode === "resolved" || s.outcome?.resolved === true) && <Badge className="bg-emerald-100 text-emerald-800">Resolved</Badge>}
          {s.outcome?.mode === "disagree_commit" && <Badge className="bg-amber-100 text-amber-800">Disagree & commit</Badge>}
          <Badge>{SESSION_TYPES[s.type].short}</Badge>
        </div>
      </Link>
    </li>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Sessions"
        subtitle="Guided team rituals."
      />

      {live.length > 0 && (
        <Card className="border-brand">
          <h2 className="mb-2 text-lg font-bold text-brand-dark">● Live now</h2>
          <ul className="divide-y divide-line">{live.map(row)}</ul>
        </Card>
      )}

      {SESSION_GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className="mb-3 text-lg font-bold">{g.title}</h2>
          <Card className="!p-0">
            <ul className="divide-y divide-line">
              {g.types.map((t) =>
                t === "conflict_resolution" ? (
                  <li key={t} className="flex flex-wrap items-center gap-4 px-5 py-4 opacity-60">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold">Conflict Resolution</h3>
                      <p className="text-sm text-slate-500">Resolve a conflict between founders through a guided process.</p>
                    </div>
                    <Badge>Coming soon</Badge>
                  </li>
                ) : (
                  <li key={t} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold">{SESSION_TYPES[t].name}</h3>
                      <p className="text-sm text-slate-500">{SESSION_TYPES[t].description}</p>
                      <div className="mt-1 text-xs text-slate-400">
                        Suggested: {RECURRENCE[SESSION_TYPES[t].suggested]} · {SESSION_TYPES[t].defaultMinutes} min
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {live.find((s) => s.type === t) && (
                        <Link
                          href={`/t/${team.id}/sessions/${live.find((s) => s.type === t)!.id}`}
                          className="inline-flex items-center rounded-xl bg-brand px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark"
                        >
                          ● Join live session
                        </Link>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => setScheduling(t)}>
                        Schedule / start
                      </Button>
                    </div>
                  </li>
                ),
              )}
            </ul>
          </Card>
        </section>
      ))}

      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-bold">Upcoming</h2>
            <Link href={`/t/${team.id}/calendar`} className="text-sm font-semibold text-brand">
              Team Schedule →
            </Link>
          </div>
          {upcoming.length ? <ul className="max-h-[22rem] divide-y divide-line overflow-y-auto pr-1">{upcoming.map(row)}</ul> : <Empty>Nothing scheduled yet.</Empty>}
        </Card>
        <Card>
          <h2 className="mb-2 text-lg font-bold">Past sessions</h2>
          {past.length ? <ul className="max-h-[22rem] divide-y divide-line overflow-y-auto pr-1">{past.map(row)}</ul> : <Empty>No sessions held yet.</Empty>}
        </Card>
      </section>

      <Modal open={!!scheduling} onClose={() => setScheduling(null)} title="Schedule a session">
        {scheduling && (
          <ScheduleForm
            key={scheduling}
            defaultType={scheduling}
            onDone={(s, startNow) => {
              setScheduling(null);
              if (startNow || s.type === "deciding") router.push(`/t/${team.id}/sessions/${s.id}`);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
