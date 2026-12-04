"use client";

import { useEffect } from "react";
import { ADSENSE_CLIENT } from "@/lib/adsense";

/**
 * Loads the AdSense script after first paint / idle time so it does not
 * compete with the site's own JS on initial load.
 */
export default function DeferredAdSense() {
  useEffect(() => {
    if (!ADSENSE_CLIENT) return;
    if (typeof document === "undefined") return;
    if (document.querySelector("script[data-lp-adsense]")) return;

    let idleId: number | undefined;
    let timeoutId: number | undefined;
    let cancelled = false;

    const inject = () => {
      if (cancelled) return;
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
      s.crossOrigin = "anonymous";
      s.dataset.lpAdsense = "1";
      document.head.appendChild(s);
    };

    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(inject, { timeout: 4000 });
    } else {
      timeoutId = setTimeout(inject, 2000) as unknown as number;
    }

    return () => {
      cancelled = true;
      if (idleId != null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId != null) clearTimeout(timeoutId);
    };
  }, []);

  return null;
}
