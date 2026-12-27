"use client";

import { useEffect } from "react";
import { loadAdsterraSocialBar } from "@/lib/adsterra";
import { adsAllowed } from "@/lib/consent";
import { isLandPlotMapperWeb } from "@/lib/landplot-web/mapper-path";

/**
 * Adsterra Social Bar for the online LandPlot Mapper only.
 */
export default function DeferredAdsterraSocialBar() {
  useEffect(() => {
    if (!adsAllowed() || !isLandPlotMapperWeb()) return;
    loadAdsterraSocialBar();
    return () => {
      document
        .querySelectorAll('script[data-lp-adsterra-social="1"]')
        .forEach((node) => node.remove());
      document.querySelectorAll("iframe").forEach((node) => {
        const frame = node as HTMLIFrameElement;
        const box = frame.getBoundingClientRect();
        if (box.width >= window.innerWidth * 0.7 && box.height >= window.innerHeight * 0.5) {
          frame.remove();
        }
      });
    };
  }, []);

  return null;
}
