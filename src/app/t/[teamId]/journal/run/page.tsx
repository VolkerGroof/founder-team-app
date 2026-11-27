"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EntryForm } from "@/components/journal/EntryForm";
import { useTeam } from "@/components/TeamContext";
import { Badge, Button, Card, cx, Spinner } from "@/components/ui";
import { CATEGORIES, CHAPTERS } from "@/lib/constants";
import { loadExperiments, loadReflectionItems } from "@/lib/data";
import { fmtDate, today } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import type { Category, PlaybookItem, ReflectionItem } from "@/lib/types";

interface Step {
  key: string;
  category: Category;
  title: string;
  prompt: string;
  experiment?: PlaybookItem;
  reflection?: ReflectionItem;
}

export default function DailyRunPage() {
  const { team, user } = useTeam();
  const { data } = useLive(
    async () => {
      const [experiments, refs] = await Promise.all([loadExperiments(team.id), loadReflectionItems(team.id, user.id)]);
      return { experiments, refs };
    },
    [team.id, user.id],
  );
  const [index, setIndex] = useState(0);
  const [savedCount, setSavedCount] = useState<Record<string, number>>({});
  const [formKey, setFormKey] = useState(0);
  const date = today();

  const steps = useMemo<Step[]>(() => {
    if (!data) return [];
    const s: Step[] = [
      { key: "praise", category: "praise", title: "Praise", prompt: "What did a co-founder or the team do today that you appreciate?" },
    ];
    for (const x of data.experiments)
      s.push({
        key: `exp-${x.id}`,
        category: "experiment",
        title: `Experiment: ${x.title}`,
        prompt: x.body || "How did this experiment play out today?",
        experiment: x,
      });
    s.push(
      { key: "tension", category: "tension", title: "Tension", prompt: "Was there something that created tension for you?" },
      { key: "news", category: "news", title: "News", prompt: "Is there anything the team should know?" },
    );
    for (const r of data.refs.filter((r) => r.active))
      s.push({ key: `ref-${r.id}`, category: "personal", title: r.question, prompt: r.goal ? `Goal: ${r.goal}` : "Your reflection for today.", reflection: r });
    s.push({ key: "personal", category: "personal", title: "Anything else for you?", prompt: "A free personal note: something on your mind, a learning, a gain." });
    return s;
  }, [data]);

  if (!data) return <Spinner />;

  const done = index >= steps.length;
  const step = steps[index];
  const totalSaved = Object.values(savedCount).reduce((a, b) => a + b, 0);

  function next() {
    setIndex((i) => i + 1);
    setFormKey((k) => k + 1);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Daily journal run</h1>
          <p className="text-slate-500">{fmtDate(new Date())} · private, only you can see this</p>
        </div>
        <Link href={`/t/${team.id}/journal`} className="text-sm font-semibold text-slate-500 hover:text-ink">
          Exit
        </Link>
      </div>

      {/* Progress */}
      <div className="mb-6 flex gap-1">
        {steps.map((s, i) => (
          <button
            key={s.key}
            title={s.title}
            onClick={() => {
              setIndex(i);
              setFormKey((k) => k + 1);
            }}
            className={cx(
              "h-2 flex-1 rounded-full transition",
              i < index ? "bg-brand" : i === index ? "bg-brand/50" : "bg-slate-200",
              !!savedCount[s.key] && "!bg-emerald-500",
            )}
          />
        ))}
      </div>

      {done ? (
        <Card className="text-center">
          <div className="text-5xl">✓</div>
          <h2 className="mt-3 text-xl font-bold">Done for today</h2>
          <p className="mt-1 text-slate-500">
            You wrote {totalSaved} {totalSaved === 1 ? "entry" : "entries"}. Let it be. It&apos;s safe in your journal.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link href={`/t/${team.id}/journal`} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white">
              Open journal
            </Link>
            <Button variant="secondary" onClick={() => setIndex(0)}>
              Start over
            </Button>
          </div>
        </Card>
      ) : (
        <Card>
          <div className="mb-1 flex items-center gap-2">
            <span className={cx("h-2.5 w-2.5 rounded-full", CATEGORIES[step.category].dot)} />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {step.experiment
                ? `Experiment · ${CHAPTERS[step.experiment.chapter].name}`
                : step.reflection
                  ? "Personal Reflection Item"
                  : CATEGORIES[step.category].label}
            </span>
            <span className="ml-auto text-xs text-slate-400">
              {index + 1} / {steps.length}
            </span>
          </div>
          <h2 className="text-xl font-bold">{step.title}</h2>
          <p className="mb-5 mt-1 whitespace-pre-wrap text-slate-500">{step.prompt}</p>
          <EntryForm
            key={formKey}
            initial={{
              category: step.category,
              entry_date: date,
              playbook_item_id: step.experiment?.id ?? null,
              reflection_item_id: step.reflection?.id ?? null,
            }}
            experiments={data.experiments}
            reflectionItems={data.refs}
            fixedCategory
            fixedLink={!!(step.experiment || step.reflection)}
            submitLabel="Save & next"
            onSaved={() => {
              setSavedCount((c) => ({ ...c, [step.key]: (c[step.key] ?? 0) + 1 }));
              next();
            }}
            secondarySubmit={{
              label: "Save & add another",
              onSaved: () => {
                setSavedCount((c) => ({ ...c, [step.key]: (c[step.key] ?? 0) + 1 }));
                setFormKey((k) => k + 1);
              },
            }}
            extraActions={
              <Button variant="ghost" onClick={next}>
                Skip
              </Button>
            }
          />
          {index > 0 && (
            <button
              onClick={() => {
                setIndex(index - 1);
                setFormKey((k) => k + 1);
              }}
              className="mt-4 text-sm text-slate-400 hover:text-ink"
            >
              ← Back
            </button>
          )}
        </Card>
      )}


    </div>
  );
}
