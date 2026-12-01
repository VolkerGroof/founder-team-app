"use client";

import { useEffect, useState } from "react";

/** Light / dark mode inside the app. Light is the default; the choice is remembered per browser. */
const KEY = "groof-app-theme";
const EVENT = "groof-app-theme";
type Theme = "light" | "dark";

const read = (): Theme => {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

export function useAppTheme() {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    const sync = () => setTheme(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const set = (t: Theme) => {
    try {
      localStorage.setItem(KEY, t);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return { theme, toggle: () => set(theme === "dark" ? "light" : "dark") };
}

/** Put on every app page: applies the chosen mode while the page is open (the website keeps its own switch). */
export function AppThemeRoot() {
  const { theme } = useAppTheme();
  useEffect(() => {
    document.documentElement.classList.toggle("app-dark", theme === "dark");
    return () => document.documentElement.classList.remove("app-dark");
  }, [theme]);
  return null;
}

/** Icon button to switch the app between light and dark (sun in dark mode, moon in light mode) */
export function AppThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggle } = useAppTheme();
  const dark = theme === "dark";
  return (
    <button
      onClick={toggle}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-ink ${className}`}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      {dark ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      )}
    </button>
  );
}
