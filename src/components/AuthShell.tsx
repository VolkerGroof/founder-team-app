"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";

const LOGO_TEXT: Record<string, string> = {
  "h-7": "text-sm",
  "h-8": "text-[15px]",
  "h-9": "text-base",
  "h-12": "text-lg",
};

/** Groof logo with a small "Founder Team App" on its bottom line. `className` sets the logo height. */
export function Logo({ className = "h-8" }: { className?: string }) {
  return (
    <span className="inline-flex items-baseline gap-2 whitespace-nowrap leading-none" aria-label="Groof Founder Team App">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/groof-logo.png" alt="Groof" className={`${className} w-auto`} />
      <span className={`${LOGO_TEXT[className] ?? "text-base"} font-bold text-black dark:text-white`}>Founder Team App</span>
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
