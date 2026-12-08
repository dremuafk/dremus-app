"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT } from "@/lib/adsense";

function isLandPlotWebPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname.includes("/apps/landplot-mapper/web");
}

/**
 * Loads adsbygoogle for display units.
 *
 * On LandPlot web we intentionally omit `?client=` so AdSense Auto ads
 * (especially sticky bottom Anchor bars) do not cover the map. Manual
 * `<ins data-ad-client>` units in the side/banner rails still fill.
 * Occasional Monetag vignette popups are loaded separately.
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
      // LandPlot: units-only script (no Auto ads / Anchor). Marketing: full client URL.
      s.src = onLandPlot
        ? "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"
        : `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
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
