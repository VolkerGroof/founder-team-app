"use client";

import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";
import type { Member, Team } from "@/lib/types";

export interface TeamCtx {
  team: Team;
  members: Member[];
  user: User;
  me: Member;
  nameOf: (userId: string | null | undefined) => string;
  reloadTeam: () => Promise<void>;
}

export const TeamContext = createContext<TeamCtx | null>(null);

export function useTeam(): TeamCtx {
  const ctx = useContext(TeamContext);
  if (!ctx) throw new Error("useTeam must be used inside a team layout");
  return ctx;
}
