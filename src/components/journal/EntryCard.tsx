"use client";

import { useTeam } from "@/components/TeamContext";
import { Badge, cx } from "@/components/ui";
import { CATEGORIES } from "@/lib/constants";
import type { JournalEntry } from "@/lib/types";

export function EntryCard({
  entry,
  onClick,
  showAuthor,
  compact,
  children,
}: {
  entry: JournalEntry;
  onClick?: () => void;
  showAuthor?: boolean;
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const { nameOf } = useTeam();
  const c = CATEGORIES[entry.category];
  const Wrapper = onClick ? "button" : "div";
  return (
    <Wrapper
      onClick={onClick}
      className={cx(
        "block w-full rounded-xl border p-3 text-left text-sm transition",
        c.color,
        onClick && "hover:shadow-md",
      )}
    >
      <div className="mb-1 flex flex-wrap items-center gap-1.5">
        <span className={cx("h-2 w-2 rounded-full", c.dot)} />
        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">{c.label}</span>
        {entry.is_learning && <Badge className="bg-violet-200 text-violet-800">Learning</Badge>}
        {entry.revealed_at && !compact && <Badge className="bg-white/70 text-slate-500">Shared</Badge>}
        {entry.category === "tension" && entry.resolved && <Badge className="bg-emerald-100 text-emerald-700">Resolved</Badge>}
        {showAuthor && <span className="ml-auto text-xs font-semibold text-slate-500">{nameOf(entry.user_id)}</span>}
      </div>
      {entry.category === "praise" && (
        <div className="mb-1 text-xs text-slate-500">For {entry.about_user_id ? nameOf(entry.about_user_id) : "the whole team"}</div>
      )}
      {entry.context_label && <div className="mb-1 text-xs font-semibold text-slate-600">{entry.context_label}</div>}
      {entry.category === "tension" ? (
        <div className={cx("space-y-1 text-ink", compact && "line-clamp-4")}>
          {entry.noticed && (
            <p>
              <span className="font-semibold text-slate-500">Noticed: </span>
              {entry.noticed}
            </p>
          )}
          {entry.effect && (
            <p>
              <span className="font-semibold text-slate-500">Does to me: </span>
              {entry.effect}
            </p>
          )}
          {entry.wish && (
            <p>
              <span className="font-semibold text-slate-500">I wish: </span>
              {entry.wish}
            </p>
          )}
        </div>
      ) : (
        <p className={cx("whitespace-pre-wrap text-ink", compact && "line-clamp-4")}>{entry.body}</p>
      )}
      {entry.category === "tension" && entry.resolved && entry.resolution && (
        <p className="mt-2 border-t border-rose-200 pt-2 text-xs text-slate-600">
          <span className="font-semibold">Resolution: </span>
          {entry.resolution}
        </p>
      )}
      {children}
    </Wrapper>
  );
}
