"use client";

import { useEffect } from "react";
import { ADSENSE_CLIENT } from "@/lib/adsense";
import { adsAllowed } from "@/lib/consent";

/**
 * Loads AdSense after first paint and only once the user has scrolled
 * or a few seconds have passed — keeps ads working without fighting
 * the home hero for bandwidth. Waits for cookie consent.
 */
export default function DeferredAdSense() {
  useEffect(() => {
    if (!ADSENSE_CLIENT) return;
    if (typeof document === "undefined") return;

    let cancelled = false;
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    let injected = false;
    let armed = false;

    const inject = () => {
      if (cancelled || injected) return;
      if (!adsAllowed()) return;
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

    const arm = () => {
      if (cancelled || armed || !adsAllowed()) return;
      if (document.querySelector("script[data-lp-adsense]")) return;
      armed = true;
      window.addEventListener("scroll", onScroll, { passive: true, once: true });
      window.addEventListener("pointerdown", onPointer, { once: true });
      if ("requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(inject, { timeout: 5000 });
      } else {
        timeoutId = setTimeout(inject, 4500) as unknown as number;
      }
    };

    const onConsent = () => arm();
    window.addEventListener("dremu-consent", onConsent);
    arm();

    return () => {
      cancelled = true;
      cleanupTriggers();
      window.removeEventListener("dremu-consent", onConsent);
    };
  }, []);

  return null;
}
