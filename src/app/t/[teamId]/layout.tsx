"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppThemeRoot, AppThemeToggle } from "@/components/AppTheme";
import { Logo } from "@/components/AuthShell";
import { TeamContext, TeamCtx } from "@/components/TeamContext";
import { Avatar, cx, Spinner } from "@/components/ui";
import { ensureProfile, useUser } from "@/lib/hooks";
import { supabase } from "@/lib/supabase";
import type { Member, Team } from "@/lib/types";

const NAV = [
  { href: "", label: "Home", icon: "⌂" },
  { href: "/journal", label: "Journal", icon: "✎" },
  { href: "/playbooks", label: "Playbook", icon: "❖" },
  { href: "/selfdev", label: "Self-development", icon: "✧" },
  { href: "/sessions", label: "Sessions", icon: "◎" },
  { href: "/calendar", label: "Team Schedule", icon: "▦" },
];

export default function TeamLayout({ children }: { children: React.ReactNode }) {
  const { teamId } = useParams<{ teamId: string }>();
  const user = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const [team, setTeam] = useState<Team | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);

  const load = useCallback(async () => {
    const sb = supabase();
    const { data: t } = await sb.from("ft_teams").select("*").eq("id", teamId).maybeSingle();
    if (!t) {
      router.replace("/teams?choose=1");
      return;
    }
    const { data: m } = await sb.from("ft_team_members").select("user_id, joined_at").eq("team_id", teamId).order("joined_at");
    const ids = (m ?? []).map((r) => r.user_id);
    const { data: profiles } = await sb.from("ft_profiles").select("*").in("id", ids);
    const profileMap = new Map((profiles ?? []).map((p) => [p.id as string, p as { display_name: string; avatar_url?: string | null }]));
    setMembers(
      (m ?? []).map((r) => ({
        user_id: r.user_id,
        joined_at: r.joined_at,
        display_name: profileMap.get(r.user_id)?.display_name || "Founder",
        avatar_url: profileMap.get(r.user_id)?.avatar_url ?? null,
      })),
    );
    setTeam(t as Team);
  }, [teamId, router]);

  // A browser holds only one login. If another account signs in (e.g. in a second tab), this tab must not keep
  // showing the old person's data, or changes would be saved to the wrong account. So reload it for the new account.
  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!user) return;
    if (loadedFor.current && loadedFor.current !== user.id) {
      window.location.href = "/teams";
      return;
    }
    loadedFor.current = user.id;
  }, [user]);

  useEffect(() => {
    if (user === null) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    if (!user) return;
    ensureProfile(user).then(load);
  }, [user, load, router]);

  // Keep the member list fresh when someone joins
  useEffect(() => {
    if (!user) return;
    const sb = supabase();
    const ch = sb
      .channel(`members-${teamId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "ft_team_members" }, () => load())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [user, teamId, load]);

  useEffect(() => setMenuOpen(false), [pathname]);

  const ctx = useMemo<TeamCtx | null>(() => {
    if (!team || !user) return null;
    const me = members.find((m) => m.user_id === user.id) ?? { user_id: user.id, display_name: "Me", joined_at: "" };
    return {
      team,
      members,
      user,
      me,
      nameOf: (id) => (id ? members.find((m) => m.user_id === id)?.display_name ?? "Former member" : "Team"),
      reloadTeam: load,
    };
  }, [team, members, user, load]);

  if (!ctx) return <Spinner />;

  const base = `/t/${teamId}`;
  const isActive = (href: string) => (href === "" ? pathname === base : pathname.startsWith(base + href));

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={base + n.href}
          className={cx(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
            isActive(n.href) ? "bg-brand-soft text-brand-dark" : "text-slate-600 hover:bg-slate-100",
          )}
        >
          <span className="w-5 text-center text-base">{n.icon}</span>
          {n.label}
        </Link>
      ))}
    </nav>
  );

  const footer = (
    <div className="flex items-center gap-1 border-t border-line pt-4">
      <Link
        href={`${base}/settings`}
        className={cx(
          "flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold",
          isActive("/settings") ? "bg-brand-soft text-brand-dark" : "text-slate-600 hover:bg-slate-100",
        )}
      >
        <Avatar name={ctx.me.display_name} userId={ctx.me.user_id} size={8} />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{ctx.me.display_name}</span>
          <span className="block truncate text-xs font-normal text-slate-400">Team & settings</span>
        </span>
      </Link>
      <AppThemeToggle />
    </div>
  );

  return (
    <TeamContext.Provider value={ctx}>
      <AppThemeRoot />
      <div className="min-h-screen lg:flex">
        {/* Sidebar desktop */}
        <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col justify-between border-r border-line bg-white p-4 lg:flex">
          <div>
            <Link href={base} className="mb-6 block px-3 pt-2">
              <Logo className="h-8" />
              <div className="mt-2 truncate text-xs font-bold uppercase tracking-widest text-slate-400">{team!.name}</div>
            </Link>
            {nav}
          </div>
          {footer}
        </aside>

        {/* Top bar mobile */}
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:hidden">
          <Link href={base} className="flex items-center gap-3">
            <Logo className="h-7" />
            <span className="hidden truncate text-xs font-bold uppercase tracking-widest text-slate-400 sm:inline">{team!.name}</span>
          </Link>
          <button onClick={() => setMenuOpen((o) => !o)} className="rounded-lg px-3 py-1 text-2xl text-slate-600" aria-label="Menu">
            ☰
          </button>
        </header>
        {menuOpen && (
          <div className="fixed inset-x-0 top-[57px] z-40 border-b border-line bg-white p-4 shadow-lg lg:hidden">
            {nav}
            <div className="mt-3">{footer}</div>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </TeamContext.Provider>
  );
}
