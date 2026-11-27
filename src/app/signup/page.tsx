"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button, ErrorNote, Field, InfoNote, Input, Tabs, useAction } from "@/components/ui";
import { ensureProfile } from "@/lib/hooks";
import { finishPendingTeam } from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";

type Mode = "create" | "join";

export default function SignupPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("create");
  const [teamName, setTeamName] = useState("");
  const [invite, setInvite] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const { busy, error, run, setError } = useAction();

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("join")) setMode("join");
    if (p.get("invite")) setInvite(p.get("invite")!.toUpperCase());
  }, []);

  // Look up the invite: the company name from the beta request becomes the team name
  const [inviteInfo, setInviteInfo] = useState<{ valid: boolean; team_name: string } | null>(null);
  useEffect(() => {
    const c = invite.trim().toUpperCase();
    if (!/^BETA-[A-Z0-9]{6}$/.test(c)) {
      setInviteInfo(null);
      return;
    }
    let alive = true;
    supabase()
      .rpc("ft_invite_info", { p_code: c })
      .then(({ data }) => {
        const row = (data as { valid: boolean; team_name: string }[] | null)?.[0];
        if (!alive) return;
        setInviteInfo(row ?? { valid: false, team_name: "" });
        if (row?.valid && row.team_name) setTeamName(row.team_name);
      });
    return () => {
      alive = false;
    };
  }, [invite]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Please use at least 8 characters for your password.");
    await run(async () => {
      const sb = supabase();
      if (mode === "create") {
        // Check the invite code first, so no account is created with a wrong code
        const { data: valid } = await sb.rpc("ft_check_invite", { p_code: invite });
        if (!valid) throw new Error("This invite code is not valid or has already been used. Request beta access on the start page.");
      }
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: name.trim(),
            pending_team_name: mode === "create" ? teamName.trim() : null,
            pending_join_code: mode === "join" ? code.trim().toUpperCase() : null,
            pending_invite_code: mode === "create" ? invite.trim().toUpperCase() : null,
          },
          emailRedirectTo: `${window.location.origin}/teams`,
        },
      });
      if (error && /already registered|already exists/i.test(error.message)) {
        // The email already has an account in this Supabase project (e.g. from another Groof app):
        // sign in with the entered password and create / join the teamspace directly.
        const { data: signIn, error: signInError } = await sb.auth.signInWithPassword({ email, password });
        if (signInError || !signIn.user) {
          throw new Error(
            "This email already has a Groof account (maybe from another Groof app). Please enter that account's password, or reset it via \"Forgot your password?\" on the sign-in page.",
          );
        }
        const u = signIn.user;
        // An existing account keeps its name and picture; only a brand-new profile gets the name from this form
        const { data: existing } = await sb.from("ft_profiles").select("id, display_name").eq("id", u.id).maybeSingle();
        if (!existing) await sb.from("ft_profiles").insert({ id: u.id, display_name: name.trim() });
        else if (!existing.display_name) await sb.from("ft_profiles").update({ display_name: name.trim() }).eq("id", u.id);
        if (mode === "create") {
          const { data: teamId, error: e2 } = await sb.rpc("ft_create_team", { p_name: teamName.trim(), p_invite_code: invite.trim().toUpperCase() });
          if (e2) throw e2;
          router.replace(`/t/${teamId}/settings?welcome=1`);
        } else {
          const { data: teamId, error: e2 } = await sb.rpc("ft_join_team", { p_code: code.trim().toUpperCase() });
          if (e2) throw e2;
          router.replace(`/t/${teamId}`);
        }
        return;
      }
      if (error) throw error;
      if (!data.session || !data.user) {
        setSent(true);
        return;
      }
      await ensureProfile(data.user);
      const res = await finishPendingTeam(data.user);
      if (res.teamId) router.replace(res.created ? `/t/${res.teamId}/settings?welcome=1` : `/t/${res.teamId}`);
      else router.replace(`/teams${res.pendingCode ? "?join=1" : ""}`);
    });
  }

  if (sent) {
    return (
      <AuthShell title="Check your inbox" subtitle="One more step.">
        <InfoNote>
          We sent a confirmation link to <b>{email}</b>. Click it to activate your account.{" "}
          {mode === "create" ? `Your teamspace "${teamName.trim()}" is created` : "You join the teamspace"} as soon as you sign in.
        </InfoNote>
        <Link href="/login" className="mt-6 block text-center font-semibold text-brand">
          Go to sign in →
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={mode === "join" ? "Join existing teamspace" : "Start a teamspace"}
      subtitle={
        mode === "join"
          ? "Enter the team code your co-founder gave you and create your account."
          : "Name your teamspace and create your account. Then invite your co-founders."
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand">
            Sign in
          </Link>
        </>
      }
    >
      <div className="mb-5">
        <Tabs<Mode>
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError(null);
          }}
          options={[
            { value: "create", label: "Start a teamspace" },
            { value: "join", label: "Join existing teamspace" },
          ]}
        />
      </div>
      <form onSubmit={submit} className="space-y-4">
        {mode === "create" ? (
          <>
            <Field label="Invite code" hint="(from your beta invitation)">
              <Input
                value={invite}
                onChange={(e) => setInvite(e.target.value.toUpperCase())}
                required
                placeholder="BETA-XXXXXX"
                className="font-mono tracking-widest"
              />
            </Field>
            {inviteInfo?.valid && inviteInfo.team_name ? (
              <div className="rounded-xl bg-brand-soft px-4 py-3 text-sm">
                <span className="text-slate-500">Your teamspace: </span>
                <b className="text-ink">{inviteInfo.team_name}</b>
              </div>
            ) : (
              <>
                {inviteInfo && !inviteInfo.valid && (
                  <p className="-mt-2 text-sm text-rose-600">This invite code is not valid or has already been used.</p>
                )}
                <Field label="Team name">
                  <Input value={teamName} onChange={(e) => setTeamName(e.target.value)} required placeholder="e.g. your company name" />
                </Field>
              </>
            )}
            <p className="-mt-2 text-xs text-slate-400">
              No invite code yet?{" "}
              <Link href="/#request" className="font-semibold text-brand">
                Request beta access
              </Link>
            </p>
          </>
        ) : (
          <Field label="Team code">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
              placeholder="ABCD-EFGH"
              className="font-mono tracking-widest"
            />
          </Field>
        )}
        <Field label="Your name">
          <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Alex" autoComplete="name" />
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </Field>
        <Field label="Password" hint="(min. 8 characters)">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" disabled={busy} className="w-full" size="lg">
          {busy ? "One moment…" : mode === "create" ? "Create teamspace" : "Join teamspace"}
        </Button>
      </form>
    </AuthShell>
  );
}
