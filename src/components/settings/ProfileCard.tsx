"use client";

import { useRef, useState } from "react";
import { useTeam } from "@/components/TeamContext";
import { Avatar, Button, Card, ErrorNote, Field, InfoNote, Input, useAction } from "@/components/ui";
import { check, supabase } from "@/lib/supabase";

/** Crops the image to a centered square and scales it to 256×256 JPEG (a few KB). */
async function resizeToDataUrl(file: File, size = 256): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("This file could not be read as an image."));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line pt-5">
      <h3 className="mb-3 font-bold">{title}</h3>
      {children}
    </div>
  );
}

export function ProfileCard() {
  const { user, me, reloadTeam } = useTeam();
  const fileRef = useRef<HTMLInputElement>(null);
  const [myName, setMyName] = useState(me.display_name);
  const [newEmail, setNewEmail] = useState("");
  const [emailSent, setEmailSent] = useState<string | null>(null);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [repeatPw, setRepeatPw] = useState("");
  const [pwDone, setPwDone] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const picture = useAction();
  const name = useAction();
  const email = useAction();
  const password = useAction();

  async function onFile(file: File | undefined) {
    if (!file) return;
    await picture.run(async () => {
      if (!file.type.startsWith("image/")) throw new Error("Please choose an image file (JPG, PNG, …).");
      const dataUrl = await resizeToDataUrl(file);
      check(await supabase().from("ft_profiles").update({ avatar_url: dataUrl }).eq("id", user.id));
      await reloadTeam();
    });
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <Card>
      <h2 className="mb-5 text-lg font-bold">Your profile</h2>

      <div className="mb-6 flex flex-wrap items-center gap-5">
        <Avatar name={me.display_name} userId={user.id} size={24} />
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <Button size="sm" onClick={() => fileRef.current?.click()} disabled={picture.busy}>
              {picture.busy ? "Uploading…" : me.avatar_url ? "Change picture" : "Upload picture"}
            </Button>
            {me.avatar_url && (
              <Button
                size="sm"
                variant="ghost"
                disabled={picture.busy}
                onClick={() =>
                  picture.run(async () => {
                    check(await supabase().from("ft_profiles").update({ avatar_url: null }).eq("id", user.id));
                    await reloadTeam();
                  })
                }
              >
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-slate-400">Square pictures work best. It is cropped to a circle.</p>
          <ErrorNote>{picture.error}</ErrorNote>
        </div>
      </div>

      <div className="space-y-5">
        <div className="max-w-md">
          <Field label="Display name">
            <div className="flex gap-2">
              <Input
                value={myName}
                onChange={(e) => {
                  setMyName(e.target.value);
                  setNameSaved(false);
                }}
              />
              <Button
                disabled={name.busy || !myName.trim() || myName.trim() === me.display_name}
                onClick={() =>
                  name.run(async () => {
                    check(await supabase().from("ft_profiles").update({ display_name: myName.trim() }).eq("id", user.id));
                    await reloadTeam();
                    setNameSaved(true);
                  })
                }
              >
                Save
              </Button>
            </div>
          </Field>
          {nameSaved && <p className="mt-1 text-sm text-emerald-600">Saved ✓</p>}
          <ErrorNote>{name.error}</ErrorNote>
        </div>

        <Section title="Email address">
          <div className="max-w-md space-y-3">
            <p className="text-sm text-slate-500">
              Current: <b className="text-ink">{user.email}</b>
              {user.new_email && <span className="block text-amber-700">Change to {user.new_email} is waiting for confirmation.</span>}
            </p>
            {emailSent ? (
              <InfoNote>
                We sent a confirmation link to <b>{emailSent}</b>. The change takes effect when you click it. Depending on the
                settings, your current address may also get a link to confirm.
              </InfoNote>
            ) : (
              <>
                <Field label="New email address">
                  <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} autoComplete="email" />
                </Field>
                <ErrorNote>{email.error}</ErrorNote>
                <Button
                  variant="secondary"
                  disabled={email.busy || !newEmail.includes("@")}
                  onClick={() =>
                    email.run(async () => {
                      const { error } = await supabase().auth.updateUser(
                        { email: newEmail.trim() },
                        { emailRedirectTo: `${window.location.origin}/teams` },
                      );
                      if (error) throw error;
                      setEmailSent(newEmail.trim());
                      setNewEmail("");
                    })
                  }
                >
                  Change email
                </Button>
              </>
            )}
          </div>
        </Section>

        <Section title="Password">
          <div className="max-w-md space-y-3">
            <Field label="Current password">
              <Input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} autoComplete="current-password" />
            </Field>
            <Field label="New password" hint="(min. 8 characters)">
              <Input
                type="password"
                value={newPw}
                onChange={(e) => {
                  setNewPw(e.target.value);
                  setPwDone(false);
                }}
                autoComplete="new-password"
              />
            </Field>
            <Field label="Repeat new password">
              <Input type="password" value={repeatPw} onChange={(e) => setRepeatPw(e.target.value)} autoComplete="new-password" />
            </Field>
            <ErrorNote>{password.error}</ErrorNote>
            {pwDone && <p className="text-sm text-emerald-600">Password changed ✓</p>}
            <Button
              variant="secondary"
              disabled={password.busy || !currentPw || !newPw}
              onClick={() =>
                password.run(async () => {
                  if (newPw.length < 8) throw new Error("Please use at least 8 characters.");
                  if (newPw !== repeatPw) throw new Error("The new passwords don't match.");
                  const sb = supabase();
                  const { error: wrong } = await sb.auth.signInWithPassword({ email: user.email!, password: currentPw });
                  if (wrong) throw new Error("Your current password is not correct.");
                  const { error } = await sb.auth.updateUser({ password: newPw });
                  if (error) throw error;
                  setCurrentPw("");
                  setNewPw("");
                  setRepeatPw("");
                  setPwDone(true);
                })
              }
            >
              Change password
            </Button>
          </div>
        </Section>
        <p className="text-xs text-slate-400">
          Your email and password are your Groof login. If you use the same login for another Groof app, changes apply there too.
        </p>
      </div>
    </Card>
  );
}
