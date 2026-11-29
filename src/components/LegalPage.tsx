import Link from "next/link";
import { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteTheme, ThemeToggle } from "./SiteTheme";

/** Simple, readable layout for legal pages (imprint, privacy policy). */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SiteTheme>
    <div className="flex min-h-screen flex-col bg-canvas dark:bg-[#0a1b2b]">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-6 pt-8">
        <Link href="/" className="inline-flex items-baseline gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/groof-logo.png" alt="Groof" className="h-8 w-auto" />
          <span className="text-[15px] font-bold text-black dark:text-white">Founder Team App</span>
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <h1 className="mb-6 text-3xl font-extrabold tracking-tight dark:text-white">{title}</h1>
        <div className="space-y-5 leading-relaxed text-slate-700 dark:text-slate-300 dark:[&_h2]:text-white dark:[&_h3]:text-white [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_h3]:mt-4 [&_h3]:font-bold [&_h3]:text-ink [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
    </SiteTheme>
  );
}
