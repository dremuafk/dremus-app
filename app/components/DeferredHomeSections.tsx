"use client";

import dynamic from "next/dynamic";
import { SkeletonPulse } from "./Skeleton";

const PlatformsSection = dynamic(
  () => import("./home/PlatformsSection"),
  {
    loading: () => (
      <section className="relative bg-[#e8eef5] lg:px-[80px] px-[24px] lg:py-[120px] py-[90px]">
        <SkeletonPulse className="h-3 w-28 mb-4" />
        <SkeletonPulse className="h-10 w-64 mb-10" />
        <div className="grid lg:grid-cols-2 gap-6">
          <SkeletonPulse className="h-40" />
          <SkeletonPulse className="h-40" />
        </div>
      </section>
    ),
  },
);

const PartnersSection = dynamic(
  () => import("./home/PartnersSection"),
  {
    loading: () => (
      <section className="relative bg-[#f0f4f8] lg:px-[80px] px-[24px] lg:py-[100px] py-[70px]">
        <SkeletonPulse className="h-3 w-28 mb-4" />
        <SkeletonPulse className="h-10 w-56 mb-8" />
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonPulse key={i} className="w-[180px] h-[180px] shrink-0" />
          ))}
        </div>
      </section>
    ),
  },
);

/** Below-fold home sections — load after first paint so browsing stays responsive. */
export default function DeferredHomeSections() {
  return (
    <>
      <PlatformsSection />
      <PartnersSection />
    </>
  );
}
