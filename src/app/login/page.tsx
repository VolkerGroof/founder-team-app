"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button, ErrorNote, Field, Input, useAction } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/hooks";

export default function LoginPage() {
  const router = useRouter();
  const user = useUser();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAction();

  // Back to the page that asked for sign-in (only paths inside this app)
  const target = () => {
    const next = new URLSearchParams(window.location.search).get("next");
    return next && next.startsWith("/") && !next.startsWith("//") ? next : "/teams";
  };

  useEffect(() => {
    if (user) router.replace(target());
  }, [user, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      const { error } = await supabase().auth.signInWithPassword({ email, password });
      if (error) throw error;
      router.replace(target());
    });
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your teamspace."
      footer={
        <>
          New here?{" "}
          <Link href="/signup" className="font-semibold text-brand">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </Field>
        <Field label="Password">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" disabled={busy} className="w-full" size="lg">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <Link href="/forgot-password" className="block text-center text-sm text-slate-500 hover:text-brand">
          Forgot your password?
        </Link>
      </form>
    </AuthShell>
  );
}
