"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AgreementCard, ItemEditor } from "@/components/playbooks/ItemCard";
import { useTeam } from "@/components/TeamContext";
import { ScheduleForm } from "@/components/sessions/ScheduleForm";
import { Badge, Button, Card, Empty, Modal, PageHeader, Spinner } from "@/components/ui";
import { CHAPTER_ORDER, CHAPTERS } from "@/lib/constants";
import { allAccepted, loadPlaybook, PLAYBOOK_TABLES } from "@/lib/data";
import { useLive } from "@/lib/hooks";
import type { Chapter, PlaybookItem } from "@/lib/types";

export default function PlaybookPage() {
  const { team, members } = useTeam();
  const router = useRouter();
  const [adding, setAdding] = useState<Chapter | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const { data: pb, reload } = useLive(() => loadPlaybook(team.id), [team.id], { tables: PLAYBOOK_TABLES });

  if (!pb) return <Spinner />;
  const ids = members.map((m) => m.user_id);
  const isAgreed = (i: PlaybookItem) => allAccepted(pb.accepted[i.id], ids);
  // Proposals first, then experiments, then habits
  const rank = (i: PlaybookItem) => (!isAgreed(i) ? 0 : i.status === "experiment" ? 1 : 2);

  const startSetup = () => setScheduling(true);

  const activeCount = pb.items.filter((i) => i.active).length;
  const openProposals = pb.items.filter((i) => i.active && !isAgreed(i)).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Playbook"
        subtitle="How we play together as founders: our agreements from the Mission, Collab and Truth Game. Experiments show up in the daily journal run; habits don't."
        actions={
          pb.items.length > 0 ? (
            <Button onClick={startSetup}>
              📅 Schedule / ▶ Start Playbook Session
            </Button>
          ) : undefined
        }
      />

      {pb.items.length === 0 ? (
        <Card className="bg-gradient-to-br from-white to-brand-soft">
          <h2 className="text-lg font-bold">Set up your playbook together</h2>
          <p className="mt-1 max-w-2xl text-slate-600">
            The setup session takes you through three rounds: Mission Game (including tolerance poker), Collab Game and Truth Game.
            In each round, everyone first answers the questions alone (10 minutes). Then you go through the answers together and turn
            them into agreements that everyone accepts. You can rerun the setup and amend the playbook at any time.
          </p>
          <Button className="mt-4" onClick={startSetup}>
            📅 Schedule / ▶ Start Playbook Session
          </Button>
        </Card>
      ) : (
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>{activeCount} active agreements</span>
          {openProposals > 0 && <Badge className="bg-amber-100 text-amber-800">{openProposals} waiting for everyone&apos;s agreement</Badge>}
          <button className="ml-auto font-semibold hover:text-ink" onClick={() => setShowInactive((s) => !s)}>
            {showInactive ? "Hide" : "Show"} inactive
          </button>
        </div>
      )}

      {CHAPTER_ORDER.map((ch) => {
        const list = pb.items.filter((i) => i.chapter === ch && i.active).sort((a, b) => rank(a) - rank(b));
        const inactive = pb.items.filter((i) => i.chapter === ch && !i.active);
        return (
          <section key={ch}>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-line pb-2">
              <div>
                <h2 className="text-xl font-extrabold">{CHAPTERS[ch].name}</h2>
                <p className="text-sm text-slate-500">{CHAPTERS[ch].description}</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setAdding(ch)}>
                + Add agreement
              </Button>
            </div>
            {list.length === 0 ? (
              <Empty>{inactive.length > 0 ? "No active agreements in this chapter." : "No agreements in this chapter yet."}</Empty>
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {list.map((i) => (
                  <AgreementCard key={i.id} item={i} pb={pb} onChanged={reload} />
                ))}
              </div>
            )}
            {inactive.length > 0 && (
              <details className="mt-4" open={showInactive}>
                <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-ink">
                  Inactive ({inactive.length})
                </summary>
                <div className="mt-2 grid gap-3 lg:grid-cols-2">
                  {inactive.map((i) => (
                    <AgreementCard key={i.id} item={i} pb={pb} onChanged={reload} />
                  ))}
                </div>
              </details>
            )}
          </section>
        );
      })}

      <Modal open={!!adding} onClose={() => setAdding(null)} title={adding ? `New agreement · ${CHAPTERS[adding].name}` : ""}>
        {adding && (
          <ItemEditor
            chapter={adding}
            onDone={() => {
              setAdding(null);
              reload();
            }}
            onCancel={() => setAdding(null)}
          />
        )}
      </Modal>

      <Modal open={scheduling} onClose={() => setScheduling(false)} title="Schedule / Start Playbook Session">
        {scheduling && (
          <ScheduleForm
            defaultType="playbook_setup"
            fixedType
            onDone={(s, startNow) => {
              setScheduling(false);
              if (startNow) router.push(`/t/${team.id}/sessions/${s.id}`);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
