"use client";

import { check, supabase } from "./supabase";
import type { ItemSituation, JournalEntry, PlaybookItem, ReflectionItem, Session } from "./types";

export async function loadItems(teamId: string): Promise<PlaybookItem[]> {
  return check(await supabase().from("ft_playbook_items").select("*").eq("team_id", teamId).order("created_at")) as PlaybookItem[];
}

export interface PlaybookData {
  items: PlaybookItem[];
  /** item id → user ids who accepted the current text */
  accepted: Record<string, string[]>;
  situations: ItemSituation[];
  /** situation id → user ids who accepted */
  situationAccepted: Record<string, string[]>;
}

export async function loadPlaybook(teamId: string): Promise<PlaybookData> {
  const sb = supabase();
  const [items, acc, sits, sitAcc] = await Promise.all([
    sb.from("ft_playbook_items").select("*").eq("team_id", teamId).order("created_at"),
    sb.from("ft_item_acceptances").select("item_id, user_id").eq("team_id", teamId),
    sb.from("ft_item_situations").select("*").eq("team_id", teamId).order("created_at"),
    sb.from("ft_situation_acceptances").select("situation_id, user_id").eq("team_id", teamId),
  ]);
  const accepted: Record<string, string[]> = {};
  for (const a of check(acc) as { item_id: string; user_id: string }[]) (accepted[a.item_id] ??= []).push(a.user_id);
  const situationAccepted: Record<string, string[]> = {};
  for (const a of check(sitAcc) as { situation_id: string; user_id: string }[]) (situationAccepted[a.situation_id] ??= []).push(a.user_id);
  return {
    items: check(items) as PlaybookItem[],
    accepted,
    situations: check(sits) as ItemSituation[],
    situationAccepted,
  };
}

export const PLAYBOOK_TABLES = ["ft_playbook_items", "ft_item_acceptances", "ft_item_situations", "ft_situation_acceptances"];

/** True when every current founder has accepted */
export function allAccepted(acceptedBy: string[] | undefined, memberIds: string[]) {
  return memberIds.every((id) => acceptedBy?.includes(id));
}

/** Agreements that appear in the daily journal run: active, experiment, accepted by every founder. */
export async function loadExperiments(teamId: string): Promise<PlaybookItem[]> {
  const sb = supabase();
  const [pb, members] = await Promise.all([loadPlaybook(teamId), sb.from("ft_team_members").select("user_id").eq("team_id", teamId)]);
  const ids = (check(members) as { user_id: string }[]).map((m) => m.user_id);
  return pb.items.filter((i) => i.active && i.status === "experiment" && allAccepted(pb.accepted[i.id], ids));
}

export async function loadReflectionItems(teamId: string, userId: string): Promise<ReflectionItem[]> {
  return check(
    await supabase().from("ft_reflection_items").select("*").eq("team_id", teamId).eq("user_id", userId).order("created_at"),
  ) as ReflectionItem[];
}

export async function loadMyEntries(teamId: string, userId: string, from?: string, to?: string): Promise<JournalEntry[]> {
  let q = supabase().from("ft_journal_entries").select("*").eq("team_id", teamId).eq("user_id", userId);
  if (from) q = q.gte("entry_date", from);
  if (to) q = q.lte("entry_date", to);
  return check(await q.order("entry_date").order("created_at")) as JournalEntry[];
}

export async function loadSessions(teamId: string): Promise<Session[]> {
  return check(await supabase().from("ft_sessions").select("*").eq("team_id", teamId).order("scheduled_at")) as Session[];
}

export async function patchState(sessionId: string, patch: Record<string, unknown>) {
  check(await supabase().rpc("ft_patch_session_state", { p_session: sessionId, p_patch: patch }));
}

export async function setSessionStatus(sessionId: string, status: "scheduled" | "live" | "done") {
  check(await supabase().from("ft_sessions").update({ status }).eq("id", sessionId));
}

export async function revealEntry(entryId: string, sessionId?: string) {
  check(
    await supabase()
      .from("ft_journal_entries")
      .update({ revealed_at: new Date().toISOString(), revealed_session_id: sessionId ?? null })
      .eq("id", entryId),
  );
}

export function entryText(e: JournalEntry): string {
  if (e.category === "tension") return [e.noticed, e.effect, e.wish].filter(Boolean).join(" · ");
  return e.body;
}
