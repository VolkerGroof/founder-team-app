"use client";

import { AttitudeTestPage } from "@/components/selfdev/Attitude";
import { LEADER_ATTITUDE } from "@/lib/leaderAttitude";

export default function Page() {
  return <AttitudeTestPage def={LEADER_ATTITUDE} />;
}
