"use client";

import { useEffect, useRef, useState } from "react";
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
  { width: number; height: number; short: string }
> = {
  banner: { width: 728, height: 90, short: "banner" },
  rectangle: { width: 300, height: 250, short: "300×250 rectangle" },
  vertical: { width: 160, height: 600, short: "160×600 vertical" },
};

function unitFor(slot: AdSlotKind): string {
  if (slot === "rectangle") return ADSENSE_SLOT_RECTANGLE;
  if (slot === "vertical") return ADSENSE_SLOT_VERTICAL;
  return ADSENSE_SLOT_BANNER;
}

function alreadyHasAd(ins: Element | null): boolean {
  if (!ins) return false;
  if (ins.getAttribute("data-adsbygoogle-status")) return true;
  if (ins.getAttribute("data-ad-status")) return true;
  if (ins.getAttribute("data-lp-ad-pushed") === "1") return true;
  if (ins.querySelector("iframe")) return true;
  return false;
}

/**
 * LandPlot Mapper web ads — live AdSense when sample mode is off.
 * Pushes only once per <ins>, and only when the slot has a real width
 * (avoids availableWidth=0 / duplicate push TagErrors).
 */
export default function WebAdSlot({
  slot = "banner",
  sample = false,
  label,
  className = "",
  collapseUntilReady = false,
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pushed = useRef(false);
  const [filled, setFilled] = useState(!collapseUntilReady);
  const client = ADSENSE_CLIENT;
  const unit = unitFor(slot);
  const { width, height, short } = SIZES[slot];
  const forceSample = sample || ADSENSE_SAMPLE || !unit;

  useEffect(() => {
    if (forceSample || !client || !unit) return;
    const host = hostRef.current;
    if (!host) return;

    const tryPush = () => {
      if (pushed.current) return true;
      const ins = host.querySelector("ins.adsbygoogle");
      if (!ins) return false;
      if (alreadyHasAd(ins)) {
        pushed.current = true;
        return true;
      }
      const rect = host.getBoundingClientRect();
      // Hidden (e.g. xl-only side rails) or zero-width → wait; never push.
      if (rect.width < 8 || rect.height < 8) return false;
      if (typeof window.getComputedStyle === "function") {
        const style = window.getComputedStyle(host);
        if (style.display === "none" || style.visibility === "hidden") {
          return false;
        }
      }

      pushed.current = true;
      ins.setAttribute("data-lp-ad-pushed", "1");
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push(
          {},
        );
      } catch {
        /* AdSense throws TagError when already filled — ignore */
        pushed.current = true;
      }
      return true;
    };

    if (tryPush()) return;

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
              if (entries.some((e) => e.isIntersecting && e.intersectionRatio > 0)) {
                tryPush();
              }
            },
            { threshold: 0.01 },
          )
        : null;
    if (io) io.observe(host);

    const timer = window.setInterval(() => {
      if (tryPush()) window.clearInterval(timer);
    }, 600);
    const stop = window.setTimeout(() => window.clearInterval(timer), 20000);

    return () => {
      ro?.disconnect();
      io?.disconnect();
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [forceSample, client, unit]);

  useEffect(() => {
    if (!collapseUntilReady || forceSample) return;
    const host = hostRef.current;
    if (!host) return;

    const check = () => {
      const iframe = host.querySelector("iframe");
      const ins = host.querySelector("ins.adsbygoogle");
      const status = ins?.getAttribute("data-ad-status");
      if (iframe || status === "filled") {
        setFilled(true);
        return true;
      }
      if (status === "unfilled") {
        setFilled(false);
        return true;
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
      if (check()) window.clearInterval(timer);
    }, 500);
    const stop = window.setTimeout(() => window.clearInterval(timer), 15000);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [collapseUntilReady, forceSample, unit]);

  if (!forceSample && client && unit) {
    const show = !collapseUntilReady || filled;
    return (
      <div
        ref={hostRef}
        className={`mx-auto overflow-hidden transition-[min-height,margin,padding,opacity] duration-300 ${className}`}
        style={{
          maxWidth: slot === "banner" ? "100%" : width,
          width: slot === "vertical" ? width : "100%",
          minWidth: slot === "vertical" ? width : undefined,
          minHeight: show ? height : 0,
          height: collapseUntilReady && !filled ? 0 : undefined,
          opacity: show ? 1 : 0,
          marginBottom: collapseUntilReady && !filled ? 0 : undefined,
        }}
        aria-hidden={!show}
      >
        <ins
          className="adsbygoogle"
          style={{
            display: "block",
            width: "100%",
            minHeight: collapseUntilReady && !filled ? 0 : height,
          }}
          data-ad-client={client}
          data-ad-slot={unit}
          data-ad-format={slot === "vertical" ? "vertical" : "auto"}
          data-full-width-responsive={slot === "vertical" ? "false" : "true"}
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
