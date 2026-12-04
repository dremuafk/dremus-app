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

const SAMPLE_COPY: Record<
  AdSlotKind,
  { brand: string; line: string; cta: string }
> = {
  banner: {
    brand: "FieldTools",
    line: "Survey-ready gear for every plot",
    cta: "Shop demo",
  },
  rectangle: {
    brand: "PlotShield",
    line: "Protect boundaries with clearer maps",
    cta: "Learn more",
  },
  vertical: {
    brand: "AcreNote",
    line: "Notes that travel with your parcels",
    cta: "Try free",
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

function SampleCreative({
  slot,
  label,
  className,
}: {
  slot: AdSlotKind;
  label?: string;
  className: string;
}) {
  const { width, height, short } = SIZES[slot];
  const copy = SAMPLE_COPY[slot];
  const title = label || short;
  const isVertical = slot === "vertical";
  const isBanner = slot === "banner";

  return (
    <div
      className={`mx-auto relative overflow-hidden rounded-md border border-[#d5cbb8] shadow-sm ${className}`}
      style={{
        width: isVertical ? width : "100%",
        maxWidth: isBanner ? 728 : width,
        height: isBanner ? 90 : height,
        minHeight: isBanner ? 90 : height,
        background: isVertical
          ? "linear-gradient(180deg, #1F4E5F 0%, #2f6a7a 45%, #8C6A3D 100%)"
          : isBanner
            ? "linear-gradient(90deg, #1F4E5F 0%, #2f6a7a 55%, #c4a574 100%)"
            : "linear-gradient(145deg, #1F4E5F 0%, #355f6d 50%, #8C6A3D 100%)",
      }}
      aria-label={`Sample advertisement · ${title}`}
      role="complementary"
      data-lp-ad-slot={slot}
      data-lp-ad-sample="1"
    >
      <div
        className="absolute inset-0 opacity-[0.12] pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 20%, #fff 0 1px, transparent 1.5px), radial-gradient(circle at 80% 70%, #fff 0 1px, transparent 1.5px)",
          backgroundSize: "18px 18px",
        }}
      />
      <div className="absolute top-1.5 left-1.5 z-[1]">
        <span className="rounded bg-black/45 px-1.5 py-0.5 text-[8px] font-bold tracking-[0.14em] text-white uppercase">
          Sample ad · test
        </span>
      </div>

      {isBanner ? (
        <div className="relative h-full flex items-center gap-3 px-4 sm:px-5 text-white">
          <div
            className="shrink-0 w-12 h-12 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center text-[11px] font-black tracking-wide"
            aria-hidden
          >
            FT
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] opacity-80">
              {copy.brand}
            </p>
            <p className="text-[14px] sm:text-[16px] font-semibold leading-tight truncate">
              {copy.line}
            </p>
          </div>
          <span className="shrink-0 rounded-md bg-white text-[#1F4E5F] text-[11px] font-bold px-3 py-1.5">
            {copy.cta}
          </span>
        </div>
      ) : isVertical ? (
        <div className="relative h-full flex flex-col items-center justify-between px-3 py-8 text-white text-center">
          <div className="space-y-3">
            <div
              className="mx-auto w-14 h-14 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-[13px] font-black"
              aria-hidden
            >
              AN
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-85">
              {copy.brand}
            </p>
            <p
              className="text-[15px] font-semibold leading-snug px-1"
              style={{
                writingMode: "horizontal-tb",
              }}
            >
              {copy.line}
            </p>
          </div>
          <div className="space-y-3 w-full">
            <div className="h-24 rounded-lg bg-white/10 border border-white/20" />
            <span className="inline-flex w-full justify-center rounded-md bg-white text-[#1F4E5F] text-[11px] font-bold px-2 py-2">
              {copy.cta}
            </span>
            <p className="text-[9px] uppercase tracking-[0.12em] opacity-70">
              {title}
            </p>
          </div>
        </div>
      ) : (
        <div className="relative h-full flex flex-col p-3.5 text-white">
          <div className="flex-1 flex flex-col justify-center gap-2 pt-4">
            <div
              className="w-12 h-12 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-[12px] font-black"
              aria-hidden
            >
              PS
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-85">
              {copy.brand}
            </p>
            <p className="text-[17px] font-semibold leading-snug">{copy.line}</p>
            <p className="text-[11px] opacity-75">Placeholder creative · layout test</p>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2">
            <span className="text-[9px] uppercase tracking-[0.12em] opacity-70">
              {title}
            </span>
            <span className="rounded-md bg-white text-[#1F4E5F] text-[11px] font-bold px-3 py-1.5">
              {copy.cta}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * LandPlot Mapper web ads — sample creatives for layout testing, or live AdSense.
 * Retries push when real slots stay unfilled so inventory can appear later.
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
  const { width, height } = SIZES[slot];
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

  if (forceSample) {
    if (collapseUntilReady) return null;
    return <SampleCreative slot={slot} label={label} className={className} />;
  }

  if (client && unit) {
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

  if (collapseUntilReady) return null;
  return <SampleCreative slot={slot} label={label} className={className} />;
}
