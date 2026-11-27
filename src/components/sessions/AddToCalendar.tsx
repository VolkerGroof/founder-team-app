"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { downloadIcs, googleLink, icsFor, outlookLink } from "@/lib/calendar";
import type { Session } from "@/lib/types";

export function AddToCalendar({ session, seriesCount }: { session: Session; seriesCount?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const item = "block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100";
  return (
    <div className="relative" ref={ref}>
      <Button variant="secondary" size="sm" onClick={() => setOpen((o) => !o)}>
        📅 Add to calendar
      </Button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-64 rounded-xl border border-line bg-white p-1 shadow-xl">
          <a className={item} href={googleLink(session)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
            Google Calendar
          </a>
          <a className={item} href={outlookLink(session)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
            Outlook.com / Microsoft 365
          </a>
          <button
            className={item}
            onClick={() => {
              downloadIcs(`${session.title}.ics`, icsFor([{ session }]));
              setOpen(false);
            }}
          >
            Apple Calendar / Outlook desktop (.ics)
          </button>
          {seriesCount && seriesCount > 1 && (
            <>
              <div className="my-1 border-t border-line" />
              <div className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Whole series ({seriesCount})</div>
              <a className={item} href={googleLink(session, seriesCount)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
                Google Calendar (repeating)
              </a>
              <button
                className={item}
                onClick={() => {
                  downloadIcs(`${session.title} (series).ics`, icsFor([{ session, seriesCount }]));
                  setOpen(false);
                }}
              >
                Apple / Outlook (.ics, repeating)
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
