"use client";

import Link from "next/link";
import { ReactNode, useId } from "react";
import { SiteFooter } from "./SiteFooter";

const LOGO_SIZES: Record<string, { word: string; sub: string }> = {
  "h-7": { word: "text-[19px]", sub: "text-[8px]" },
  "h-8": { word: "text-[22px]", sub: "text-[9px]" },
  "h-9": { word: "text-[25px]", sub: "text-[10px]" },
  "h-12": { word: "text-[33px]", sub: "text-[12px]" },
};

/** The glowing ring: blue, violet and teal flowing into each other, with a soft light inside. */
export function LogoMark({ className = "h-8" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 50 50" className={`${className} w-auto shrink-0 self-center overflow-visible`} aria-hidden="true">
      <defs>
        <linearGradient id={`ring${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#03b3f4" />
          <stop offset="0.5" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#14d8a8" />
        </linearGradient>
        <radialGradient id={`core${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#03b3f4" stopOpacity="0.35" />
          <stop offset="1" stopColor="#03b3f4" stopOpacity="0" />
        </radialGradient>
        <filter id={`glow${id}`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle cx="25" cy="25" r="19" fill={`url(#core${id})`} />
      <circle cx="25" cy="25" r="19" fill="none" stroke={`url(#ring${id})`} strokeWidth="5" filter={`url(#glow${id})`} />
    </svg>
  );
}

/** Logo: the glowing ring, then "Groof" with "FOUNDER TEAM" beneath. `className` sets the height (the ring is never taller than the text). */
export function Logo({ className = "h-8" }: { className?: string }) {
  const size = LOGO_SIZES[className] ?? LOGO_SIZES["h-8"];
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap" aria-label="Groof Founder Team">
      <LogoMark className={className} />
      <span className="flex flex-col justify-center leading-none">
        <span className={`${size.word} font-extrabold tracking-tight text-ink dark:text-white`}>Groof</span>
        <span className={`${size.sub} mt-[3px] font-bold uppercase tracking-[0.16em] text-brand`}>Founder Team</span>
      </span>
    </span>
  );
}

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-brand-soft to-canvas px-4 py-12">
      <Link href="/" className="mb-8 flex flex-col items-center gap-2">
        <Logo className="h-12" />
      </Link>
      <div className="w-full max-w-md rounded-3xl border border-line bg-white p-8 shadow-lg">
        <h1 className="text-2xl font-extrabold text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-slate-500">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-6 text-sm text-slate-500">{footer}</div>}
      <div className="mt-auto w-full pt-8">
        <SiteFooter />
      </div>
    </div>
  );
}
