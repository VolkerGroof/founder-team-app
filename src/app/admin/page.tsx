"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppThemeRoot } from "@/components/AppTheme";
import { Logo } from "@/components/AuthShell";
import { Badge, Button, Card, CopyButton, Empty, ErrorNote, Field, Input, Spinner, Tabs, useAction } from "@/components/ui";
import { fmtDateTime } from "@/lib/dates";
import { useLive, useUser } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";

interface BetaRequest {
  id: string;
  name: string;
  email: string;
  company: string;
  founders: number | null;
  message: string;
  status: "pending" | "approved" | "declined";
  invite_code: string | null;
  created_at: string;
  decided_at: string | null;
}
interface Invite {
  code: string;
  email: string;
  request_id: string | null;
  created_at: string;
  used_at: string | null;
  team_id: string | null;
}

type Filter = "pending" | "approved" | "declined";

function inviteText(name: string, code: string) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `Hi ${name.split(" ")[0] || "there"},

thank you for your interest in the Groof Founder Team App. You're in!

Create your teamspace here:
${origin}/signup?create=1&invite=${code}

Your personal invite code: ${code}
(It works once, for your teamspace. Your co-founders then join with the team code you find under Team & settings.)

Looking forward to your feedback,
Volker`;
}

function mailtoLink(email: string, name: string, code: string) {
  const p = new URLSearchParams({ subject: "Your invitation to the Groof Founder Team App beta", body: inviteText(name, code) });
  return `mailto:${email}?${p.toString().replace(/\+/g, "%20")}`;
}

