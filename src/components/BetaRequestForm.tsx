"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, ErrorNote, Field, Input, Select, useAction } from "@/components/ui";
import { supabase } from "@/lib/supabase";

/** Public form: request access to the closed beta. */
export function BetaRequestForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [founders, setFounders] = useState("2");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState(false);
  const { busy, error, run, setError } = useAction();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) return setError("Please agree to the privacy policy.");
    await run(async () => {
      const { error } = await supabase()
        .from("ft_beta_requests")
        .insert({ name: name.trim(), email: email.trim().toLowerCase(), company: company.trim(), founders: Number(founders), message: message.trim() });
      if (error) throw error;
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div className="rounded-2xl bg-emerald-50 p-6 text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-200">
        <div className="text-lg font-bold">Thank you, {name.split(" ")[0]}!</div>
        <p className="mt-1">We have received your request and will get back to you by email with your personal invite code.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name">
          <Input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </Field>
        <Field label="Company Name">
          <Input value={company} onChange={(e) => setCompany(e.target.value)} required />
        </Field>
        <Field label="Number of co-founders">
          <Select value={founders} onChange={(e) => setFounders(e.target.value)}>
            {["2", "3", "4", "5", "6"].map((n) => (
              <option key={n} value={n}>
                {n === "6" ? "6 or more" : n}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
        <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>
          I agree that my data is used to process my beta request, as described in the{" "}
          <Link href="/privacy" className="font-semibold text-brand" target="_blank">
            privacy policy
          </Link>
          .
        </span>
      </label>
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? "Sending…" : "Request beta access"}
      </Button>
    </form>
  );
}
