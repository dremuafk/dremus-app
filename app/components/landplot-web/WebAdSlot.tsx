"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ADSENSE_CLIENT,
  ADSENSE_SAMPLE,
  ADSENSE_SLOT_BANNER,
  ADSENSE_SLOT_RECTANGLE,
  ADSENSE_SLOT_VERTICAL,
} from "@/lib/adsense";

export type AdSlotKind = "banner" | "rectangle" | "vertical";

type Props = {
  slot?: AdSlotKind;
  /** Force sample creatives even if AdSense slot IDs exist. */
  sample?: boolean;
  label?: string;
  className?: string;
  /**
   * When true, the slot takes no vertical space until an ad (or iframe) fills.
   * Content below stays at the top until then, then is pushed down.
   */
  collapseUntilReady?: boolean;
};

const SIZES: Record<
  AdSlotKind,
  { width: number; height: number; short: string; format: string }
> = {
  /** Sticky / mobile leaderboard — standard 320×50, grows to 728×90 on wide. */
  banner: { width: 728, height: 90, short: "banner", format: "horizontal" },
  rectangle: {
    width: 300,
    height: 250,
    short: "300×250 rectangle",
    format: "rectangle",
  },
  vertical: {
    width: 160,
    height: 600,
    short: "160×600 vertical",
    format: "vertical",
  },
};

function unitFor(slot: AdSlotKind): string {
  if (slot === "rectangle") return ADSENSE_SLOT_RECTANGLE;
  if (slot === "vertical") return ADSENSE_SLOT_VERTICAL;
  return ADSENSE_SLOT_BANNER;
}

function alreadyFilled(ins: Element | null): boolean {
  if (!ins) return false;
  if (ins.getAttribute("data-ad-status") === "filled") return true;
  if (ins.querySelector("iframe")) {
    const status = ins.getAttribute("data-ad-status");
    return status !== "unfilled";
  }
  return false;
}

/**
 * LandPlot Mapper web ads — live AdSense when sample mode is off.
 * Retries push when slots stay unfilled so inventory can appear later.
 */