export default function AdminPage() {
  const user = useUser();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("pending");
  const [manualEmail, setManualEmail] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualCompany, setManualCompany] = useState("");
  const [manualCode, setManualCode] = useState<string | null>(null);
  const act = useAction();

  useEffect(() => {
    if (user === null) router.replace("/login?next=/admin");
  }, [user, router]);

  const { data, reload } = useLive(
    async () => {
      if (!user) return null;
      const sb = supabase();
      const isAdmin = check(await sb.rpc("ft_is_admin")) as boolean;
      if (!isAdmin) return { isAdmin, requests: [] as BetaRequest[], invites: [] as Invite[] };
      const [requests, invites] = await Promise.all([
        sb.from("ft_beta_requests").select("*").order("created_at", { ascending: false }),
        sb.from("ft_invites").select("*").order("created_at", { ascending: false }),
      ]);
      return { isAdmin, requests: check(requests) as BetaRequest[], invites: check(invites) as Invite[] };
    },
    [user?.id],
  );

  if (!user || !data) return <Spinner />;
  if (!data.isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">No access</h1>
        <p className="mt-2 text-slate-500">This page is only for the Groof team.</p>
        <Link href="/teams" className="mt-6 inline-block font-semibold text-brand">
          Back to the app →
        </Link>
      </div>
    );
  }

  const list = data.requests.filter((r) => r.status === filter);
  const count = (s: Filter) => data.requests.filter((r) => r.status === s).length;
  const inviteFor = (code: string | null) => data.invites.find((i) => i.code === code);

  return (
    <div className="min-h-screen bg-canvas px-4 py-8">
      <AppThemeRoot />
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <Logo className="h-8" />
          <Link href="/teams" className="text-sm font-semibold text-slate-500 hover:text-ink">
            Back to the app →
          </Link>
        </div>
        <h1 className="text-3xl font-extrabold">Beta requests</h1>

        <Tabs<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: "pending", label: `Pending (${count("pending")})` },
            { value: "approved", label: `Approved (${count("approved")})` },
            { value: "declined", label: `Declined (${count("declined")})` },
          ]}
        />

        {list.length === 0 ? (
          <Empty>No {filter} requests.</Empty>
        ) : (
          <div className="space-y-3">
            {list.map((r) => {
              const invite = inviteFor(r.invite_code);
              return (
                <Card key={r.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-lg font-bold">
                        {r.name} {r.company && <span className="font-normal text-slate-500">· {r.company}</span>}
                      </div>
                      <div className="text-sm text-slate-500">
                        {r.email} · {r.founders ?? "?"} co-founders · {fmtDateTime(r.created_at)}
                      </div>
                      {r.message && <p className="mt-2 whitespace-pre-wrap text-slate-700">{r.message}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {r.status === "pending" && (
                        <>
                          <Button
                            variant="success"
                            disabled={act.busy}
                            onClick={() =>
                              act.run(async () => {
                                check(await supabase().rpc("ft_create_invite", { p_email: r.email, p_request: r.id }));
                                reload();
                              })
                            }
                          >
                            ✓ Approve
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={act.busy}
                            onClick={() =>
                              act.run(async () => {
                                check(await supabase().from("ft_beta_requests").update({ status: "declined", decided_at: new Date().toISOString() }).eq("id", r.id));
                                reload();
                              })
                            }
                          >
                            Decline
                          </Button>
                        </>
                      )}
                      {r.status === "declined" && (
                        <Button
                          variant="ghost"
                          onClick={() =>
                            act.run(async () => {
                              check(await supabase().from("ft_beta_requests").update({ status: "pending", decided_at: null }).eq("id", r.id));
                              reload();
                            })
                          }
                        >
                          Back to pending
                        </Button>
                      )}
                    </div>
                  </div>
                  {r.status === "approved" && r.invite_code && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
                      <span className="font-mono font-bold tracking-wider">{r.invite_code}</span>
                      {invite?.used_at ? (
                        <Badge className="bg-emerald-100 text-emerald-800">Used {fmtDateTime(invite.used_at)}</Badge>
                      ) : (
                        <Badge className="bg-amber-100 text-amber-800">Not used yet</Badge>
                      )}
                      <span className="ml-auto flex flex-wrap gap-2">
                        <a
                          href={mailtoLink(r.email, r.name, r.invite_code)}
                          className="inline-flex items-center rounded-xl bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark"
                        >
                          ✉ Send invitation
                        </a>
                        <CopyButton text={inviteText(r.name, r.invite_code)} label="Copy invitation text" />
                      </span>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        <Card>
          <h2 className="mb-1 text-lg font-bold">Invite someone directly</h2>
          <p className="mb-3 text-sm text-slate-500">Create an invite code without a request, e.g. for a team you met in person.</p>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Name">
              <Input value={manualName} onChange={(e) => setManualName(e.target.value)} />
            </Field>
            <Field label="Email">
              <Input type="email" value={manualEmail} onChange={(e) => setManualEmail(e.target.value)} />
            </Field>
            <Field label="Company Name">
              <Input value={manualCompany} onChange={(e) => setManualCompany(e.target.value)} />
            </Field>
            <Button
              disabled={act.busy || !manualEmail.includes("@") || !manualCompany.trim()}
              onClick={() =>
                act.run(async () => {
                  const code = check(await supabase().rpc("ft_create_invite", { p_email: manualEmail.trim(), p_team_name: manualCompany.trim() })) as string;
                  setManualCode(code);
                  reload();
                })
              }
            >
              Create invite code
            </Button>
          </div>
          {manualCode && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
              <span className="font-mono font-bold tracking-wider">{manualCode}</span>
              <span className="ml-auto flex flex-wrap gap-2">
                <a
                  href={mailtoLink(manualEmail, manualName, manualCode)}
                  className="inline-flex items-center rounded-xl bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-dark"
                >
                  ✉ Send invitation
                </a>
                <CopyButton text={inviteText(manualName, manualCode)} label="Copy invitation text" />
              </span>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">All invite codes ({data.invites.length})</h2>
          {data.invites.length === 0 ? (
            <Empty>No invite codes yet.</Empty>
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto text-sm">
              {data.invites.map((i) => (
                <li key={i.code} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="font-mono font-bold">{i.code}</span>
                  <span className="text-slate-500">{i.email}</span>
                  <span className="ml-auto">
                    {i.used_at ? <Badge className="bg-emerald-100 text-emerald-800">Used</Badge> : <Badge>Open</Badge>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <ErrorNote>{act.error}</ErrorNote>
      </div>
    </div>
  );
}
