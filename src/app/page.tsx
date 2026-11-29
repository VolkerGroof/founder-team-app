"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/AuthShell";
import { BetaRequestForm } from "@/components/BetaRequestForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteTheme, ThemeToggle } from "@/components/SiteTheme";
import { useUser } from "@/lib/hooks";

const pillars = [
  { title: "Playbooks", text: "Set up how you play and lead together through questions, agreements and poker tools. Then improve them through experiments." },
  { title: "Journal", text: "A personal space to notice praise, experiments, tensions and news, and to reflect on yourself." },
  { title: "Sessions", text: "Guided rituals: weekly hygiene, open selfwork, feedback, shared deciding, and conflict & insult resolution." },
  { title: "Self-development", text: "Improve your individual team play and leader play through reflections alone and together. Become the founder and leader it takes to succeed." },
];

export default function Landing() {
  const user = useUser();
  const router = useRouter();
  useEffect(() => {
    if (user) router.replace("/teams");
  }, [user, router]);

  return (
    <SiteTheme>
    <div className="min-h-screen bg-gradient-to-b from-brand-soft via-white to-canvas dark:bg-none dark:bg-[#0a1b2b]">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
        <Logo className="h-9" />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <a
            href="https://calendar.app.google/T3FmizeW99GMvPDf9"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark"
          >
            Book a demo
          </a>
          <Link href="/login" className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-slate-50 dark:border-[#2a4054] dark:bg-transparent dark:text-white dark:hover:bg-white/5">
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-10">
        <div className="max-w-3xl">
          <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-widest text-brand shadow-sm dark:bg-white/5 dark:ring-1 dark:ring-[#2a4054]">
            Closed beta
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-ink sm:text-6xl dark:text-white">
            Act like <span className="underline">one</span> team,
            <br />
            <span className="text-brand">especially when the going gets tough.</span>
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-slate-600 dark:text-slate-300">
            The Groof Founder Team App helps co-founders pull together, grind through psychological walls until there is
            flow and collective creativity, and turn colliding founder wills into co-creative power. Avoid the biggest source of
            start-up failure, become the founder you need to be, build the capacity to go through the hard times together, and
            deal with your fears.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#request" className="rounded-xl bg-brand px-6 py-3 font-semibold text-white shadow hover:bg-brand-dark">
              Request beta access
            </a>
            <Link href="/signup?create=1" className="rounded-xl border border-line bg-white px-6 py-3 font-semibold text-ink hover:bg-slate-50 dark:border-[#2a4054] dark:bg-transparent dark:text-white dark:hover:bg-white/5">
              I have an invite code
            </Link>
            <Link href="/signup?join=1" className="rounded-xl border border-line bg-white px-6 py-3 font-semibold text-ink hover:bg-slate-50 dark:border-[#2a4054] dark:bg-transparent dark:text-white dark:hover:bg-white/5">
              Join existing teamspace
            </Link>
          </div>
        </div>

        <div className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p) => (
            <div key={p.title} className="rounded-2xl border border-line bg-white p-6 shadow-sm dark:border-[#2a4054] dark:bg-transparent dark:shadow-none">
              <h3 className="text-lg font-bold text-ink dark:text-brand">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{p.text}</p>
            </div>
          ))}
        </div>

        <section id="request" className="mt-20 scroll-mt-8 rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-10 dark:border-[#2a4054] dark:bg-white/[0.03] dark:shadow-none">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-widest text-brand">Closed beta</span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight dark:text-white">Request beta access</h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              We are opening the Groof Founder Team App to a small number of founder teams. Tell us about yours, and we&apos;ll send you a
              personal invite code. Your co-founders then join your teamspace with your team code.
            </p>
          </div>
          <div className="mt-8 max-w-2xl">
            <BetaRequestForm />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
    </SiteTheme>
  );
}
