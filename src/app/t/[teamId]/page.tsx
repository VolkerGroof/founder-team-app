"use client";

import Link from "next/link";
import { PeerReviewRequests } from "@/components/selfdev/PeerReviewRequests";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Badge, Card, Empty, Spinner } from "@/components/ui";
import { CATEGORIES, CHAPTER_ORDER, CHAPTERS, SESSION_TYPES } from "@/lib/constants";
import { loadMyEntries, loadPlaybook, loadSessions, PLAYBOOK_TABLES } from "@/lib/data";
import { fmtDateTime, startOfWeek, toISODate, addDays, today } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import type { Category } from "@/lib/types";

export default function HomePage() {
  const { team, user, me, members } = useTeam();
  const monday = startOfWeek(new Date());
  const { data } = useLive(
    async () => {
      const [entries, sessions, pb] = await Promise.all([
        loadMyEntries(team.id, user.id, toISODate(monday), toISODate(addDays(monday, 6))),
        loadSessions(team.id),
        loadPlaybook(team.id),
      ]);
      return { entries, sessions, items: pb.items, pb };
    },
    [team.id, user.id],
    { tables: ["ft_sessions", ...PLAYBOOK_TABLES] },
  );

  if (!data) return <Spinner />;
  // Playbook items and situations that still wait for my agreement
  const activeIds = new Set(data.pb.items.filter((i) => i.active).map((i) => i.id));
  const pendingItems = data.pb.items.filter((i) => i.active && !data.pb.accepted[i.id]?.includes(user.id));
  const pendingSituations = data.pb.situations.filter((s) => activeIds.has(s.item_id) && !data.pb.situationAccepted[s.id]?.includes(user.id));
  const chapterOf = (itemId: string) => data.pb.items.find((i) => i.id === itemId)?.chapter;
  const pendingIn = (ch: string) => pendingItems.filter((i) => i.chapter === ch).length + pendingSituations.filter((x) => chapterOf(x.item_id) === ch).length;
  const now = Date.now();
  const live = data.sessions.filter((s) => s.status === "live");
  const upcoming = data.sessions
    .filter((s) => s.status === "scheduled" && new Date(s.scheduled_at).getTime() > now - 3600_000)
    .slice(0, 4);
  const wroteToday = data.entries.some((e) => e.entry_date === today());
  const experiments = data.items.filter((i) => i.active && i.status === "experiment");
  const habits = data.items.filter((i) => i.active && i.status === "habit");
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {greet}, {me.display_name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-slate-500">{team.name}</p>
        </div>
        <div className="flex -space-x-2">
          {members.map((m) => (
            <Avatar key={m.user_id} name={m.display_name} userId={m.user_id} size={10} />
          ))}
        </div>
      </div>

      <PeerReviewRequests />

      {live.map((s) => (
        <Link
          key={s.id}
          href={`/t/${team.id}/sessions/${s.id}`}
          className="flex items-center justify-between gap-4 rounded-2xl bg-brand p-5 text-white shadow-lg transition hover:bg-brand-dark"
        >
          <div>
            <div className="text-xs font-bold uppercase tracking-widest opacity-80">● Live now</div>
            <div className="text-xl font-bold">{s.title}</div>
          </div>
          <span className="rounded-xl bg-white/20 px-4 py-2 font-semibold">Join →</span>
        </Link>
      ))}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">Daily journal run</h2>
              <p className="text-sm text-slate-500">
                {wroteToday ? "You already journaled today. Add more anytime." : "Take 5 minutes: praise, experiments, tensions, news and your reflection items."}
              </p>
            </div>
            <Link href={`/t/${team.id}/journal/run`} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark">
              {wroteToday ? "Run again" : "▶ Start"}
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-5 gap-2">
            {(Object.keys(CATEGORIES) as Category[]).map((c) => (
              <div key={c} className={`rounded-xl border p-3 text-center ${CATEGORIES[c].color}`}>
                <div className="text-2xl font-extrabold">{data.entries.filter((e) => e.category === c).length}</div>
                <div className="text-xs font-semibold text-slate-500">{CATEGORIES[c].label}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-400">Your entries this week</p>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Playbook</h2>
          <div className="space-y-2 text-sm">
            {CHAPTER_ORDER.map((p) => (
              <Link key={p} href={`/t/${team.id}/playbooks`} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 hover:bg-brand-soft">
                <span className="font-semibold">{CHAPTERS[p].name}</span>
                <span className="flex items-center gap-2 text-slate-500">
                  {experiments.filter((i) => i.chapter === p).length} exp · {habits.filter((i) => i.chapter === p).length} habits
                  {pendingIn(p) > 0 && (
                    <span
                      className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-bold text-white"
                      title={pendingIn(p) + " waiting for your agreement"}
                    >
                      {pendingIn(p)}
                    </span>
                  )}
                </span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Upcoming sessions</h2>
          <Link href={`/t/${team.id}/sessions`} className="text-sm font-semibold text-brand">
            All sessions →
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <Empty>
            No sessions scheduled.{" "}
            <Link className="font-semibold text-brand" href={`/t/${team.id}/sessions`}>
              Schedule your weekly hygiene
            </Link>
          </Empty>
        ) : (
          <ul className="divide-y divide-line">
            {upcoming.map((s) => (
              <li key={s.id}>
                <Link href={`/t/${team.id}/sessions/${s.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand">
                  <div>
                    <div className="font-semibold">{s.title}</div>
                    <div className="text-sm text-slate-500">{fmtDateTime(s.scheduled_at)}</div>
                  </div>
                  <Badge>{SESSION_TYPES[s.type].short}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
