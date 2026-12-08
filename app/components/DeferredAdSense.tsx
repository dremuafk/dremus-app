"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT } from "@/lib/adsense";

function isLandPlotWebPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname.includes("/apps/landplot-mapper/web");
}

/**
 * Loads AdSense after first paint and only once the user has scrolled
 * or a few seconds have passed — keeps ads working without fighting
 * the home hero for bandwidth.
 * Skipped on LandPlot web so Auto ads / overlays cannot cover the map.
 */
export default function DeferredAdSense() {
  const pathname = usePathname();

  useEffect(() => {
    if (!ADSENSE_CLIENT) return;
    if (typeof document === "undefined") return;
    if (isLandPlotWebPath(pathname)) return;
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

    window.addEventListener("scroll", onScroll, { passive: true, once: true });
    window.addEventListener("pointerdown", onPointer, { once: true });

    // Fallback so ads still appear for users who never scroll.
    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(inject, { timeout: 5000 });
    } else {
      timeoutId = setTimeout(inject, 4500) as unknown as number;
    }

    return () => {
      cancelled = true;
      cleanupTriggers();
    };
  }, [pathname]);

  return null;
}
