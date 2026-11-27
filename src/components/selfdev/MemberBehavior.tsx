"use client";

import { useState } from "react";
import { Button, Modal } from "@/components/ui";
import { BEHAVIOR_GAMES, BEHAVIOR_QUESTIONS, behaviorScores } from "@/lib/memberBehavior";
import type { ReflectionItem } from "@/lib/types";
import { MiniHistory, PeerTestHistory, ReflectionPicker, rowHistory, ScaleItem, ScoreTrack, TestHistory } from "./LeaderSkills";

const gameName = (g: string) => BEHAVIOR_GAMES.find((x) => x.key === g)!.name;

export const BEHAVIOR_ITEMS: ScaleItem[] = BEHAVIOR_QUESTIONS.map((q, i) => ({
  key: q.key,
  badge: `Question ${i + 1}`,
  group: gameName(q.game),
  question: q.question,
}));


/** One row per game with the score from -2 to +2 and its reflection items */
export function BehaviorScoreCard({
  answers,
  peers = [],
  history = [],
  peerHistory = [],
  existing,
  onChosen,
}: {
  answers: Record<string, number>;
  /** My own done tests (for the time chart) */
  history?: TestHistory;
  /** All peer reviews (for the time chart) */
  peerHistory?: PeerTestHistory;
  /** Latest peer review per co-founder */
  peers?: { name: string; answers: Record<string, number> }[];
  existing: ReflectionItem[];
  onChosen: () => void;
}) {
  const [open, setOpen] = useState<(typeof BEHAVIOR_GAMES)[number] | null>(null);
  const scores = behaviorScores(answers);

  return (
    <>
      <div className="divide-y divide-line rounded-2xl border border-line">
        {BEHAVIOR_GAMES.map((g) => {
          const v = scores[g.key];
          const active = existing.filter((r) => r.active && g.reflections.some((x) => x.question.toLowerCase() === r.question.trim().toLowerCase())).length;
          return (
            <div key={g.key} className="grid gap-x-5 gap-y-3 p-4 md:grid-cols-[220px_minmax(140px,1fr)_auto] md:items-center xl:grid-cols-[minmax(220px,1fr)_220px_170px_auto]">
              <div className="min-w-0 md:col-span-3 xl:col-span-1">
                <div className="font-bold">{g.name}</div>
                <div className="text-sm text-slate-500">{g.explanation}</div>
              </div>
              <ScoreTrack value={v} peers={peers.map((p) => ({ name: p.name, value: behaviorScores(p.answers)[g.key] }))} />
              <MiniHistory {...rowHistory(history, peerHistory, (a) => behaviorScores(a)[g.key])} />
              <div className="flex flex-col items-start gap-1 md:items-end">
                <Button size="sm" onClick={() => setOpen(g)}>
                  Choose reflection item
                </Button>
                {active > 0 && <span className="text-xs font-semibold text-emerald-700">✓ {active} active</span>}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""} wide>
        {open && (
          <ReflectionPicker
            items={open.reflections.map((r) => ({ title: r.title, question: r.question, goal: r.title }))}
            source="team_play"
            existing={existing}
            onChosen={onChosen}
            onDone={() => setOpen(null)}
          />
        )}
      </Modal>
    </>
  );
}
