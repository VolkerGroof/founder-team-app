"use client";

import { useState } from "react";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, cx, ErrorNote, Modal, useAction } from "@/components/ui";
import { answerLabel, LEADER_SKILLS, LeaderSkill, SKILL_ANSWERS, SKILL_GAMES, skillsOfGame } from "@/lib/leaderSkills";
import { fmtDate } from "@/lib/dates";
import { check, supabase } from "@/lib/supabase";
import type { ReflectionItem } from "@/lib/types";
import { usePeerColor } from "./peerColors";

const gameName = (g: LeaderSkill["game"]) => SKILL_GAMES.find((x) => x.key === g)!.name;

/* ------------------------------------------------------------------ The test, question by question */

export interface ScaleItem {
  key: string;
  /** Small label above the question, e.g. "1.1 · Energizer" */
  badge: string;
  /** Shown next to the progress, e.g. "Mission Game" */
  group: string;
  question: string;
}

const LEADER_ITEMS: ScaleItem[] = LEADER_SKILLS.map((s) => ({
  key: s.key,
  badge: `${s.number} · ${s.name}`,
  group: gameName(s.game),
  question: s.question,
}));

/** One question at a time, answered from "Not at all" (-2) to "Totally yes" (+2) */
export function SkillsTestForm({
  items = LEADER_ITEMS,
  submitLabel = "See my result",
  onSubmit,
}: {
  items?: ScaleItem[];
  submitLabel?: string;
  onSubmit: (answers: Record<string, number>) => Promise<void>;
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const { busy, error, run } = useAction();
  const total = items.length;
  const s = items[index];
  const isLast = index === total - 1;
  const answered = typeof answers[s.key] === "number";

  function pick(value: number) {
    setAnswers((a) => ({ ...a, [s.key]: value }));
    if (!isLast) setTimeout(() => setIndex((i) => Math.min(i + 1, total - 1)), 250);
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex justify-between text-sm font-semibold text-slate-500">
          <span>
            Question {index + 1} of {total}
          </span>
          <span>{s.group}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${((index + (answered ? 1 : 0)) / total) * 100}%` }} />
        </div>
      </div>

      <Card key={s.key}>
        <Badge>
          {s.badge}
        </Badge>
        <h2 className="mb-5 mt-3 text-2xl font-extrabold">{s.question}</h2>
        <div className="grid gap-2 sm:grid-cols-5">
          {SKILL_ANSWERS.map((a) => (
            <button
              key={a.value}
              onClick={() => pick(a.value)}
              className={cx(
                "rounded-xl border-2 px-2 py-3 text-center text-sm font-semibold transition",
                answers[s.key] === a.value ? "border-brand bg-brand text-white" : "border-line bg-white text-slate-700 hover:border-brand",
              )}
            >
              {a.label}
            </button>
          ))}
        </div>
      </Card>

      <ErrorNote>{error}</ErrorNote>
      <div className="flex justify-between gap-2">
        <Button variant="ghost" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0 || busy}>
          ← Previous question
        </Button>
        {isLast ? (
          <Button size="lg" disabled={!items.every((x) => typeof answers[x.key] === "number") || busy} onClick={() => run(() => onSubmit(answers))}>
            {busy ? "Saving…" : submitLabel}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setIndex((i) => i + 1)} disabled={!answered}>
            Next question →
          </Button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Score bar from -2 to +2, centred on 0 */

export function ScoreBar({ value, peer }: { value: number; peer?: boolean }) {
  const pct = (Math.abs(value) / 2) * 50;
  return (
    <div className={cx("relative w-full rounded-full bg-slate-100", peer ? "h-1.5" : "h-3")} title={`${value > 0 ? "+" : ""}${value} · ${answerLabel(value)}`}>
      <div className="absolute inset-y-0 left-1/2 w-px bg-slate-300" />
      {value !== 0 ? (
        <div
          className={cx("absolute inset-y-0 rounded-full", peer ? "bg-violet-500" : value > 0 ? "bg-emerald-500" : "bg-rose-400")}
          style={value > 0 ? { left: "50%", width: `${pct}%` } : { right: "50%", width: `${pct}%` }}
        />
      ) : (
        <div className="absolute inset-y-0 left-1/2 w-2 -translate-x-1/2 rounded-full bg-slate-400" />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Score card: grouped by game, one row per skill */

const signed = (v: number) => `${v > 0 ? "+" : ""}${Number.isInteger(v) ? v : v.toFixed(1)}`;

/** One scale from -2 to +2: my own result as a bar from 0 plus a marker, each co-founder as a named purple marker on the same scale */
export function ScoreTrack({ value, peers = [] }: { value: number | null; peers?: { name: string; value: number | null }[] }) {
  const colorOf = usePeerColor();
  const pos = (v: number) => `${((v + 2) / 4) * 100}%`;
  const shown = peers.filter((p) => p.value != null) as { name: string; value: number }[];
  // Stack names of co-founders that sit on (almost) the same spot
  const rowOf = shown.map((p, i) => shown.slice(0, i).filter((q) => Math.abs(q.value - p.value) < 0.6).length);
  const rows = shown.length ? Math.max(...rowOf) + 1 : 0;
  const label = value != null ? `${signed(value)}${Number.isInteger(value) ? ` · ${answerLabel(value)}` : ""}` : "–";

  return (
    <div>
      {/* names of the co-founders above the scale */}
      <div className="relative" style={{ height: rows * 14 }}>
        {shown.map((p, i) => (
          <span
            key={p.name}
            className="absolute -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold leading-none"
            style={{ left: `clamp(16px, ${pos(p.value)}, calc(100% - 16px))`, bottom: rowOf[i] * 14, color: colorOf(p.name) }}
            title={`${p.name} about you: ${signed(p.value)}`}
          >
            {p.name.split(" ")[0]}
          </span>
        ))}
      </div>
      <div className="relative mt-1 h-4">
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-slate-100" />
        {[-2, -1, 0, 1, 2].map((t) => (
          <div key={t} className={cx("absolute top-1/2 w-px -translate-y-1/2", t === 0 ? "h-4 bg-slate-300" : "h-2 bg-slate-200")} style={{ left: pos(t) }} />
        ))}
        {value != null && value !== 0 && (
          <div
            className={cx("absolute top-1/2 h-2 -translate-y-1/2 rounded-full", value > 0 ? "bg-emerald-500" : "bg-rose-400")}
            style={value > 0 ? { left: "50%", width: `${(value / 4) * 100}%` } : { right: "50%", width: `${(-value / 4) * 100}%` }}
          />
        )}
        {shown.map((p) => (
          <div
            key={p.name}
            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-white"
            style={{ left: pos(p.value), borderColor: colorOf(p.name) }}
            title={`${p.name} about you: ${signed(p.value)}`}
          />
        ))}
        {value != null && (
          <div
            className={cx(
              "absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow",
              value > 0 ? "bg-emerald-500" : value < 0 ? "bg-rose-400" : "bg-slate-400",
            )}
            style={{ left: pos(value) }}
            title={`You: ${label}`}
          />
        )}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
        <span>−2</span>
        <span className="font-semibold text-slate-500">{value != null ? `You ${label}` : "–"}</span>
        <span>+2</span>
      </div>
    </div>
  );
}

export type HistoryPoint = { date: string; value: number };

const shortDate = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export type PeerHistory = { name: string; points: HistoryPoint[] };

/** Small time chart for one row: my own results as a line, each co-founder as a dashed purple line */
export function MiniHistory({ own, peers = [] }: { own: HistoryPoint[]; peers?: PeerHistory[] }) {
  const colorOf = usePeerColor();
  const all = [...own, ...peers.flatMap((p) => p.points)];
  if (all.length === 0) return <div className="hidden h-[70px] md:block" />;
  const W = 190;
  const H = 70;
  const pad = { l: 20, r: 6, t: 6, b: 16 };
  const times = all.map((p) => new Date(p.date).getTime());
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const x = (p: HistoryPoint) => (t1 === t0 ? pad.l + (W - pad.l - pad.r) / 2 : pad.l + ((new Date(p.date).getTime() - t0) / (t1 - t0)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + ((2 - v) / 4) * (H - pad.t - pad.b);
  const line = (pts: HistoryPoint[]) => pts.map((p, i) => `${i ? "L" : "M"}${x(p).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const sorted = (pts: HistoryPoint[]) => [...pts].sort((a, b) => a.date.localeCompare(b.date));
  const ownS = sorted(own);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[70px] w-full" role="img" aria-label="Development over time">
      {[2, 0, -2].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke={v === 0 ? "var(--color-slate-300)" : "var(--color-slate-100)"} strokeWidth={1} />
          <text x={pad.l - 4} y={y(v) + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-semibold">
            {v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0"}
          </text>
        </g>
      ))}
      {t1 === t0 ? (
        <text x={pad.l + (W - pad.l - pad.r) / 2} y={H - 3} textAnchor="middle" className="fill-slate-400 text-[9px]">
          {shortDate(t0)}
        </text>
      ) : (
        <>
          <text x={pad.l} y={H - 3} textAnchor="start" className="fill-slate-400 text-[9px]">
            {shortDate(t0)}
          </text>
          <text x={W - pad.r} y={H - 3} textAnchor="end" className="fill-slate-400 text-[9px]">
            {shortDate(t1)}
          </text>
        </>
      )}
      {peers.map((pl) => {
        const pts = sorted(pl.points);
        return (
          <g key={pl.name}>
            {pts.length > 1 && <path d={line(pts)} fill="none" stroke={colorOf(pl.name)} strokeOpacity={0.7} strokeWidth={1.5} strokeDasharray="3 3" />}
            {pts.map((p, i) => (
              <circle key={i} cx={x(p)} cy={y(p.value)} r={3} fill="var(--surface)" stroke={colorOf(pl.name)} strokeWidth={1.5}>
                <title>{`${pl.name} about you · ${fmtDate(p.date)} · ${p.value > 0 ? "+" : ""}${p.value}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
      {ownS.length > 1 && <path d={line(ownS)} fill="none" stroke="var(--color-brand)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
      {ownS.map((p, i) => (
        <circle key={i} cx={x(p)} cy={y(p.value)} r={3.5} fill="var(--color-brand)" stroke="var(--surface)" strokeWidth={1.5}>
          <title>{`You · ${fmtDate(p.date)} · ${p.value > 0 ? "+" : ""}${Number.isInteger(p.value) ? p.value : p.value.toFixed(1)}`}</title>
        </circle>
      ))}
    </svg>
  );
}

/** Turn stored tests into the time series of one row */
export function rowHistory(
  history: { date: string; answers: Record<string, number> }[],
  peerHistory: { name: string; date: string; answers: Record<string, number> }[],
  valueOf: (answers: Record<string, number>) => number | null,
) {
  const own = history.flatMap((t) => {
    const v = valueOf(t.answers);
    return v == null ? [] : [{ date: t.date, value: v }];
  });
  const names = Array.from(new Set(peerHistory.map((p) => p.name)));
  const peers = names.map((name) => ({
    name,
    points: peerHistory
      .filter((p) => p.name === name)
      .flatMap((t) => {
        const v = valueOf(t.answers);
        return v == null ? [] : [{ date: t.date, value: v }];
      }),
  }));
  return { own, peers };
}

export type TestHistory = { date: string; answers: Record<string, number> }[];
export type PeerTestHistory = { name: string; date: string; answers: Record<string, number> }[];

export function SkillsScoreCard({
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
  const [open, setOpen] = useState<LeaderSkill | null>(null);
  const activeFor = (s: LeaderSkill) =>
    existing.filter((r) => r.active && s.reflections.some((q) => q.toLowerCase() === r.question.trim().toLowerCase())).length;

  return (
    <div className="space-y-6">
      {SKILL_GAMES.map((g) => (
        <div key={g.key}>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">{g.name}</div>
          <div className="divide-y divide-line rounded-2xl border border-line">
            {skillsOfGame(g.key).map((s) => {
              const v = answers[s.key];
              const n = activeFor(s);
              return (
                <div key={s.key} className="grid gap-x-5 gap-y-3 p-4 md:grid-cols-[220px_minmax(140px,1fr)_auto] md:items-center xl:grid-cols-[minmax(220px,1fr)_220px_170px_auto]">
                  <div className="min-w-0 md:col-span-3 xl:col-span-1">
                    <div className="font-bold">
                      <span className="mr-1 text-slate-400">{s.number}</span> {s.name}
                    </div>
                    <div className="text-sm text-slate-500">{s.explanation}</div>
                  </div>
                  <ScoreTrack
                    value={typeof v === "number" ? v : null}
                    peers={peers.map((p) => ({ name: p.name, value: typeof p.answers[s.key] === "number" ? p.answers[s.key] : null }))}
                  />
                  <MiniHistory {...rowHistory(history, peerHistory, (a) => (typeof a[s.key] === "number" ? a[s.key] : null))} />
                  <div className="flex flex-col items-start gap-1 md:items-end">
                    <Button size="sm" onClick={() => setOpen(s)}>
                      Choose reflection item
                    </Button>
                    {n > 0 && <span className="text-xs font-semibold text-emerald-700">✓ {n} active</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `${open.number} ${open.name}` : ""} wide>
        {open && (
          <ReflectionPicker
            intro={open.explanation}
            items={open.reflections.map((q) => ({ question: q, goal: `${open.name}: ${open.explanation}` }))}
            source="leader_play"
            existing={existing}
            onChosen={onChosen}
            onDone={() => setOpen(null)}
          />
        )}
      </Modal>
    </div>
  );
}

/** List of proposed reflection items with a "Choose" button each */
export function ReflectionPicker({
  intro,
  items,
  source,
  existing,
  onChosen,
  onDone,
}: {
  intro?: string;
  items: { question: string; goal: string; title?: string }[];
  source: ReflectionItem["source"];
  existing: ReflectionItem[];
  onChosen: () => void;
  onDone: () => void;
}) {
  const { team, user } = useTeam();
  const { error, run } = useAction();
  const [chosen, setChosen] = useState<string[]>([]);
  const has = (q: string) => chosen.includes(q) || existing.some((r) => r.active && r.question.trim().toLowerCase() === q.toLowerCase());

  return (
    <div className="space-y-3">
      <p className="text-slate-500">{intro ? `${intro} ` : ""}Choose one or more questions to reflect on in your daily journal run.</p>
      {items.map((it) => (
        <div key={it.question} className="flex items-start gap-3 rounded-xl border border-line p-3">
          <div className="min-w-0 flex-1">
            {it.title && <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{it.title}</div>}
            <div className="font-semibold">“{it.question}”</div>
          </div>
          {has(it.question) ? (
            <Badge className="bg-emerald-100 text-emerald-800">✓ Chosen</Badge>
          ) : (
            <Button
              size="sm"
              onClick={() =>
                run(async () => {
                  check(
                    await supabase()
                      .from("ft_reflection_items")
                      .insert({ team_id: team.id, user_id: user.id, question: it.question, goal: it.goal, source }),
                  );
                  setChosen((c) => [...c, it.question]);
                  onChosen();
                })
              }
            >
              Choose
            </Button>
          )}
        </div>
      ))}
      <ErrorNote>{error}</ErrorNote>
      <Button onClick={onDone}>Done</Button>
    </div>
  );
}
