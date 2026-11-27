"use client";

import { useTeam } from "@/components/TeamContext";

/** One fixed colour per co-founder in all peer review charts (checked for colour-blind separation). Blue stays "you". */
export const PEER_COLORS = ["#7c3aed", "#ea580c", "#0d9488", "#c026d3", "#a16207"];

/** Colour by co-founder name, in the order of the team members (the same in every chart) */
export function usePeerColor() {
  const { members, user } = useTeam();
  const others = members.filter((m) => m.user_id !== user.id);
  return (name: string) => {
    const i = others.findIndex((m) => m.display_name === name);
    return PEER_COLORS[(i < 0 ? 0 : i) % PEER_COLORS.length];
  };
}
