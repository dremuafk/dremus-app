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

/**
 * LandPlot Mapper web ads — live AdSense when sample mode is off.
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
    if (forceSample || !client || !unit || pushed.current) return;
    pushed.current = true;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch {
      /* ignore */
    }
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
          width: "100%",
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
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  if (collapseUntilReady) {
    // Sample / empty: stay collapsed so content starts at the top.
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
