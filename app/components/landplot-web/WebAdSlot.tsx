"use client";

import { useEffect, useState } from "react";

type Props = {
  slot?: "banner" | "rectangle";
  className?: string;
};

/**
 * Web ad slot for LandPlot Mapper online.
 * Set NEXT_PUBLIC_ADSENSE_CLIENT + slot env vars for live AdSense; otherwise
 * a labeled placeholder keeps monetization layout ready.
 */
export default function WebAdSlot({ slot = "banner", className = "" }: Props) {
  const [live, setLive] = useState(false);
  const client =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ||
    "ca-pub-5597661859568957";
  const unit =
    (slot === "rectangle"
      ? process.env.NEXT_PUBLIC_ADSENSE_SLOT_RECTANGLE
      : process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER
    )?.trim() || "";

  const height = slot === "rectangle" ? 250 : 50;
  const width = slot === "rectangle" ? 300 : 320;

  useEffect(() => {
    if (!client || !unit) return;
    setLive(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch {
      /* ignore */
    }
  }, [client, unit]);

  if (live && client && unit) {
    return (
      <div
        className={`mx-auto overflow-hidden ${className}`}
        style={{ maxWidth: width, minHeight: height }}
      >
        <ins
          className="adsbygoogle"
          style={{ display: "block", minHeight: height }}
          data-ad-client={client}
          data-ad-slot={unit}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  return (
    <div
      className={`mx-auto flex items-center justify-center rounded-md border border-[#d5cfc4] bg-[#ebe6de] text-[#1F4E5F]/70 text-[11px] tracking-[0.12em] uppercase ${className}`}
      style={{ width: "100%", maxWidth: width, height }}
      aria-label="Advertisement"
    >
      Ad · LandPlot Mapper Web
    </div>
  );
}
