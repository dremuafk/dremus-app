"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT } from "@/lib/adsense";

function isLandPlotWebPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname.includes("/apps/landplot-mapper/web");
}

/**
 * Loads the AdSense script so <ins class="adsbygoogle"> units can fill.
 * On LandPlot web we still load it (needed for side/banner units) but we never
 * enable Monetag overlays. Turn OFF “Auto ads” for that URL in AdSense if
 * Google starts injecting full-page overlays.
 */
export default function DeferredAdSense() {
  const pathname = usePathname();
  const onLandPlot = isLandPlotWebPath(pathname);

  useEffect(() => {
    if (!ADSENSE_CLIENT) return;
    if (typeof document === "undefined") return;
    if (document.querySelector("script[data-lp-adsense]")) return;

    let cancelled = false;
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    let injected = false;

    const inject = () => {
      if (cancelled || injected) return;
      if (document.querySelector("script[data-lp-adsense]")) return;
      injected = true;
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
      s.crossOrigin = "anonymous";
      s.dataset.lpAdsense = "1";
      if (onLandPlot) s.dataset.lpAdsenseUnitsOnly = "1";
      document.head.appendChild(s);
      cleanupTriggers();
    };

    const onScroll = () => inject();
    const onPointer = () => inject();

    const cleanupTriggers = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", onPointer);
      if (idleId != null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId != null) clearTimeout(timeoutId);
    };

    // LandPlot: load sooner so side rails can fill; marketing site stays deferred.
    if (onLandPlot) {
      timeoutId = setTimeout(inject, 900) as unknown as number;
    } else {
      window.addEventListener("scroll", onScroll, { passive: true, once: true });
      window.addEventListener("pointerdown", onPointer, { once: true });
      if ("requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(inject, { timeout: 5000 });
      } else {
        timeoutId = setTimeout(inject, 4500) as unknown as number;
      }
    }

    return () => {
      cancelled = true;
      cleanupTriggers();
    };
  }, [pathname, onLandPlot]);

  return null;
}