export default function WebAdSlot({
  slot = "banner",
  sample = false,
  label,
  className = "",
  collapseUntilReady = false,
}: Props) {
  const reactId = useId();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pushGeneration = useRef(0);
  const [filled, setFilled] = useState(!collapseUntilReady);
  const [insKey, setInsKey] = useState(0);
  const client = ADSENSE_CLIENT;
  const unit = unitFor(slot);
  const { width, height, short, format } = SIZES[slot];
  const forceSample = sample || ADSENSE_SAMPLE || !unit;

  useEffect(() => {
    if (forceSample || !client || !unit) return;
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    const generation = ++pushGeneration.current;
    let pushedThisIns = false;

    const visibleEnough = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return false;
      if (typeof window.getComputedStyle === "function") {
        const style = window.getComputedStyle(host);
        if (style.display === "none" || style.visibility === "hidden") {
          return false;
        }
      }
      return true;
    };

    const currentIns = () => host.querySelector("ins.adsbygoogle");

    const tryPush = (): boolean => {
      if (cancelled || generation !== pushGeneration.current) return false;
      const ins = currentIns();
      if (!ins) return false;
      if (alreadyFilled(ins)) {
        pushedThisIns = true;
        setFilled(true);
        return true;
      }
      if (ins.getAttribute("data-ad-status") === "unfilled") {
        return false;
      }
      if (!visibleEnough()) return false;
      if (pushedThisIns || ins.getAttribute("data-lp-ad-pushed") === "1") {
        return true;
      }

      pushedThisIns = true;
      ins.setAttribute("data-lp-ad-pushed", "1");
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push(
          {},
        );
      } catch {
        pushedThisIns = true;
      }
      return true;
    };

    const remountForRetry = () => {
      if (cancelled || generation !== pushGeneration.current) return;
      const ins = currentIns();
      if (alreadyFilled(ins)) {
        setFilled(true);
        return;
      }
      pushedThisIns = false;
      setInsKey((k) => k + 1);
    };

    tryPush();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            tryPush();
          })
        : null;
    if (ro) ro.observe(host);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              if (
                entries.some((e) => e.isIntersecting && e.intersectionRatio > 0)
              ) {
                tryPush();
              }
            },
            { threshold: 0.01 },
          )
        : null;
    if (io) io.observe(host);

    const pushTimer = window.setInterval(() => {
      tryPush();
    }, 800);

    // AdSense often returns unfilled on first request for new/low-traffic pages.
    // Remount the <ins> and request again on a longer cadence.
    const retryTimer = window.setInterval(() => {
      const ins = currentIns();
      if (alreadyFilled(ins)) {
        setFilled(true);
        return;
      }
      if (!visibleEnough()) return;
      remountForRetry();
    }, 12000);

    const stopPush = window.setTimeout(
      () => window.clearInterval(pushTimer),
      45000,
    );

    return () => {
      cancelled = true;
      ro?.disconnect();
      io?.disconnect();
      window.clearInterval(pushTimer);
      window.clearInterval(retryTimer);
      window.clearTimeout(stopPush);
    };
  }, [forceSample, client, unit, insKey, slot]);

  useEffect(() => {
    if (!collapseUntilReady || forceSample) return;
    const host = hostRef.current;
    if (!host) return;

    const check = () => {
      const ins = host.querySelector("ins.adsbygoogle");
      if (alreadyFilled(ins)) {
        setFilled(true);
        return true;
      }
      if (ins?.getAttribute("data-ad-status") === "unfilled") {
        setFilled(false);
        return false;
      }
      return false;
    };

    if (check()) return;

    const observer = new MutationObserver(() => {
      check();
    });
    observer.observe(host, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-ad-status", "style", "class"],
    });

    const timer = window.setInterval(() => {
      check();
    }, 500);
    const stop = window.setTimeout(() => window.clearInterval(timer), 60000);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [collapseUntilReady, forceSample, unit, insKey]);

  if (!forceSample && client && unit) {
    const show = !collapseUntilReady || filled;
    const isVertical = slot === "vertical";
    const isBanner = slot === "banner";
    return (
      <div
        ref={hostRef}
        className={`mx-auto overflow-hidden relative transition-[min-height,margin,padding,opacity] duration-300 ${className}`}
        style={{
          maxWidth: isBanner ? "100%" : width,
          width: isVertical ? width : "100%",
          minWidth: isVertical ? width : isBanner ? 320 : undefined,
          minHeight: show ? (isBanner ? 90 : height) : 0,
          height: collapseUntilReady && !filled ? 0 : isVertical ? height : undefined,
          opacity: show ? 1 : 0,
          marginBottom: collapseUntilReady && !filled ? 0 : undefined,
          background: show ? "#f3eee6" : undefined,
        }}
        aria-hidden={!show}
        data-lp-ad-slot={slot}
        data-lp-ad-unit={unit}
      >
        {/* Reserved space while AdSense decides / retries (new sites often unfilled). */}
        {show && !filled ? (
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none text-[10px] uppercase tracking-[0.16em] font-bold opacity-40"
            style={{ color: "#1F4E5F" }}
          >
            Advertisement
          </div>
        ) : null}
        <ins
          key={`${reactId}-${insKey}`}
          className="adsbygoogle"
          style={{
            display: "block",
            width: isVertical ? `${width}px` : "100%",
            height: isBanner ? "90px" : `${height}px`,
            minWidth: isBanner ? "320px" : isVertical ? `${width}px` : "250px",
            minHeight: isBanner ? "90px" : `${height}px`,
          }}
          data-ad-client={client}
          data-ad-slot={unit}
          data-ad-format={isVertical ? "vertical" : "auto"}
          data-full-width-responsive={isVertical ? "false" : "true"}
        />
      </div>
    );
  }

  if (collapseUntilReady) {
    return null;
  }

  const title = label || short;
  const isVertical = slot === "vertical";

  return (
    <div
      className={`mx-auto relative overflow-hidden rounded-md border border-dashed border-[#c4b8a4] ${className}`}
      style={{
        width: isVertical ? width : "100%",
        maxWidth: width,
        height,
        background:
          "repeating-linear-gradient(-45deg, #f3eee6, #f3eee6 10px, #ebe4d8 10px, #ebe4d8 20px)",
      }}
      aria-label={`Sample advertisement · ${title}`}
      role="complementary"
    >
      <div
        className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-2 text-center"
        style={{ color: "#1F4E5F" }}
      >
        <span className="rounded bg-[#8C6A3D] px-2 py-0.5 text-[9px] font-bold tracking-[0.16em] text-white uppercase">
          Sample ad
        </span>
        <span
          className="font-black uppercase leading-tight text-[11px]"
          style={
            isVertical
              ? {
                  writingMode: "vertical-rl",
                  transform: "rotate(180deg)",
                  letterSpacing: "0.08em",
                }
              : { letterSpacing: "0.1em" }
          }
        >
          {title}
        </span>
      </div>
    </div>
  );
}
