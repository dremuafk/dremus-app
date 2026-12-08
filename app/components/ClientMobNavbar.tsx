"use client";

import dynamic from "next/dynamic";

const MobNavbar = dynamic(() => import("./MobNavbar"), { ssr: false });

export default function ClientMobNavbar() {
  return <MobNavbar />;
}
