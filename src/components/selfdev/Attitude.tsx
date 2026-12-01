"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, cx, Empty, ErrorNote, InfoNote, Modal, PageHeader, Spinner, useAction } from "@/components/ui";
import { AttitudeDef, attitudeScore, attitudeSpread, BANDS, Band, bandLabel, bandOf, levelOfScore, reflectionsFor } from "@/lib/attitude";
import { loadReflectionItems } from "@/lib/data";
import { latestPeers } from "@/lib/peerReviews";
import { fmtDate } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import { check, supabase } from "@/lib/supabase";
import type { ReflectionItem, SkillTest } from "@/lib/types";
import { usePeerColor } from "./peerColors";

/* ------------------------------------------------------------------ Level ladder (5 on top, 1 at the bottom) */

export function LevelLadder({
  def,
  score,
  peers = [],
}: {
  def: AttitudeDef;
  score?: number | null;
  /** Peer review scores, shown as name badges on their level */
  peers?: { name: string; score: number }[];
}) {
  const colorOf = usePeerColor();
  const current = score != null ? Math.min(5, Math.max(1, Math.round(score))) : null;
  return (
    <div className="space-y-2">
      {[...def.levels].reverse().map((l) => {
        const here = current === l.level;
        return (
          <div
            key={l.level}
            className={cx("flex flex-wrap items-center gap-3 rounded-2xl border-2 px-4 py-3 transition", here ? "border-brand bg-brand-soft" : "border-line bg-white")}
          >
            <span
              className={cx(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg font-extrabold",
                here ? "bg-brand text-white" : "bg-slate-100 text-slate-500",
              )}
            >
              {l.level}
            </span>
            <div className="min-w-[11rem] flex-1">
              <div className="font-bold">{l.name}</div>
              <div className="text-sm italic text-slate-500">“{l.quote}”</div>
            </div>
            <div className="ml-auto flex flex-wrap justify-end gap-1">
              {peers
                .filter((p) => Math.min(5, Math.max(1, Math.round(p.score))) === l.level)
                .map((p) => (
                  <span
                    key={p.name}
                    className="inline-flex items-center rounded-full border bg-white px-2 py-0.5 text-xs font-semibold"
                    style={{ color: colorOf(p.name), borderColor: colorOf(p.name) }}
                  >
                    {p.name}: {p.score.toFixed(1)}
                  </span>
                ))}
              {here && score != null && <Badge className="bg-brand text-white">You: {score.toFixed(1)}</Badge>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ History chart: score over time on the 1–5 scale.
   Your own tests form the line; peer reviews show as named dots. */

type Point = { date: string; score: number; name?: string };

export function AttitudeHistory({ def, points, peers = [] }: { def: AttitudeDef; points: Point[]; peers?: Point[] }) {
  const colorOf = usePeerColor();
  const [hover, setHover] = useState<{ p: Point; peer: boolean } | null>(null);
  if (points.length === 0 && peers.length === 0) return null;
  const W = 560;
  const H = 230;
  const pad = { l: 34, r: 24, t: 26, b: 30 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const times = [...points, ...peers].map((p) => new Date(p.date).getTime());
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const x = (p: Point) => (t1 === t0 ? pad.l + iw / 2 : pad.l + ((new Date(p.date).getTime() - t0) / (t1 - t0)) * iw);
  const y = (s: number) => pad.t + ((5 - s) / 4) * ih;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const first = [...points, ...peers].sort((a, b) => a.date.localeCompare(b.date))[0];
  // One line per co-founder, oldest review first
  const peerLines = Array.from(new Set(peers.map((p) => p.name ?? ""))).map((name) => ({
    name,
    points: peers.filter((p) => (p.name ?? "") === name).sort((a, b) => a.date.localeCompare(b.date)),
  }));
  const end = [...points, ...peers].sort((a, b) => b.date.localeCompare(a.date))[0];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Your ${def.name} scores over time`}>
        {[1, 2, 3, 4, 5].map((lv) => (
          <g key={lv}>
            <line x1={pad.l} x2={W - pad.r} y1={y(lv)} y2={y(lv)} stroke="var(--color-slate-200)" strokeWidth={1} />
            <text x={pad.l - 10} y={y(lv) + 4} textAnchor="end" className="fill-slate-400 text-[11px] font-semibold">
              {lv}
            </text>
          </g>
        ))}
        {points.length > 1 && <path d={path} fill="none" stroke="var(--color-brand)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
        {peerLines.map((line, li) => (
          <g key={line.name}>
            {line.points.length > 1 && (
              <path
                d={line.points.map((p, i) => `${i ? "L" : "M"}${x(p).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ")}
                fill="none"
                stroke={colorOf(line.name)}
                strokeOpacity={0.55}
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            )}
            {line.points.map((p, i) => (
              <g key={i} onMouseEnter={() => setHover({ p, peer: true })} onMouseLeave={() => setHover(null)}>
                <circle cx={x(p)} cy={y(p.score)} r={14} fill="transparent" />
                <circle cx={x(p)} cy={y(p.score)} r={hover?.p === p ? 6 : 4.5} fill="var(--surface)" stroke={colorOf(line.name)} strokeWidth={2} />
              </g>
            ))}
            {(() => {
              // Name at the latest review; stack labels that would overlap, keep them inside the chart
              const p = line.points[line.points.length - 1];
              const close = peerLines
                .slice(0, li)
                .map((l) => l.points[l.points.length - 1])
                .filter((q) => Math.abs(x(q) - x(p)) < 70 && Math.abs(y(q.score) - y(p.score)) < 16).length;
              const lx = Math.min(Math.max(x(p), pad.l + 30), W - pad.r - 30);
              return (
                <text x={lx} y={y(p.score) - 10 - close * 13} textAnchor="middle" fill={colorOf(line.name)} className="text-[11px] font-semibold">
                  {line.name.split(" ")[0]}
                </text>
              );
            })()}
          </g>
        ))}
        {points.map((p, i) => (
          <g key={i} onMouseEnter={() => setHover({ p, peer: false })} onMouseLeave={() => setHover(null)}>
            <circle cx={x(p)} cy={y(p.score)} r={14} fill="transparent" />
            <circle cx={x(p)} cy={y(p.score)} r={hover?.p === p ? 6 : 4.5} fill="var(--color-brand)" stroke="var(--surface)" strokeWidth={2} />
          </g>
        ))}
        {last && (
          <text x={x(last)} y={y(last.score) + 20} textAnchor="middle" className="fill-slate-700 text-[12px] font-bold">
            You {last.score.toFixed(1)}
          </text>
        )}
        {t1 !== t0 && (
          <>
            <text x={pad.l} y={H - 8} textAnchor="start" className="fill-slate-400 text-[11px]">
              {fmtDate(first.date)}
            </text>
            <text x={W - pad.r} y={H - 8} textAnchor="end" className="fill-slate-400 text-[11px]">
              {fmtDate(end.date)}
            </text>
          </>
        )}
      </svg>
      {peers.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-brand" /> You
          </span>
          <span className="flex items-center gap-1.5">
            Peer reviews:
          </span>
          {peerLines.map((l) => (
            <span key={l.name} className="flex items-center gap-1.5 font-semibold" style={{ color: colorOf(l.name) }}>
              <span className="h-2.5 w-2.5 rounded-full border-2 bg-white" style={{ borderColor: colorOf(l.name) }} />
              {l.name}
            </span>
          ))}
        </div>
      )}
      {hover && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg bg-[#0f2233] px-2 py-1 text-xs font-semibold text-white shadow"
          style={{ left: `${(x(hover.p) / W) * 100}%`, top: `${(y(hover.p.score) / H) * 100}%`, marginTop: -12 }}
        >
          {hover.peer ? `${hover.p.name} about you · ` : ""}
          {fmtDate(hover.p.date)} · {hover.p.score.toFixed(1)} · {levelOfScore(def, hover.p.score).name}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Spread: how many answers per level */

export function AttitudeSpread({ def, answers }: { def: AttitudeDef; answers: Record<string, number> }) {
  const spread = attitudeSpread(def, answers);
  const max = Math.max(1, ...spread.map((s) => s.count));
  return (
    <div className="space-y-1.5">
      {[...spread].reverse().map((s) => (
        <div key={s.level} className="flex items-center gap-2 text-sm">
          <span className="w-44 shrink-0 truncate text-slate-600" title={def.levels[s.level - 1].name}>
            {s.level} · {def.levels[s.level - 1].name}
          </span>
          <div className="h-3 flex-1 rounded-full bg-slate-100">
            {s.count > 0 && <div className="h-full rounded-full bg-brand" style={{ width: `${(s.count / max) * 100}%` }} />}
          </div>
          <span className="w-16 shrink-0 text-right text-xs font-semibold text-slate-500">
            {s.count} {s.count === 1 ? "answer" : "answers"}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ The test, question by question */

export function AttitudeTestForm({
  def,
  submitLabel = "See my result",
  onSubmit,
}: {
  def: AttitudeDef;
  submitLabel?: string;
  onSubmit: (answers: Record<string, number>) => Promise<void>;
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const { busy, error, run } = useAction();
  const total = def.questions.length;
  const q = def.questions[index];
  const isLast = index === total - 1;
  const complete = def.questions.every((x) => answers[x.key]);

  function pick(level: number) {
    setAnswers((s) => ({ ...s, [q.key]: level }));
    // Move on after a short moment, so the choice is visible
    if (!isLast) setTimeout(() => setIndex((i) => Math.min(i + 1, total - 1)), 250);
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 text-sm font-semibold text-slate-500">
          Question {index + 1} of {total}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${((index + (answers[q.key] ? 1 : 0)) / total) * 100}%` }} />
        </div>
      </div>

      <Card key={q.key}>
        <h2 className="mb-4 text-2xl font-extrabold">{q.text}</h2>
        <div className="space-y-2">
          {q.answers.map((a) => (
            <button
              key={a.level}
              onClick={() => pick(a.level)}
              className={cx(
                "block w-full rounded-xl border-2 px-4 py-3 text-left transition",
                answers[q.key] === a.level ? "border-brand bg-brand text-white" : "border-line bg-white text-slate-700 hover:border-brand",
              )}
            >
              {a.text}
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
          <Button size="lg" disabled={!complete || busy} onClick={() => run(() => onSubmit(answers))}>
            {busy ? "Saving…" : submitLabel}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setIndex((i) => i + 1)} disabled={!answers[q.key]}>
            Next question →
          </Button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Reflection items for the score */

export function AttitudeReflections({
  def,
  score,
  existing,
  onChosen,
}: {
  def: AttitudeDef;
  score: number;
  existing: ReflectionItem[];
  onChosen: () => void;
}) {
  const { team, user } = useTeam();
  const { error, run } = useAction();
  const [chosen, setChosen] = useState<string[]>([]);
  const [showOthers, setShowOthers] = useState(false);
  const band = bandOf(score);
  const has = (q: string) => chosen.includes(q) || existing.some((r) => r.active && r.question.trim().toLowerCase() === q.trim().toLowerCase());

  const list = (b: Band) => (
    <div className="space-y-2">
      {reflectionsFor(def, b).map((r) => (
        <Card key={r.question} className="!p-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-lg font-bold">“{r.question}”</div>
              {r.goal && (
                <div className="mt-1 text-sm text-slate-500">
                  <b className="text-slate-600">Goal:</b> {r.goal}
                </div>
              )}
            </div>
            {has(r.question) ? (
              <Badge className="bg-emerald-100 text-emerald-800">✓ Chosen</Badge>
            ) : (
              <Button
                size="sm"
                onClick={() =>
                  run(async () => {
                    check(
                      await supabase()
                        .from("ft_reflection_items")
                        .insert({ team_id: team.id, user_id: user.id, question: r.question, goal: r.goal, source: def.source }),
                    );
                    setChosen((c) => [...c, r.question]);
                    onChosen();
                  })
                }
              >
                Choose
              </Button>
            )}
          </div>
        </Card>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 text-sm font-semibold text-slate-500">For a score of {bandLabel(band)}</div>
        {list(band)}
      </div>
      <button className="text-sm font-semibold text-slate-500 hover:text-ink" onClick={() => setShowOthers((s) => !s)}>
        {showOthers ? "Hide" : "Show"} reflection items for the other levels
      </button>
      {showOthers &&
        BANDS.filter((b) => b !== band).map((b) => (
          <div key={b.min}>
            <div className="mb-2 text-sm font-semibold text-slate-500">For a score of {bandLabel(b)}</div>
            {list(b)}
          </div>
        ))}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

function ChooseModal({
  def,
  score,
  open,
  onClose,
  existing,
  onChosen,
  latest,
}: {
  def: AttitudeDef;
  score: number;
  open: boolean;
  onClose: () => void;
  existing: ReflectionItem[];
  onChosen: () => void;
  latest?: boolean;
}) {
  const hasGoals = def.reflections.some((r) => r.goal);
  return (
    <Modal open={open} onClose={onClose} title="Choose your reflection items" wide>
      <InfoNote className="mb-4">
        These questions fit your {latest ? `latest ${def.name} score (${score.toFixed(1)})` : "current level"}. Choose one or more to reflect on
        in your daily journal run.{hasGoals && " Each comes with a goal that tells you how to look at it."}
      </InfoNote>
      <AttitudeReflections def={def} score={score} existing={existing} onChosen={onChosen} />
      <Button className="mt-4" onClick={onClose}>
        Done
      </Button>
    </Modal>
  );
}

/* ------------------------------------------------------------------ Overview card on the Team Leader / Team Member Test page */

export function AttitudeSection({
  def,
  number,
  tests,
  peers = [],
  refs,
  reload,
}: {
  def: AttitudeDef;
  number: number;
  /** My own done tests of this kind, oldest first */
  tests: SkillTest[];
  /** Done peer reviews of this kind about me */
  peers?: SkillTest[];
  refs: ReflectionItem[];
  reload: () => void;
}) {
  const { team, user, nameOf } = useTeam();
  const [choosing, setChoosing] = useState(false);
  // Latest review per co-founder
  const latestPeerPoints = latestPeers(peers, def.key, user.id, nameOf)
    .map((p) => ({ name: p.name, score: attitudeScore(def, p.answers), date: p.date }))
    .filter((p): p is { name: string; score: number; date: string } => p.score != null);
  // Every peer review over time, for the chart
  const peerPoints = peers
    .filter((t) => t.status === "done")
    .map((t) => ({ date: t.completed_at ?? t.created_at, score: attitudeScore(def, t.answers), name: nameOf(t.reviewer_id) }))
    .filter((p): p is { date: string; score: number; name: string } => p.score != null);
  const base = `/t/${team.id}/selfdev/${def.route}/attitude`;
  const points = tests
    .map((t) => ({ id: t.id, date: t.completed_at ?? t.created_at, score: attitudeScore(def, t.answers) }))
    .filter((p): p is { id: string; date: string; score: number } => p.score != null);
  const latest = points[points.length - 1];

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-xl font-extrabold">
            {number} · {def.name}
          </h2>
          <p className="mt-1 text-slate-600">
            {def.intro} The test has {def.questions.length} questions about real situations; for each, choose the answer that is closest to
            what you actually do, not what you would like to do. Your result is the average level of your answers, a number between 1 and 5.
          </p>
        </div>
        <Link href={base} className="rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark">
          {latest ? "Take the test again" : "▶ Start the test"}
        </Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">The five levels</div>
          <LevelLadder def={def} score={latest?.score} peers={latestPeerPoints} />
        </div>
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Your scores</div>
          {latest || peerPoints.length ? (
            <>
              {!latest && (
                <p className="mb-2 text-sm text-slate-500">Take the test yourself to see your own line next to the peer reviews.</p>
              )}
              {latest && (
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-extrabold">{latest.score.toFixed(1)}</span>
                <span className="font-semibold text-slate-500">{levelOfScore(def, latest.score).name}</span>
              </div>
              )}
              {latest && <p className="text-sm text-slate-400">Last test · {fmtDate(latest.date)}</p>}
              <div className="mt-4">
                <AttitudeHistory def={def} points={points.slice(-12)} peers={peerPoints} />
              </div>
              <ul className="mt-3 divide-y divide-line text-sm">
                {[...points].reverse().slice(0, 5).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                    <span>
                      {fmtDate(p.date)} · <b>{p.score.toFixed(1)}</b> {levelOfScore(def, p.score).name}
                    </span>
                    <Link href={`${base}/${p.id}`} className="font-semibold text-brand">
                      Result →
                    </Link>
                  </li>
                ))}
              </ul>
              {latest && (
                <Button className="mt-4" onClick={() => setChoosing(true)}>
                  Choose Reflection item
                </Button>
              )}
            </>
          ) : (
            <div className="rounded-2xl bg-slate-50 p-6 text-center text-slate-500">
              No test yet. Your scores show up here after your first test, so you can see how your attitude develops over time.
            </div>
          )}
        </div>
      </div>

      {latest && (
        <ChooseModal
          def={def}
          score={latest.score}
          open={choosing}
          onClose={() => setChoosing(false)}
          existing={refs}
          onChosen={reload}
          latest
        />
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ Test page */

export function AttitudeTestPage({ def }: { def: AttitudeDef }) {
  const { team, user } = useTeam();
  const router = useRouter();
  const base = `/t/${team.id}/selfdev/${def.route}`;
  return (
    <div className="mx-auto max-w-3xl">
      <Link href={base} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
        ← {def.parent}
      </Link>
      <PageHeader
        title={def.name}
        subtitle="Answer spontaneously: what do you really do, not what you think you should do? Only you see your answers."
      />
      <AttitudeTestForm
        def={def}
        onSubmit={async (answers) => {
          const row = check(
            await supabase()
              .from("ft_skill_tests")
              .insert({
                team_id: team.id,
                subject_id: user.id,
                reviewer_id: user.id,
                test: def.key,
                answers,
                status: "done",
                completed_at: new Date().toISOString(),
              })
              .select()
              .single(),
          );
          router.push(`${base}/attitude/${row.id}`);
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ Result page */

export function AttitudeResultPage({ def, id }: { def: AttitudeDef; id: string }) {
  const colorOf = usePeerColor();
  const { team, user, nameOf } = useTeam();
  const [choosing, setChoosing] = useState(false);
  const { data, reload } = useLive(
    async () => {
      const sb = supabase();
      const [row, refs, peers] = await Promise.all([
        sb.from("ft_skill_tests").select("*").eq("id", id).eq("subject_id", user.id).maybeSingle(),
        loadReflectionItems(team.id, user.id),
        sb.from("ft_skill_tests").select("*").eq("subject_id", user.id).eq("test", def.key).eq("status", "done").neq("reviewer_id", user.id),
      ]);
      return { test: check(row) as SkillTest | null, refs, peers: check(peers) as SkillTest[] };
    },
    [id, user.id, team.id],
    { tables: ["ft_reflection_items", "ft_skill_tests"] },
  );

  if (!data) return <Spinner />;
  const peerScores = latestPeers(data.peers, def.key, user.id, nameOf)
    .map((p) => ({ name: p.name, score: attitudeScore(def, p.answers), date: p.date }))
    .filter((p): p is { name: string; score: number; date: string } => p.score != null);
  const back = (
    <Link href={`/t/${team.id}/selfdev/${def.route}`} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
      ← {def.parent}
    </Link>
  );
  const score = data.test && data.test.test === def.key ? attitudeScore(def, data.test.answers) : null;
  if (!data.test || score == null) return <div>{back}<Empty>Result not found.</Empty></div>;
  const level = levelOfScore(def, score);
  const proposed = new Set(def.reflections.map((r) => r.question.toLowerCase()));
  const chosenCount = data.refs.filter((r) => r.active && proposed.has(r.question.trim().toLowerCase())).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        {back}
        <PageHeader title={`Your ${def.name}`} subtitle={`Test from ${fmtDate(data.test.completed_at ?? data.test.created_at)}. Only you see this.`} />
      </div>

      <Card>
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="text-5xl font-extrabold">{score.toFixed(1)}</span>
          <div>
            <div className="text-lg font-bold">{level.name}</div>
            <div className="text-sm italic text-slate-500">“{level.quote}”</div>
          </div>
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Your level</div>
            <LevelLadder def={def} score={score} peers={peerScores} />
          </div>
          <div>
            {peerScores.length > 0 && (
              <div className="mb-5">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Peer reviews about you</div>
                <ul className="divide-y divide-line rounded-xl border border-line text-sm">
                  {peerScores.map((p) => (
                    <li key={p.name} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="font-semibold" style={{ color: colorOf(p.name) }}>{p.name}</span>
                      <span>
                        <b>{p.score.toFixed(1)}</b> {levelOfScore(def, p.score).name}
                        <span className="ml-2 text-xs text-slate-400">{fmtDate(p.date)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Where your answers fell</div>
            <AttitudeSpread def={def} answers={data.test.answers} />
            <p className="mt-3 text-xs text-slate-400">
              Your score is the average. Answers spread over several levels show that you act differently depending on the situation.
            </p>
            <Button className="mt-4" onClick={() => setChoosing(true)}>
              Choose Reflection item
            </Button>
            {chosenCount > 0 && (
              <p className="mt-2 text-sm text-emerald-700">
                ✓ {chosenCount} {def.name} reflection {chosenCount === 1 ? "item" : "items"} active
              </p>
            )}
          </div>
        </div>
      </Card>

      <ChooseModal def={def} score={score} open={choosing} onClose={() => setChoosing(false)} existing={data.refs} onChosen={reload} />
    </div>
  );
}
