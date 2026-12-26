"use client";

import { useEffect } from "react";
import { hasMonetagVignette, loadMonetagVignette } from "@/lib/monetag";
import { adsAllowed } from "@/lib/consent";

/**
 * Loads Monetag Vignette after first paint.
 * Export also requests the vignette again if it is not already on screen.
 */
export default function DeferredMonetag() {
  useEffect(() => {
    if (!hasMonetagVignette()) return;
    if (typeof document === "undefined") return;
    if (!adsAllowed()) return;
    if (document.querySelector("script[data-lp-monetag]")) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      loadMonetagVignette();
    }, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return null;
}
