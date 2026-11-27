"use client";

import { useParams } from "next/navigation";
import { AttitudeResultPage } from "@/components/selfdev/Attitude";
import { LEADER_ATTITUDE } from "@/lib/leaderAttitude";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <AttitudeResultPage def={LEADER_ATTITUDE} id={id} />;
}
