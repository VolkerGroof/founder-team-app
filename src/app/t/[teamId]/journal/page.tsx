"use client";

import Link from "next/link";
import { JournalWeek } from "@/components/journal/JournalWeek";
import { useTeam } from "@/components/TeamContext";
import { PageHeader } from "@/components/ui";

export default function JournalPage() {
  const { team } = useTeam();
  return (
    <div>
      <PageHeader
        title="Journal"
        subtitle="Personal. Nobody else can see your entries, unless you choose to reveal one in a session."
        actions={
          <Link
            href={`/t/${team.id}/journal/run`}
            className="inline-flex items-center rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark"
          >
            ▶ Daily journal run
          </Link>
        }
      />
      <JournalWeek />
    </div>
  );
}
