"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button, ErrorNote, Field, InfoNote, Input, Spinner, useAction } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/hooks";

export default function ResetPasswordPage() {
  const router = useRouter();
  const user = useUser();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const { busy, error, run, setError } = useAction();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Please use at least 8 characters.");
    if (password !== confirm) return setError("The passwords don't match.");
    await run(async () => {
      const { error } = await supabase().auth.updateUser({ password });
      if (error) throw error;
      router.replace("/teams");
    });
  }

  return (
    <AuthShell title="Set a new password">
      {user === undefined ? (
        <Spinner />
      ) : user === null ? (
        <>
          <InfoNote>This reset link is invalid or has expired. Please request a new one.</InfoNote>
          <Link href="/forgot-password" className="mt-6 block text-center font-semibold text-brand">
            Request a new link →
          </Link>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="New password" hint="(min. 8 characters)">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
          </Field>
          <Field label="Repeat new password">
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" disabled={busy} className="w-full" size="lg">
            {busy ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
