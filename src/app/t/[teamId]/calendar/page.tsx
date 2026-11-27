"use client";

import Link from "next/link";
import { useState } from "react";
import { AddToCalendar } from "@/components/sessions/AddToCalendar";
import { ScheduleForm } from "@/components/sessions/ScheduleForm";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, Empty, Modal, PageHeader, Spinner } from "@/components/ui";
import { downloadIcs, icsFor } from "@/lib/calendar";
import { RECURRENCE, SESSION_TYPES } from "@/lib/constants";
import { loadSessions } from "@/lib/data";
import { fmtTime } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { Session } from "@/lib/types";

export default function CalendarPage() {
  const { team } = useTeam();
  const [scheduling, setScheduling] = useState(false);
  const { data, reload } = useLive(() => loadSessions(team.id), [team.id], { tables: ["ft_sessions"] });
  if (!data) return <Spinner />;

  const now = Date.now();
  const upcoming = data.filter((s) => s.status !== "done" && new Date(s.scheduled_at).getTime() >= now - 6 * 3600_000);
  const seriesCount = (s: Session) => (s.series_id ? data.filter((x) => x.series_id === s.series_id && x.scheduled_at >= s.scheduled_at).length : 1);

  // Group by month
  const groups = new Map<string, Session[]>();
  for (const s of upcoming) {
    const key = new Date(s.scheduled_at).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }

  async function remove(s: Session, series: boolean) {
    const sb = supabase();
    if (series && s.series_id) {
      check(await sb.from("ft_sessions").delete().eq("series_id", s.series_id).gte("scheduled_at", s.scheduled_at).eq("status", "scheduled"));
    } else {
      check(await sb.from("ft_sessions").delete().eq("id", s.id));
    }
    reload();
  }

  return (
    <div>
      <PageHeader
        title="Team Schedule"
        subtitle="All scheduled founder team appointments. Add them to your personal calendar."
        actions={
          <>
            {upcoming.length > 0 && (
              <Button variant="secondary" onClick={() => downloadIcs("Groof founder team sessions.ics", icsFor(upcoming.map((session) => ({ session }))))}>
                Download all (.ics)
              </Button>
            )}
            <Button onClick={() => setScheduling(true)}>+ Schedule</Button>
          </>
        }
      />
      {upcoming.length === 0 ? (
        <Empty>No upcoming appointments.</Empty>
      ) : (
        <div className="space-y-8">
          {[...groups.entries()].map(([month, list]) => (
            <section key={month}>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-400">{month}</h2>
              <div className="space-y-2">
                {list.map((s) => {
                  const d = new Date(s.scheduled_at);
                  return (
                    <Card key={s.id} className="flex flex-wrap items-center gap-4 !p-4">
                      <div className="w-14 shrink-0 rounded-xl bg-brand-soft py-2 text-center">
                        <div className="text-xs font-bold uppercase text-brand-dark">{d.toLocaleDateString("en-GB", { weekday: "short" })}</div>
                        <div className="text-xl font-extrabold text-ink">{d.getDate()}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link href={`/t/${team.id}/sessions/${s.id}`} className="font-bold hover:text-brand">
                          {s.title}
                        </Link>
                        <div className="text-sm text-slate-500">
                          {fmtTime(s.scheduled_at)} – {fmtTime(new Date(d.getTime() + s.duration_min * 60000))}
                          {s.recurrence !== "none" && ` · ${RECURRENCE[s.recurrence]}`}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {s.status === "live" && <Badge className="bg-brand text-white">Live</Badge>}
                        {s.is_private && <Badge className="bg-violet-100 text-violet-800">Private</Badge>}
                        <Badge>{SESSION_TYPES[s.type].short}</Badge>
                        <AddToCalendar session={s} seriesCount={seriesCount(s)} />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (s.series_id && seriesCount(s) > 1) {
                              const all = confirm("Delete this and all following appointments of the series?\n\nOK = whole rest of series, Cancel = choose again");
                              if (all) remove(s, true);
                              else if (confirm("Delete only this one appointment?")) remove(s, false);
                            } else if (confirm("Delete this appointment?")) remove(s, false);
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
      <Modal open={scheduling} onClose={() => setScheduling(false)} title="Schedule a session">
        {scheduling && (
          <ScheduleForm
            onDone={() => {
              setScheduling(false);
              reload();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
