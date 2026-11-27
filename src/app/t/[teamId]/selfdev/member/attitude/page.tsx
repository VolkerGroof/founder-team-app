"use client";

import { AttitudeTestPage } from "@/components/selfdev/Attitude";
import { MEMBER_ATTITUDE } from "@/lib/memberAttitude";

export default function Page() {
  return <AttitudeTestPage def={MEMBER_ATTITUDE} />;
}
