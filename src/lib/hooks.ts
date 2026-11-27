"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** Current signed-in user. `undefined` while loading, `null` when signed out. */
export function useUser() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = sb.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return user;
}

/** Make sure the signed-in user has a profile row with a display name. */
export async function ensureProfile(user: User) {
  const sb = supabase();
  const { data } = await sb.from("ft_profiles").select("id, display_name").eq("id", user.id).maybeSingle();
  const name = (user.user_metadata?.display_name as string) || user.email?.split("@")[0] || "Founder";
  if (!data) {
    await sb.from("ft_profiles").insert({ id: user.id, display_name: name });
  } else if (!data.display_name) {
    await sb.from("ft_profiles").update({ display_name: name }).eq("id", user.id);
  }
}

/**
 * Loads data and keeps it fresh: reloads when one of the given tables changes (Supabase Realtime)
 * and additionally polls every `intervalMs` as a safety net.
 */
export function useLive<T>(
  loader: () => Promise<T>,
  deps: unknown[],
  opts: { tables?: string[]; intervalMs?: number } = {},
) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const running = useRef(false);
  const again = useRef(false);

  const reload = useCallback(async () => {
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    try {
      const d = await loaderRef.current();
      setData(d);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : (e as { message?: string })?.message ?? String(e));
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        reload();
      }
    }
  }, []);

  const tablesKey = (opts.tables ?? []).join(",");
  useEffect(() => {
    reload();
    const sb = supabase();
    let channel: ReturnType<typeof sb.channel> | null = null;
    if (tablesKey) {
      channel = sb.channel(`live-${tablesKey}-${Math.random().toString(36).slice(2)}`);
      for (const table of tablesKey.split(",")) {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, () => reload());
      }
      channel.subscribe();
    }
    const timer = opts.intervalMs ? setInterval(reload, opts.intervalMs) : null;
    const onFocus = () => reload();
    window.addEventListener("focus", onFocus);
    return () => {
      if (channel) sb.removeChannel(channel);
      if (timer) clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tablesKey, opts.intervalMs, reload]);

  return { data, error, reload, setData };
}

/** Ticks every second; returns Date.now(). */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
