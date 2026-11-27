"use client";

import { ReactNode, useEffect, useRef } from "react";
import { Avatar, Button, cx } from "@/components/ui";
import { patchState } from "@/lib/data";
import { useNow } from "@/lib/hooks";
import type { Member, Session } from "@/lib/types";

export interface SessionProps {
  session: Session;
  reload: () => void;
}

export function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 660;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.32);
    });
  } catch {
    /* audio not available */
  }
}

/** Changes the shared session state for everyone */
export async function setShared(session: Session, patch: Record<string, unknown>, reload: () => void) {
  await patchState(session.id, patch);
  reload();
}

export function timerInfo(session: Session, key: string, now: number) {
  const t = session.state.timer as { key: string; startedAt: string; seconds: number } | undefined;
  if (!t || t.key !== key) return { started: false, remaining: 0, finished: false };
  const elapsed = (now - new Date(t.startedAt).getTime()) / 1000;
  const remaining = Math.max(0, Math.ceil(t.seconds - elapsed));
  return { started: true, remaining, finished: remaining <= 0 };
}

/** A shared countdown. Each speaker gets a separate start. */
export function SpeakTimer({
  session,
  reload,
  timerKey,
  seconds,
  startLabel,
  speaker,
  children,
  onFinishedAction,
  whileRunning,
  startableBy,
  waitingLabel,
}: SessionProps & {
  /** false: this viewer may not start the timer (only the person whose turn it is) */
  startableBy?: boolean;
  waitingLabel?: string;
  timerKey: string;
  seconds: number;
  startLabel: string;
  speaker?: string;
  children?: ReactNode;
  onFinishedAction?: ReactNode;
  /** Shown only while the clock is running */
  whileRunning?: ReactNode;
}) {
  const now = useNow(250);
  const info = timerInfo(session, timerKey, now);
  const beeped = useRef<string | null>(null);

  useEffect(() => {
    if (info.finished && beeped.current !== timerKey) {
      const t = session.state.timer as { startedAt: string; seconds: number };
      // Only beep if it just ended (not when opening an old finished timer)
      if (now - (new Date(t.startedAt).getTime() + t.seconds * 1000) < 5000) beep();
      beeped.current = timerKey;
    }
  }, [info.finished, timerKey, now, session.state.timer]);

  const mm = String(Math.floor(info.remaining / 60)).padStart(1, "0");
  const ss = String(info.remaining % 60).padStart(2, "0");
  const pct = info.started ? (info.remaining / seconds) * 100 : 100;

  return (
    <div className="rounded-3xl border border-line bg-white p-6 text-center shadow-sm">
      {speaker && <div className="mb-2 text-sm font-bold uppercase tracking-widest text-slate-400">{speaker}</div>}
      {!info.started ? (
        <>
          {children}
          {startableBy === false ? (
            <p className="mt-4 text-sm text-slate-400">{waitingLabel ?? "Waiting for the timer to start…"}</p>
          ) : (
            <Button
              size="lg"
              className="mt-4"
              onClick={() =>
                setShared(session, { timer: { key: timerKey, startedAt: new Date().toISOString(), seconds } }, reload)
              }
            >
              ▶ {startLabel}
            </Button>
          )}
        </>
      ) : info.finished ? (
        <>
          <div className="text-5xl font-extrabold text-emerald-600">Time is up</div>
          <p className="mt-2 text-slate-500">Take a breath. Let it settle before you continue.</p>
          {onFinishedAction && <div className="mt-5">{onFinishedAction}</div>}
        </>
      ) : (
        <>
          <div className="relative mx-auto h-48 w-48">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r="45" fill="none" stroke="#e6f7fe" strokeWidth="8" />
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="#03b3f4"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 45}
                strokeDashoffset={2 * Math.PI * 45 * (1 - pct / 100)}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-5xl font-extrabold tabular-nums">
              {mm}:{ss}
            </div>
          </div>
          {children}
          {whileRunning}
        </>
      )}
    </div>
  );
}

export function Rules({ title = "Rules", items }: { title?: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <div className="mb-1 font-bold">{title}</div>
      <ul className="list-disc space-y-0.5 pl-5">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

export function Stepper({ steps, current }: { steps: { key: string; label: string }[]; current: string }) {
  const idx = steps.findIndex((s) => s.key === current);
  return (
    <div className="mb-6 flex flex-wrap gap-2">
      {steps.map((s, i) => (
        <div
          key={s.key}
          className={cx(
            "flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold",
            i === idx ? "bg-brand text-white" : i < idx ? "bg-brand-soft text-brand-dark" : "bg-slate-100 text-slate-400",
          )}
        >
          <span>{i < idx ? "✓" : i + 1}</span>
          {s.label}
        </div>
      ))}
    </div>
  );
}

export function SpeakerRow({ members, current, done = [] }: { members: Member[]; current?: string; done?: string[] }) {
  return (
    <div className="flex flex-wrap gap-3">
      {members.map((m) => (
        <div
          key={m.user_id}
          className={cx(
            "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold",
            m.user_id === current ? "bg-brand-soft text-brand-dark" : done.includes(m.user_id) ? "text-slate-400 line-through" : "text-slate-600",
          )}
        >
          <Avatar name={m.display_name} userId={m.user_id} size={6} highlight={m.user_id === current} />
          {m.display_name}
        </div>
      ))}
    </div>
  );
}

export function NavButtons({ onBack, onNext, nextLabel = "Next →", backLabel = "← Back", nextDisabled }: {
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  backLabel?: string;
  nextDisabled?: boolean;
}) {
  return (
    <div className="mt-6 flex justify-between gap-2">
      {onBack ? (
        <Button variant="ghost" onClick={onBack}>
          {backLabel}
        </Button>
      ) : (
        <span />
      )}
      {onNext && (
        <Button onClick={onNext} disabled={nextDisabled}>
          {nextLabel}
        </Button>
      )}
    </div>
  );
}
