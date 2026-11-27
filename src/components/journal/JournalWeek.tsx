"use client";

import { useMemo, useState } from "react";
import { EntryCard } from "@/components/journal/EntryCard";
import { EntryDraft, EntryForm } from "@/components/journal/EntryForm";
import { useTeam } from "@/components/TeamContext";
import { Button, cx, Modal, Spinner, Tabs } from "@/components/ui";
import { CATEGORIES } from "@/lib/constants";
import { loadExperiments, loadMyEntries, loadReflectionItems } from "@/lib/data";
import { addDays, fmtDay, isoWeekNumber, startOfWeek, toISODate, today, weekDays } from "@/lib/dates";
import { useLive } from "@/lib/hooks";
import type { Category, PlaybookItem, ReflectionItem } from "@/lib/types";

type Filter = "all" | "team" | "personal";

/**
 * Week view (Monday–Sunday) of the user's own journal entries.
 * `personalOnly` shows only personal reflections and adds them without a category picker.
 */
export function JournalWeek({ personalOnly, addLabel = "+ New entry" }: { personalOnly?: boolean; addLabel?: string }) {
  const { team, user } = useTeam();
  const [monday, setMonday] = useState(() => startOfWeek(new Date()));
  const [filter, setFilter] = useState<Filter>(personalOnly ? "personal" : "all");
  const [editing, setEditing] = useState<EntryDraft | null>(null);
  /** Personal mode: adding goes through every active reflection item, then a free note */
  const [walkDate, setWalkDate] = useState<string | null>(null);
  const days = weekDays(monday);
  const from = toISODate(days[0]);
  const to = toISODate(days[6]);

  const { data, reload } = useLive(
    async () => {
      const [entries, experiments, refs] = await Promise.all([
        loadMyEntries(team.id, user.id, from, to),
        personalOnly ? Promise.resolve([]) : loadExperiments(team.id),
        loadReflectionItems(team.id, user.id),
      ]);
      return { entries, experiments, refs };
    },
    [team.id, user.id, from, to, personalOnly],
    { tables: ["ft_journal_entries", "ft_reflection_items"] },
  );

  const filtered = useMemo(
    () => (data?.entries ?? []).filter((e) => filter === "all" || CATEGORIES[e.category].group === filter),
    [data, filter],
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of data?.entries ?? []) c[e.category] = (c[e.category] ?? 0) + 1;
    return c;
  }, [data]);

  const todayStr = today();
  const newDraft = (date: string): EntryDraft => ({ category: personalOnly || filter === "personal" ? "personal" : "praise", entry_date: date });
  const startAdding = (date: string) => (personalOnly ? setWalkDate(date) : setEditing(newDraft(date)));
  const shownCategories = (Object.keys(CATEGORIES) as Category[]).filter((c) => !personalOnly || c === "personal");

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setMonday(addDays(monday, -7))} aria-label="Previous week">
            ←
          </Button>
          <div className="min-w-44 text-center font-bold">
            Week {isoWeekNumber(monday)} · {days[0].toLocaleDateString("en-GB", { day: "numeric", month: "short" })} –{" "}
            {days[6].toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setMonday(addDays(monday, 7))} aria-label="Next week">
            →
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setMonday(startOfWeek(new Date()))}>
            This week
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!personalOnly && (
            <Tabs<Filter>
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "team", label: "Team" },
                { value: "personal", label: "Personal" },
              ]}
            />
          )}
          <Button variant="secondary" size="sm" onClick={() => startAdding(todayStr)}>
            {addLabel}
          </Button>
        </div>
      </div>

      {!personalOnly && (
        <div className="mb-5 flex flex-wrap gap-3 text-xs text-slate-500">
          {shownCategories.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5">
              <span className={cx("h-2 w-2 rounded-full", CATEGORIES[c].dot)} />
              {CATEGORIES[c].label} <b className="text-slate-700">{counts[c] ?? 0}</b>
            </span>
          ))}
        </div>
      )}

      {!data ? (
        <Spinner />
      ) : (
        <div className="grid gap-3 md:grid-cols-7">
          {days.map((day) => {
            const iso = toISODate(day);
            const list = filtered.filter((e) => e.entry_date === iso);
            return (
              <div
                key={iso}
                className={cx("flex min-h-40 flex-col rounded-2xl border bg-white p-2", iso === todayStr ? "border-brand ring-2 ring-brand/15" : "border-line")}
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className={cx("text-sm font-bold", iso === todayStr ? "text-brand-dark" : "text-slate-600")}>{fmtDay(day)}</span>
                  <button
                    onClick={() => startAdding(iso)}
                    className="rounded-lg px-2 text-lg leading-none text-slate-400 hover:bg-slate-100 hover:text-brand"
                    aria-label="Add entry"
                  >
                    +
                  </button>
                </div>
                <div className="flex flex-1 flex-col gap-2">
                  {list.map((e) => (
                    <EntryCard key={e.id} entry={e} compact onClick={() => setEditing(e)} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit entry" : personalOnly ? "New reflection" : "New journal entry"}
      >
        {editing && data && (
          <div>
            {personalOnly && !editing.id && (
              <div className="mb-3">
                <label className="text-sm font-semibold text-slate-700">Date</label>
                <input
                  type="date"
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  value={editing.entry_date ?? todayStr}
                  onChange={(e) => setEditing({ ...editing, entry_date: e.target.value })}
                />
              </div>
            )}
            <EntryForm
              key={editing.id ?? "new" + editing.entry_date}
              initial={editing}
              experiments={data.experiments}
              reflectionItems={data.refs}
              fixedCategory={personalOnly}
              onSaved={() => {
                setEditing(null);
                reload();
              }}
              onCancel={() => setEditing(null)}
              onDelete={
                editing.id
                  ? () => {
                      setEditing(null);
                      reload();
                    }
                  : undefined
              }
            />
          </div>
        )}
      </Modal>

      <Modal open={!!walkDate} onClose={() => setWalkDate(null)} title="New reflection">
        {walkDate && data && (
          <ReflectionWalk
            date={walkDate}
            setDate={setWalkDate}
            refs={data.refs.filter((r) => r.active)}
            experiments={data.experiments}
            onSaved={reload}
            onClose={() => setWalkDate(null)}
          />
        )}
      </Modal>
    </div>
  );
}

/** One step per active reflection item, then an unrelated free note. Each step can be saved or skipped. */
function ReflectionWalk({
  date,
  setDate,
  refs,
  experiments,
  onSaved,
  onClose,
}: {
  date: string;
  setDate: (d: string) => void;
  refs: ReflectionItem[];
  experiments: PlaybookItem[];
  onSaved: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(0);
  /** Bumped to get an empty form for the same item ("Save & add another") */
  const [round, setRound] = useState(0);
  const total = refs.length + 1;
  const ref = refs[step];
  const isLast = step === total - 1;
  const next = () => (isLast ? onClose() : setStep((s) => s + 1));

  return (
    <div>
      <div className="mb-3">
        <label className="text-sm font-semibold text-slate-700">Date</label>
        <input type="date" className="mt-1 w-full rounded-xl border border-line px-3 py-2" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div className="mb-1 flex justify-between text-sm font-semibold text-slate-500">
        <span>
          {step + 1} of {total}
        </span>
        {saved > 0 && <span className="text-emerald-700">✓ {saved} saved</span>}
      </div>
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(step / total) * 100}%` }} />
      </div>
      <h3 className="text-lg font-bold">{ref ? ref.question : "Anything else? Unrelated / free note"}</h3>
      {ref?.goal && (
        <p className="mt-1 text-sm text-slate-500">
          <b className="text-slate-600">Goal:</b> {ref.goal}
        </p>
      )}
      <div className="mt-4">
        <EntryForm
          key={`${step}-${round}-${date}`}
          initial={{ category: "personal", entry_date: date, reflection_item_id: ref?.id ?? null }}
          experiments={experiments}
          reflectionItems={refs}
          fixedCategory
          fixedLink
          submitLabel={isLast ? "Save & finish" : "Save & next"}
          onSaved={() => {
            setSaved((n) => n + 1);
            onSaved();
            next();
          }}
          secondarySubmit={{
            label: "Save & add another",
            onSaved: () => {
              setSaved((n) => n + 1);
              onSaved();
              setRound((r) => r + 1);
            },
          }}
          extraActions={
            <>
              <Button variant="secondary" onClick={next}>
                {isLast ? "Finish" : "Skip →"}
              </Button>
              {step > 0 && (
                <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
                  ← Back
                </Button>
              )}
            </>
          }
        />
      </div>
    </div>
  );
}
