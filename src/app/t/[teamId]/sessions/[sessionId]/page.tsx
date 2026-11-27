"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AddToCalendar } from "@/components/sessions/AddToCalendar";
import { DelegationPokerSession } from "@/components/sessions/DelegationPokerSession";
import { Deciding } from "@/components/sessions/Deciding";
import { FeedbackSession } from "@/components/sessions/FeedbackSession";
import { HonestSharing } from "@/components/sessions/HonestSharing";
import { ResolutionSession } from "@/components/sessions/ResolutionSession";
import { OpenSelfwork } from "@/components/sessions/OpenSelfwork";
import { PlaybookSetup } from "@/components/sessions/PlaybookSetup";
import { SelfSession } from "@/components/sessions/SelfSession";
import { WeeklyHygiene } from "@/components/sessions/WeeklyHygiene";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, Spinner, useAction } from "@/components/ui";
import { SESSION_TYPES } from "@/lib/constants";
import { setSessionStatus } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { Session } from "@/lib/types";

export default function SessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { team } = useTeam();
  const router = useRouter();
  const act = useAction();
  const { data: session, reload, error } = useLive(
    async () => check(await supabase().from("ft_sessions").select("*").eq("id", sessionId).single()) as Session,
    [sessionId],
    { tables: ["ft_sessions"], intervalMs: 2000 },
  );

  if (error) return <Card>This session doesn&apos;t exist or you don&apos;t have access to it.</Card>;
  if (!session) return <Spinner />;
  const t = SESSION_TYPES[session.type];
  const props = { session, reload };
  const seriesCount = 1;

  const body = (() => {
    switch (session.type) {
      case "weekly_hygiene":
        return <WeeklyHygiene {...props} />;
      case "honest_sharing":
        return <HonestSharing {...props} />;
      case "open_selfwork":
        return <OpenSelfwork {...props} />;
      case "feedback":
        return <FeedbackSession {...props} />;
      case "self":
        return <SelfSession {...props} />;
      case "deciding":
        return <Deciding {...props} />;
      case "playbook_setup":
        return <PlaybookSetup {...props} />;
      case "insult_resolution":
        return <ResolutionSession {...props} />;
      case "delegation_poker":
        return <DelegationPokerSession {...props} />;
    }
  })();

  return (
    <div>
      <Link href={`/t/${team.id}/sessions`} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
        ← Sessions
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex flex-wrap gap-2">
            <Badge>{t.name}</Badge>
            {session.status === "live" && <Badge className="bg-brand text-white">● Live</Badge>}
            {session.status === "done" && <Badge className="bg-emerald-100 text-emerald-800">Completed</Badge>}
            {session.is_private && <Badge className="bg-violet-100 text-violet-800">Private</Badge>}
          </div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{session.title}</h1>
          <p className="text-slate-500">
            {fmtDateTime(session.scheduled_at)} · {session.duration_min} min
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {session.status === "scheduled" && (
            <>
              <AddToCalendar session={session} seriesCount={seriesCount} />
              <Button disabled={act.busy} onClick={() => act.run(async () => { await setSessionStatus(session.id, "live"); reload(); })}>
                ▶ Start session
              </Button>
            </>
          )}
          {session.status === "live" && (
            <Button
              variant="secondary"
              onClick={() =>
                confirm("End this session for everyone?") &&
                act.run(async () => {
                  await setSessionStatus(session.id, "done");
                  reload();
                })
              }
            >
              End session
            </Button>
          )}
          {session.status === "done" && (
            <Button variant="ghost" onClick={() => act.run(async () => { await setSessionStatus(session.id, "live"); reload(); })}>
              Reopen
            </Button>
          )}
          {session.status === "scheduled" && (
            <Button
              variant="ghost"
              onClick={() =>
                confirm("Delete this session?") &&
                act.run(async () => {
                  check(await supabase().from("ft_sessions").delete().eq("id", session.id));
                  router.replace(`/t/${team.id}/sessions`);
                })
              }
            >
              Delete
            </Button>
          )}
        </div>
      </div>
      {body}
    </div>
  );
}
