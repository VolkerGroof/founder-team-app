import type { Recurrence, Session } from "./types";
import { SESSION_TYPES } from "./constants";

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function rrule(recurrence: Recurrence, count: number): string | null {
  switch (recurrence) {
    case "weekly":
      return `FREQ=WEEKLY;COUNT=${count}`;
    case "biweekly":
      return `FREQ=WEEKLY;INTERVAL=2;COUNT=${count}`;
    case "six_weeks":
      return `FREQ=WEEKLY;INTERVAL=6;COUNT=${count}`;
    case "monthly":
      return `FREQ=MONTHLY;COUNT=${count}`;
    default:
      return null;
  }
}

function details(s: Session): string {
  const t = SESSION_TYPES[s.type];
  return [t.description, s.topic ? `Topic: ${s.topic}` : "", "Open the Groof Founder Team App to join the session."]
    .filter(Boolean)
    .join("\n\n");
}

function escapeIcs(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

export interface CalendarOptions {
  /** Export the whole series with a repeat rule, starting at this session */
  seriesCount?: number;
}

export function icsFor(sessions: { session: Session; seriesCount?: number }[]): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Groof//Founder Team App//EN", "CALSCALE:GREGORIAN"];
  for (const { session: s, seriesCount } of sessions) {
    const start = new Date(s.scheduled_at);
    const end = new Date(start.getTime() + s.duration_min * 60000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${s.id}${seriesCount ? "-series" : ""}@groof-founder-team`,
      `DTSTAMP:${utcStamp(new Date())}`,
      `DTSTART:${utcStamp(start)}`,
      `DTEND:${utcStamp(end)}`,
      `SUMMARY:${escapeIcs(s.title)}`,
      `DESCRIPTION:${escapeIcs(details(s))}`,
    );
    const rule = seriesCount ? rrule(s.recurrence, seriesCount) : null;
    if (rule) lines.push(`RRULE:${rule}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadIcs(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function googleLink(s: Session, seriesCount?: number): string {
  const start = new Date(s.scheduled_at);
  const end = new Date(start.getTime() + s.duration_min * 60000);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: s.title,
    dates: `${utcStamp(start)}/${utcStamp(end)}`,
    details: details(s),
  });
  const rule = seriesCount ? rrule(s.recurrence, seriesCount) : null;
  if (rule) p.set("recur", `RRULE:${rule}`);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

export function outlookLink(s: Session): string {
  const start = new Date(s.scheduled_at);
  const end = new Date(start.getTime() + s.duration_min * 60000);
  const p = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: s.title,
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    body: details(s),
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${p.toString()}`;
}
