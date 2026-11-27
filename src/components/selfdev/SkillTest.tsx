"use client";

import { useState } from "react";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, cx, ErrorNote, InfoNote, useAction } from "@/components/ui";
import { SKILL_SCALE, SKILL_TESTS, SkillTestKey } from "@/lib/constants";
import { check, supabase } from "@/lib/supabase";
import type { ReflectionItem } from "@/lib/types";

/** The questionnaire: one statement per row, rated 1 (rarely) to 5 (always). */
export function SkillTestForm({
  test,
  subjectName,
  initial = {},
  submitLabel,
  onSubmit,
}: {
  test: SkillTestKey;
  /** Set for a peer review: the founder being reviewed */
  subjectName?: string;
  initial?: Record<string, number>;
  submitLabel: string;
  onSubmit: (answers: Record<string, number>) => Promise<void>;
}) {
  const t = SKILL_TESTS[test];
  const [answers, setAnswers] = useState<Record<string, number>>(initial);
  const { busy, error, run } = useAction();
  const complete = t.statements.every((s) => answers[s.key]);

  return (
    <div className="space-y-3">
      <InfoNote>
        These are placeholder statements for the alpha. The real {t.name} test will follow. Answer spontaneously: how is it really, not how
        it should be?
      </InfoNote>
      {t.statements.map((s, i) => (
        <Card key={s.key} className="!p-4">
          <div className="mb-3 font-semibold">
            <span className="mr-2 text-slate-400">{i + 1}.</span>
            {subjectName ? s.peer.split("{name}").join(subjectName) : s.self}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {SKILL_SCALE.map((o) => (
              <button
                key={o.value}
                onClick={() => setAnswers((a) => ({ ...a, [s.key]: o.value }))}
                className={cx(
                  "rounded-xl border-2 px-1 py-2 text-xs font-semibold transition sm:text-sm",
                  answers[s.key] === o.value ? "border-brand bg-brand text-white" : "border-line bg-white text-slate-600 hover:border-brand",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        </Card>
      ))}
      <ErrorNote>{error}</ErrorNote>
      <Button size="lg" disabled={!complete || busy} onClick={() => run(() => onSubmit(answers))}>
        {busy ? "Saving…" : submitLabel}
      </Button>
      {!complete && <p className="text-xs text-slate-400">Please rate every statement.</p>}
    </div>
  );
}

/** Scores per statement and the reflection items they suggest (weakest first). */
export function Propositions({
  test,
  scores,
  existing,
  onChosen,
}: {
  test: SkillTestKey;
  scores: Record<string, number>;
  existing: ReflectionItem[];
  onChosen: () => void;
}) {
  const { team, user } = useTeam();
  const t = SKILL_TESTS[test];
  const { error, run } = useAction();
  const [chosen, setChosen] = useState<string[]>([]);
  const ranked = [...t.statements].filter((s) => scores[s.key] != null).sort((a, b) => scores[a.key] - scores[b.key]);
  const has = (q: string) => existing.some((r) => r.active && r.question.trim().toLowerCase() === q.trim().toLowerCase()) || chosen.includes(q);

  return (
    <div className="space-y-3">
      {ranked.map((s, i) => {
        const score = scores[s.key];
        return (
          <Card key={s.key} className={cx("!p-4", i < 2 && "border-brand")}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm text-slate-500">{s.self}</div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-100">
                    <div className={cx("h-full rounded-full", score < 2.5 ? "bg-rose-400" : score < 3.5 ? "bg-amber-400" : "bg-emerald-400")} style={{ width: `${(score / 5) * 100}%` }} />
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{score.toFixed(1)} / 5</span>
                  {i < 2 && <Badge className="bg-brand-soft text-brand-dark">Suggested</Badge>}
                </div>
                <div className="mt-2 text-lg font-bold">“{s.proposition}”</div>
              </div>
              {has(s.proposition) ? (
                <Badge className="bg-emerald-100 text-emerald-800">✓ Chosen</Badge>
              ) : (
                <Button
                  size="sm"
                  variant={i < 2 ? "primary" : "secondary"}
                  onClick={() =>
                    run(async () => {
                      check(
                        await supabase()
                          .from("ft_reflection_items")
                          .insert({ team_id: team.id, user_id: user.id, question: s.proposition, source: t.source }),
                      );
                      setChosen((c) => [...c, s.proposition]);
                      onChosen();
                    })
                  }
                >
                  Choose
                </Button>
              )}
            </div>
          </Card>
        );
      })}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

/** Average answer per statement across several completed tests */
export function averageScores(answersList: Record<string, number>[]) {
  const sum: Record<string, number> = {};
  const n: Record<string, number> = {};
  for (const a of answersList)
    for (const [k, v] of Object.entries(a)) {
      sum[k] = (sum[k] ?? 0) + v;
      n[k] = (n[k] ?? 0) + 1;
    }
  const out: Record<string, number> = {};
  for (const k of Object.keys(sum)) out[k] = sum[k] / n[k];
  return out;
}
