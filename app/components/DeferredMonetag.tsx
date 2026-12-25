"use client";

import { useEffect } from "react";
import {
  hasMonetagVignette,
  MONETAG_SCRIPT_SRC,
  MONETAG_VIGNETTE_ZONE,
} from "@/lib/monetag";
import { adsAllowed } from "@/lib/consent";

/**
 * Loads Monetag Vignette once (safe-ish overlay with Close).
 * Skipped until NEXT_PUBLIC_MONETAG_VIGNETTE_ZONE is set.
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
      const s = document.createElement("script");
      s.src = MONETAG_SCRIPT_SRC;
      s.async = true;
      s.setAttribute("data-zone", MONETAG_VIGNETTE_ZONE);
      s.dataset.lpMonetag = "1";
      (document.body || document.documentElement).appendChild(s);
    }, 2500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return null;
}
