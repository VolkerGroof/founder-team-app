"use client";

import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/**
 * The one-step sign-up stores the team name (create) or team code (join) in the user's metadata.
 * This finishes that step once the user has a session, right after sign-up, or after the email
 * confirmation on the first sign-in.
 */
export async function finishPendingTeam(
  user: User,
): Promise<{ teamId?: string; created?: boolean; error?: string; pendingCode?: string }> {
  const meta = user.user_metadata ?? {};
  const teamName = (meta.pending_team_name as string | undefined)?.trim();
  const code = (meta.pending_join_code as string | undefined)?.trim();
  const invite = (meta.pending_invite_code as string | undefined)?.trim();
  if (!teamName && !code) return {};
  const sb = supabase();
  const clear = () => sb.auth.updateUser({ data: { pending_team_name: null, pending_join_code: null, pending_invite_code: null } });
  if (teamName) {
    const { data, error } = await sb.rpc("ft_create_team", { p_name: teamName, p_invite_code: invite ?? null });
    if (error) {
      await clear();
      return { error: error.message };
    }
    await clear();
    return { teamId: data as string, created: true };
  }
  const { data, error } = await sb.rpc("ft_join_team", { p_code: code });
  await clear();
  if (error) return { error: error.message, pendingCode: code };
  return { teamId: data as string };
}
