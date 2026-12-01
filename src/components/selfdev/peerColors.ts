"use client";

import { useTeam } from "@/components/TeamContext";

/** One fixed colour per co-founder in all peer review charts (checked for colour-blind separation). Blue stays "you".
 *  The values live in globals.css (--peer-1 … --peer-5), with lighter versions in the app's dark mode. */
export const PEER_COLORS = ["var(--peer-1)", "var(--peer-2)", "var(--peer-3)", "var(--peer-4)", "var(--peer-5)"];

/** Colour by co-founder name, in the order of the team members (the same in every chart) */
export function usePeerColor() {
  const { members, user } = useTeam();
  const others = members.filter((m) => m.user_id !== user.id);
  return (name: string) => {
    const i = others.findIndex((m) => m.display_name === name);
    return PEER_COLORS[(i < 0 ? 0 : i) % PEER_COLORS.length];
  };
}
