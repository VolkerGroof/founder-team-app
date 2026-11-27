"use client";

import { useParams } from "next/navigation";
import { AttitudeResultPage } from "@/components/selfdev/Attitude";
import { MEMBER_ATTITUDE } from "@/lib/memberAttitude";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <AttitudeResultPage def={MEMBER_ATTITUDE} id={id} />;
}
