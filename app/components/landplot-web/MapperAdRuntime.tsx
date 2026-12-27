"use client";

import { useEffect } from "react";
import DeferredAdSense from "@/app/components/DeferredAdSense";
import DeferredAdsterraSocialBar from "@/app/components/DeferredAdsterraSocialBar";
import { loadAdsJumbo } from "@/lib/adsjumbo";
import { isLandPlotMapperWeb } from "@/lib/landplot-web/mapper-path";

/** Loads paid ad networks only while the online LandPlot Mapper is open. */
export default function MapperAdRuntime() {
  useEffect(() => {
    if (!isLandPlotMapperWeb()) return;
    void loadAdsJumbo();
    return () => {
      document
        .querySelectorAll("script[data-lp-adsjumbo='1']")
        .forEach((node) => node.remove());
      document.getElementById("adsjumbo-interstitial")?.remove();
    };
  }, []);

  return (
    <>
      <DeferredAdSense />
      <DeferredAdsterraSocialBar />
    </>
  );
}
