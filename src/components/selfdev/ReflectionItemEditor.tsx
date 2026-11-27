"use client";

import { useState } from "react";
import { useTeam } from "@/components/TeamContext";
import { Button, ErrorNote, Field, Input, Select, useAction } from "@/components/ui";
import { REFLECTION_SOURCES } from "@/lib/constants";
import { check, supabase } from "@/lib/supabase";
import type { ReflectionItem } from "@/lib/types";

type Source = ReflectionItem["source"];

export function ReflectionItemEditor({ onDone }: { onDone: () => void }) {
  const { team, user } = useTeam();
  const [question, setQuestion] = useState("");
  const [source, setSource] = useState<Source>("team_play");
  const { busy, error, run } = useAction();
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <Field label="Reflection question">
          <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Have I led by example today?" />
        </Field>
        <Field label="Developed from">
          <Select value={source} onChange={(e) => setSource(e.target.value as Source)}>
            {(Object.keys(REFLECTION_SOURCES) as Source[]).map((s) => (
              <option key={s} value={s}>
                {REFLECTION_SOURCES[s]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <Button
        disabled={busy || !question.trim()}
        onClick={() =>
          run(async () => {
            check(await supabase().from("ft_reflection_items").insert({ team_id: team.id, user_id: user.id, question: question.trim(), source }));
            setQuestion("");
            onDone();
          })
        }
      >
        Add reflection item
      </Button>
    </div>
  );
}
