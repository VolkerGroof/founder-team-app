import type { SkillTest } from "./types";

/** A peer review asks every co-founder to answer both parts of a test about you. */
export const TEST_PARTS = {
  player: ["member_attitude", "member_behavior"],
  leader: ["leader_attitude", "leader_skills"],
} as const satisfies Record<"player" | "leader", SkillTest["test"][]>;

export const TEST_NAMES: Record<SkillTest["test"], string> = {
  player: "Team Player Skills",
  leader: "Team Leader Skills",
  leader_attitude: "Leader Attitude",
  leader_skills: "Team Leader Skills",
  member_attitude: "Team Member Attitude",
  member_behavior: "Team Member Behavior",
};

export const partOf = (test: SkillTest["test"]) =>
  (TEST_PARTS.player as readonly string[]).includes(test) ? "player" : (TEST_PARTS.leader as readonly string[]).includes(test) ? "leader" : null;

export const PART_TITLES = { player: "Team Member Test", leader: "Team Leader Test" } as const;

/** Latest done peer answers per co-founder for one test (not my own) */
export function latestPeers(rows: SkillTest[], test: SkillTest["test"], me: string, nameOf: (id: string) => string) {
  const byReviewer = new Map<string, SkillTest>();
  for (const r of rows) {
    if (r.test !== test || r.status !== "done" || r.reviewer_id === me) continue;
    const prev = byReviewer.get(r.reviewer_id);
    if (!prev || (r.completed_at ?? "") > (prev.completed_at ?? "")) byReviewer.set(r.reviewer_id, r);
  }
  return [...byReviewer.values()].map((r) => ({ id: r.reviewer_id, name: nameOf(r.reviewer_id), answers: r.answers, date: r.completed_at ?? r.created_at }));
}

export type PeerAnswers = ReturnType<typeof latestPeers>[number];

/** Attitude first, then behavior / skills */
const ORDER: SkillTest["test"][] = ["member_attitude", "member_behavior", "leader_attitude", "leader_skills", "player", "leader"];
export const byPartOrder = (a: SkillTest, b: SkillTest) => ORDER.indexOf(a.test) - ORDER.indexOf(b.test);
