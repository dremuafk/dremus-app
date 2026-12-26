"use client";

import { useEffect } from "react";
import { loadAdsterraSocialBar } from "@/lib/adsterra";
import { adsAllowed } from "@/lib/consent";

/**
 * Adsterra Social Bar / interstitial for the approved site.
 * Get code: insert right above </body>.
 */
export default function DeferredAdsterraSocialBar() {
  useEffect(() => {
    if (!adsAllowed()) return;
    loadAdsterraSocialBar();
  }, []);

  return null;
}
