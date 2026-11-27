"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ProfileCard } from "@/components/settings/ProfileCard";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Button, Card, CopyButton, ErrorNote, Field, InfoNote, Input, PageHeader, useAction } from "@/components/ui";
import { fmtDate } from "@/lib/dates";
import { check, supabase } from "@/lib/supabase";

export default function SettingsPage() {
  const { team, members, user, me, reloadTeam } = useTeam();
  const router = useRouter();
  const [teamName, setTeamName] = useState(team.name);
  const [welcome, setWelcome] = useState(false);
  const save = useAction();
  const danger = useAction();

  useEffect(() => {
    setWelcome(new URLSearchParams(window.location.search).has("welcome"));
  }, []);

  const inviteText = `Join our founder teamspace "${team.name}" in the Groof Founder Team App: create an account at ${typeof window !== "undefined" ? window.location.origin : ""}/signup and enter the team code ${team.join_code}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Team & settings" />

      {welcome && (
        <InfoNote>
          <b>Your teamspace is ready.</b> Share the team code below with your co-founders. They create an account and choose
          &quot;Join existing teamspace&quot;.
        </InfoNote>
      )}

      <Card>
        <h2 className="text-lg font-bold">Invite your co-founders</h2>
        <p className="mt-1 text-sm text-slate-500">Anyone with this code can join the teamspace. You can generate a new code at any time.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="rounded-xl bg-brand-soft px-5 py-3 font-mono text-2xl font-bold tracking-[0.25em] text-brand-dark">{team.join_code}</span>
          <CopyButton text={team.join_code} label="Copy code" />
          <CopyButton text={inviteText} label="Copy invitation text" />
          <Button
            variant="ghost"
            size="sm"
            disabled={danger.busy}
            onClick={() =>
              confirm("Generate a new code? The old code will stop working.") &&
              danger.run(async () => {
                check(await supabase().rpc("ft_regenerate_code", { p_team: team.id }));
                await reloadTeam();
              })
            }
          >
            Generate new code
          </Button>
        </div>
      </Card>

      <ProfileCard />

      <div>
        <Card>
          <h2 className="mb-4 text-lg font-bold">Teamspace</h2>
          <div className="space-y-3">
            <Field label="Team name">
              <Input value={teamName} onChange={(e) => setTeamName(e.target.value)} />
            </Field>
            <Button
              disabled={save.busy || !teamName.trim()}
              onClick={() =>
                save.run(async () => {
                  check(await supabase().from("ft_teams").update({ name: teamName.trim() }).eq("id", team.id));
                  await reloadTeam();
                })
              }
            >
              Save
            </Button>
          </div>
          <ErrorNote>{save.error}</ErrorNote>
        </Card>
      </div>

      <Card>
        <h2 className="mb-1 text-lg font-bold">Founders ({members.length})</h2>
        <p className="mb-4 text-sm text-slate-500">All founders have the same admin rights.</p>
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 py-3">
              <Avatar name={m.display_name} userId={m.user_id} />
              <div className="flex-1">
                <div className="font-semibold">
                  {m.display_name} {m.user_id === user.id && <span className="text-slate-400">(you)</span>}
                </div>
                <div className="text-xs text-slate-400">Joined {fmtDate(m.joined_at)}</div>
              </div>
              {m.user_id !== user.id && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    confirm(`Remove ${m.display_name} from the teamspace?`) &&
                    danger.run(async () => {
                      check(await supabase().from("ft_team_members").delete().eq("team_id", team.id).eq("user_id", m.user_id));
                      await reloadTeam();
                    })
                  }
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
        <ErrorNote>{danger.error}</ErrorNote>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => router.push("/teams?choose=1")}>
          Switch / add teamspace
        </Button>
        <Button
          variant="secondary"
          onClick={async () => {
            await supabase().auth.signOut();
            router.replace("/login");
          }}
        >
          Sign out
        </Button>
        <Button
          variant="danger"
          onClick={() =>
            confirm("Leave this teamspace? Your private journal entries in this team stay stored but you lose access.") &&
            danger.run(async () => {
              check(await supabase().from("ft_team_members").delete().eq("team_id", team.id).eq("user_id", user.id));
              router.replace("/teams?choose=1");
            })
          }
        >
          Leave teamspace
        </Button>
      </div>
    </div>
  );
}
