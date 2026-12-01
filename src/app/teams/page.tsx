"use client";

import Link from "next/link";
import { AppThemeRoot } from "@/components/AppTheme";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/AuthShell";
import { Button, Card, ErrorNote, Field, Input, Spinner, useAction } from "@/components/ui";
import { ensureProfile, useUser } from "@/lib/hooks";
import { finishPendingTeam } from "@/lib/onboarding";
import { check, supabase } from "@/lib/supabase";
import type { Team } from "@/lib/types";

export default function TeamsPage() {
  const router = useRouter();
  const user = useUser();
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [name, setName] = useState("");
  const [invite, setInvite] = useState("");
  const [code, setCode] = useState("");
  const create = useAction();
  const join = useAction();
  const [mode, setMode] = useState<"choose" | "create" | "join">("choose");

  useEffect(() => {
    if (user === null) router.replace("/login");
    if (!user) return;
    (async () => {
      await ensureProfile(user);
      // Finish the one-step sign-up (create or join) after email confirmation
      const pending = await finishPendingTeam(user);
      if (pending.teamId) {
        router.replace(pending.created ? `/t/${pending.teamId}/settings?welcome=1` : `/t/${pending.teamId}`);
        return;
      }
      if (pending.pendingCode) {
        setCode(pending.pendingCode);
        join.setError(`${pending.error}. Please check the team code.`);
      }
      const rows = (check(await supabase().from("ft_teams").select("*").order("created_at")) ?? []) as Team[];
      setTeams(rows);
      const params = new URLSearchParams(window.location.search);
      const intent = pending.pendingCode || params.get("join") ? "join" : params.get("create") ? "create" : null;
      if (intent) setMode(intent);
      if (rows.length === 1 && !params.get("choose") && !intent) router.replace(`/t/${rows[0].id}`);
    })();
  }, [user, router]);

  async function doCreate(e: React.FormEvent) {
    e.preventDefault();
    await create.run(async () => {
      const id = check(await supabase().rpc("ft_create_team", { p_name: name, p_invite_code: invite.trim().toUpperCase() }));
      router.push(`/t/${id}/settings?welcome=1`);
    });
  }

  async function doJoin(e: React.FormEvent) {
    e.preventDefault();
    await join.run(async () => {
      const id = check(await supabase().rpc("ft_join_team", { p_code: code }));
      router.push(`/t/${id}`);
    });
  }

  if (!user || teams === null) return <Spinner />;

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-soft to-canvas px-4 py-10">
      <AppThemeRoot />
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 flex items-center justify-between">
          <Logo className="h-9" />
          <button
            className="text-sm font-semibold text-slate-500 hover:text-ink"
            onClick={async () => {
              await supabase().auth.signOut();
              router.replace("/login");
            }}
          >
            Sign out
          </button>
        </div>

        {teams.length > 0 && (
          <section className="mb-10">
            <h1 className="mb-4 text-2xl font-extrabold">Your teamspaces</h1>
            <div className="grid gap-3 sm:grid-cols-2">
              {teams.map((t) => (
                <Link key={t.id} href={`/t/${t.id}`} className="rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:border-brand">
                  <div className="text-lg font-bold">{t.name}</div>
                  <div className="text-sm text-slate-500">Open teamspace →</div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {teams.length === 0 && mode === "choose" && (
          <div className="mb-8 text-center">
            <h1 className="text-3xl font-extrabold">Let&apos;s get your founder team in</h1>
            <p className="mt-2 text-slate-500">Start a new teamspace, or join the one your co-founder created.</p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Card className={mode === "join" ? "opacity-60" : ""}>
            <h2 className="text-lg font-bold">Create a new teamspace</h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">You&apos;ll get a team code to share with your co-founders.</p>
            {mode !== "create" ? (
              <Button onClick={() => setMode("create")}>Create teamspace</Button>
            ) : (
              <form onSubmit={doCreate} className="space-y-3">
                <Field label="Invite code" hint="(from your beta invitation)">
                  <Input value={invite} onChange={(e) => setInvite(e.target.value.toUpperCase())} placeholder="BETA-XXXXXX" className="font-mono tracking-widest" />
                </Field>
                <Field label="Team / company name">
                  <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
                </Field>
                <ErrorNote>{create.error}</ErrorNote>
                <Button type="submit" disabled={create.busy}>
                  {create.busy ? "Creating…" : "Create"}
                </Button>
              </form>
            )}
          </Card>
          <Card className={mode === "create" ? "opacity-60" : ""}>
            <h2 className="text-lg font-bold">Join existing teamspace</h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">Enter the team code your co-founder gave you.</p>
            {mode !== "join" ? (
              <Button variant="secondary" onClick={() => setMode("join")}>
                I have a team code
              </Button>
            ) : (
              <form onSubmit={doJoin} className="space-y-3">
                <Field label="Team code">
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    required
                    autoFocus
                    placeholder="ABCD-EFGH"
                    className="font-mono tracking-widest"
                  />
                </Field>
                <ErrorNote>{join.error}</ErrorNote>
                <Button type="submit" disabled={join.busy}>
                  {join.busy ? "Joining…" : "Join teamspace"}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
