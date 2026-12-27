"use client";

import dynamic from "next/dynamic";
import AdClickGuard from "@/app/components/landplot-web/AdClickGuard";
import InstallWebAppHint from "@/app/components/landplot-web/InstallWebAppHint";
import MapperAdRuntime from "@/app/components/landplot-web/MapperAdRuntime";
import WebInterstitialAd from "@/app/components/landplot-web/WebInterstitialAd";
import { preloadLeaflet } from "@/lib/landplot-web/leaflet-loader";

// Start Leaflet + Google tile DNS while the app chunk is still downloading.
if (typeof window !== "undefined") {
  preloadLeaflet();
}

const LandPlotWebApp = dynamic(
  () => import("@/app/components/landplot-web/LandPlotWebApp"),
  {
    ssr: false,
    loading: () => (
      <div
        className="min-h-[100dvh] flex flex-col"
        style={{ background: "#F7F5F2", color: "#1F4E5F" }}
      >
        <div
          className="flex-1 m-2 rounded-xl animate-pulse"
          style={{
            background:
              "linear-gradient(145deg, #1a3a2a 0%, #2d5a3d 45%, #1e4030 100%)",
            minHeight: "50vh",
          }}
          aria-hidden
        />
        <p className="text-center text-[13px] opacity-70 pb-8">
          Loading map…
        </p>
      </div>
    ),
  },
);

export default function LandPlotWebLoader() {
  return (
    <>
      <AdClickGuard />
      <MapperAdRuntime />
      <LandPlotWebApp />
      <WebInterstitialAd />
      <InstallWebAppHint />
    </>
  );
}
