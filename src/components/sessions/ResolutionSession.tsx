"use client";

import { Badge, Button, Card } from "@/components/ui";
import { ConflictResolution } from "./ConflictResolution";
import { InsultResolution } from "./InsultResolution";
import { SessionProps, setShared } from "./kit";

/** One session for both: first the team chooses whether it is a conflict or an insult. */
export function ResolutionSession({ session, reload }: SessionProps) {
  const st = session.state;
  // Older insult sessions already have steps but no kind
  const kind: "conflict" | "insult" | undefined = st.kind ?? (st.step ? "insult" : undefined);
  const choose = (k: "conflict" | "insult") => setShared(session, { kind: k }, reload);

  if (kind === "insult") return <InsultResolution session={session} reload={reload} />;
  if (kind === "conflict") return <ConflictResolution session={session} reload={reload} />;

  return (
    <div>
      <h2 className="mb-1 text-xl font-bold">What do you want to resolve?</h2>
      <p className="mb-5 text-slate-500">Choose the kind of conversation. The tool then guides you step by step.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col">
          <h3 className="text-lg font-bold">Conflict</h3>
          <Badge className="mt-1 self-start bg-sky-100 text-sky-800">Whole team recommended, not necessary</Badge>
          <p className="mt-3 flex-1 text-slate-600">
            A conflict happens when two or more of you have opinions and wills that contradict each other. In the conversation you
            find a new, creative solution based on everyone&apos;s needs, through time-limited disagree and commit when turning back the decision is easy, or a spike experiment if not.
          </p>
          <Button size="lg" className="mt-5 self-start" onClick={() => choose("conflict")}>
            Start conflict resolution
          </Button>
        </Card>
        <Card className="flex flex-col">
          <h3 className="text-lg font-bold">Insult</h3>
          <Badge className="mt-1 self-start bg-rose-100 text-rose-800">Whole team attendance is mandatory</Badge>
          <p className="mt-3 flex-1 text-slate-600">
            An insult has an emotional element to the problem: one or both took a wound, mostly ego related, but that does not make it
            less real. It is hard to listen to each other, people avoid each other, or act in tit-for-tat mode endlessly. The tool guides you through a resolution.
          </p>
          <p className="mt-2 text-sm text-slate-500">This can also be started by a third person in the team.</p>
          <Button size="lg" className="mt-5 self-start" onClick={() => choose("insult")}>
            Start insult resolution
          </Button>
        </Card>
      </div>
    </div>
  );
}
