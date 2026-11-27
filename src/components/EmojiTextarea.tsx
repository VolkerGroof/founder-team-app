"use client";

import { useEffect, useRef, useState } from "react";
import { Textarea } from "@/components/ui";

const EMOJIS = [
  "😊", "😀", "😂", "🥲", "😍", "🤩", "😎", "🤔", "😐", "😕",
  "😟", "😢", "😭", "😤", "😠", "😡", "😳", "😬", "😴", "🤯",
  "🙏", "👏", "👍", "👎", "💪", "🤝", "🙌", "👀", "🫶", "❤️",
  "💔", "🔥", "✨", "🎉", "🚀", "💡", "✅", "❌", "⚠️", "🎯",
  "📈", "📉", "💰", "⏰", "🧘", "🌱", "☀️", "🌧️", "⚡", "🏆",
];

/** A textarea with a small emoji picker; the emoji is inserted where the cursor is. */
export function EmojiTextarea({
  value,
  onChange,
  ...rest
}: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> & {
  value: string;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  function insert(emoji: string) {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + emoji + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  }

  return (
    <div className="relative" ref={wrap}>
      <Textarea {...rest} ref={ref} value={value} onChange={(e) => onChange(e.target.value)} className={`pr-16 ${rest.className ?? ""}`} />
      {!rest.disabled && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="absolute right-2 top-2 rounded-md border border-line bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-400 transition hover:border-slate-300 hover:text-slate-600"
          aria-label="Add emoji"
          title="Add emoji"
        >
          Emoji
        </button>
      )}
      {open && (
        <div className="absolute right-0 top-10 z-30 grid w-72 grid-cols-10 gap-0.5 rounded-xl border border-line bg-white p-2 shadow-xl">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => insert(e)}
              className="rounded-md p-1 text-lg leading-none hover:bg-slate-100"
              aria-label={`Insert ${e}`}
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
