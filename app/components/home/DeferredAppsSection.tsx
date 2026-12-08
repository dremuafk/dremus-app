"use client";

import dynamic from "next/dynamic";

const AppsSection = dynamic(() => import("./AppsSection"), {
  loading: () => (
    <section className="relative bg-[#f0f4f8] lg:px-[80px] px-[24px] lg:py-[120px] py-[90px]">
      <div className="h-3 w-28 bg-[#152238]/10 rounded mb-4" />
      <div className="h-10 w-56 bg-[#152238]/10 rounded mb-10" />
      <div className="h-64 bg-[#152238]/8 rounded" />
    </section>
  ),
});

export default function DeferredAppsSection() {
  return <AppsSection />;
}
