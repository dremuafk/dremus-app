"use client";

import { useEffect } from "react";
import { ADSENSE_CLIENT } from "@/lib/adsense";
import { adsAllowed } from "@/lib/consent";
import { isLandPlotMapperWeb } from "@/lib/landplot-web/mapper-path";

/**
 * Loads AdSense on the online LandPlot Mapper after first paint.
 */
export default function DeferredAdSense() {
  useEffect(() => {
    if (!ADSENSE_CLIENT) return;
    if (typeof document === "undefined") return;
    if (!isLandPlotMapperWeb()) return;

    let cancelled = false;
    let timeoutId: number | undefined;
    let injected = false;
    let armed = false;

    const inject = () => {
      if (cancelled || injected) return;
      if (!adsAllowed() || !isLandPlotMapperWeb()) return;
      if (document.querySelector("script[data-lp-adsense]")) return;
      injected = true;
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
      s.crossOrigin = "anonymous";
      s.dataset.lpAdsense = "1";
      document.head.appendChild(s);
    };

    const arm = () => {
      if (cancelled || armed || !adsAllowed() || !isLandPlotMapperWeb()) return;
      if (document.querySelector("script[data-lp-adsense]")) return;
      armed = true;
      // Load on open so Google can review and fill the mapper units.
      timeoutId = window.setTimeout(inject, 400);
    };

    const onConsent = () => arm();
    window.addEventListener("dremu-consent", onConsent);
    arm();

    return () => {
      cancelled = true;
      if (timeoutId != null) window.clearTimeout(timeoutId);
      window.removeEventListener("dremu-consent", onConsent);
      document
        .querySelectorAll("script[data-lp-adsense]")
        .forEach((node) => node.remove());
    };
  }, []);

  return null;
}
