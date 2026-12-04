"use client";

import dynamic from "next/dynamic";

const LandPlotWebApp = dynamic(
  () => import("@/app/components/landplot-web/LandPlotWebApp"),
  {
    ssr: false,
    loading: () => (
      <div
        className="min-h-[100dvh] flex items-center justify-center text-[14px]"
        style={{ background: "#F7F5F2", color: "#1F4E5F" }}
      >
        Loading LandPlot Mapper…
      </div>
    ),
  },
);

export default function LandPlotWebLoader() {
  return <LandPlotWebApp />;
}
