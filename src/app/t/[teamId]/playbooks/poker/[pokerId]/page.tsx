"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PokerBoard } from "@/components/playbooks/PokerBoard";
import { useTeam } from "@/components/TeamContext";

export default function PokerPage() {
  const { pokerId } = useParams<{ pokerId: string }>();
  const { team } = useTeam();
  return (
    <div>
      <Link href={`/t/${team.id}/playbooks`} className="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-ink">
        ← Playbooks
      </Link>
      <PokerBoard pokerId={pokerId} />
    </div>
  );
}
