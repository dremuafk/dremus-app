"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ADSENSE_CLIENT } from "@/lib/adsense";

function isLandPlotWebPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname.includes("/apps/landplot-mapper/web");
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * Loads adsbygoogle with publisher client so display units can fill.
 *
 * On LandPlot: load early for side/banner rails, and strip AdSense Auto
 * Anchor / sticky bottom bars if Google injects them (map must stay usable).
 * Occasional Monetag vignette popups are separate and allowed.
 */
export default function DeferredAdSense() {
  const pathname = usePathname();
  const onLandPlot = isLandPlotWebPath(pathname);

  useEffect(() => {
    if (!ADSENSE_CLIENT) return;
    if (typeof document === "undefined") return;

    let cancelled = false;
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    let injected = false;
    let observer: MutationObserver | undefined;
    let sweepTimer: number | undefined;

    const isBottomCoverAd = (el: HTMLElement): boolean => {
      const st = window.getComputedStyle(el);
      if (st.position !== "fixed" && st.position !== "sticky") return false;
      const rect = el.getBoundingClientRect();
      if (rect.height < 48 || rect.width < window.innerWidth * 0.55) return false;
      // Sticky/full-width strip glued to the bottom (or top) of the viewport.
      const atBottom = rect.bottom >= window.innerHeight - 8 && rect.top > window.innerHeight * 0.45;
      const atTopBar =
        rect.top <= 8 &&
        rect.height < window.innerHeight * 0.28 &&
        rect.width >= window.innerWidth * 0.7;
      if (!atBottom && !atTopBar) return false;
      const id = (el.id || "").toLowerCase();
      const cls = (el.className || "").toString().toLowerCase();
      const anchor = el.getAttribute("data-anchor-status");
      const html = el.outerHTML.slice(0, 400).toLowerCase();
      return (
        Boolean(anchor) ||
        id.includes("google") ||
        cls.includes("google") ||
        cls.includes("adsbygoogle") ||
        html.includes("googlesyndication") ||
        html.includes("google_ads") ||
        html.includes("aswift_") ||
        el.matches("ins.adsbygoogle")
      );
    };

    const sweepCoverAds = () => {
      if (!onLandPlot || cancelled) return;
      const nodes = document.body?.querySelectorAll<HTMLElement>(
        "ins.adsbygoogle, [data-anchor-status], iframe[id*='google_ads'], div[id*='google_ads'], div[class*='google']",
      );
      nodes?.forEach((el) => {
        let cur: HTMLElement | null = el;
        for (let i = 0; i < 5 && cur; i++) {
          if (isBottomCoverAd(cur)) {
            cur.style.setProperty("display", "none", "important");
            cur.setAttribute("data-lp-blocked-cover-ad", "1");
            break;
          }
          cur = cur.parentElement;
        }
      });
      // Also scan fixed children of body (Auto ads often inject there).
      Array.from(document.body?.children || []).forEach((child) => {
        if (!(child instanceof HTMLElement)) return;
        if (child.hasAttribute("data-lp-tool")) return;
        if (child.querySelector?.("[data-lp-ad-slot]")) return;
        if (isBottomCoverAd(child)) {
          child.style.setProperty("display", "none", "important");
          child.setAttribute("data-lp-blocked-cover-ad", "1");
        }
      });
    };

    const inject = () => {
      if (cancelled || injected) return;
      if (document.querySelector("script[data-lp-adsense]")) {
        injected = true;
        return;
      }
      injected = true;

      window.adsbygoogle = window.adsbygoogle || [];

      const s = document.createElement("script");
      s.async = true;
      // Always include client so display units can fill reliably.
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
      s.crossOrigin = "anonymous";
      s.dataset.lpAdsense = "1";
      if (onLandPlot) s.dataset.lpAdsenseLandplot = "1";
      document.head.appendChild(s);
      cleanupTriggers();

      if (onLandPlot) {
        sweepCoverAds();
        sweepTimer = window.setInterval(sweepCoverAds, 1200) as unknown as number;
        observer = new MutationObserver(() => sweepCoverAds());
        observer.observe(document.body, { childList: true, subtree: true });
      }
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

    if (onLandPlot) {
      timeoutId = setTimeout(inject, 400) as unknown as number;
    } else {
      // Marketing pages: defer Auto ads script; no LandPlot map to protect.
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
      observer?.disconnect();
      if (sweepTimer != null) window.clearInterval(sweepTimer);
    };
  }, [pathname, onLandPlot]);

  return null;
}
