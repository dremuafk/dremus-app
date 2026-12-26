"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ADSENSE_CLIENT,
  ADSENSE_SAMPLE,
  ADSENSE_SLOT_RECTANGLE,
} from "@/lib/adsense";
import { apps } from "@/lib/apps";
import { adsAllowed } from "@/lib/consent";
import { HOUSE_AD_TAB } from "@/lib/landplot-web/ad-click";
import { houseAdHref, openHouseAd } from "@/lib/landplot-web/house-ad";

const ADSENSE_WAIT_MS = 2400;

function housePick() {
  const others = apps.filter((app) => app.id !== "landplot-mapper");
  const pool = others.length ? others : apps;
  return pool[Math.floor(Math.random() * pool.length)] ?? apps[0];
}

function adsenseCoversViewport(ins: Element, host: HTMLElement): boolean {
  const status = ins.getAttribute("data-ad-status");
  if (status === "unfilled") return false;
  const frame = ins.querySelector("iframe");
  if (!frame) return false;
  const hostBox = host.getBoundingClientRect();
  const adBox = frame.getBoundingClientRect();
  if (hostBox.width < 1 || hostBox.height < 1) return false;
  return (
    adBox.width >= hostBox.width * 0.72 && adBox.height >= hostBox.height * 0.72
  );
}

/**
 * Full-viewport interstitial creative for export / report files.
 * House fills the screen immediately. AdSense only covers it when the
 * filled creative is actually large enough to read as a fullscreen ad.
 */
export default function WebInterstitialFill() {
  const reactId = useId();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [tryAdsense, setTryAdsense] = useState(false);
  const [adsenseFull, setAdsenseFull] = useState(false);
  const [house] = useState(housePick);

  useEffect(() => {
    if (!adsAllowed() || ADSENSE_SAMPLE) return;
    if (ADSENSE_CLIENT && ADSENSE_SLOT_RECTANGLE) setTryAdsense(true);
  }, []);

  useEffect(() => {
    if (!tryAdsense) return;
    const host = hostRef.current;
    if (!host) return;
    const ins = host.querySelector("ins.adsbygoogle");
    if (!ins) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
      ins.setAttribute("data-lp-ad-pushed", "1");
    } catch {
      setTryAdsense(false);
      setAdsenseFull(false);
      return;
    }
    const timer = window.setTimeout(() => {
      if (adsenseCoversViewport(ins, host)) {
        setAdsenseFull(true);
        return;
      }
      setAdsenseFull(false);
      setTryAdsense(false);
    }, ADSENSE_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [tryAdsense]);

  const href = houseAdHref(house);

  return (
    <div
      ref={hostRef}
      className="absolute inset-0 overflow-hidden"
      data-lp-interstitial-fill="1"
      data-lp-ad-mode={adsenseFull ? "adsense" : "house"}
    >
      <a
        href={href}
        target={HOUSE_AD_TAB}
        rel="noreferrer sponsored"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          openHouseAd(href);
        }}
        className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-8 text-center text-white no-underline"
        style={{
          background:
            "linear-gradient(160deg, #1F4E5F 0%, #2f6a7a 48%, #8C6A3D 100%)",
          visibility: adsenseFull ? "hidden" : "visible",
        }}
      >
        <span className="absolute top-16 left-4 rounded bg-black/45 px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] uppercase">
          Ad
        </span>
        {house.icon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={house.icon}
            alt=""
            className="w-24 h-24 rounded-2xl bg-white/15 object-contain p-2"
          />
        ) : null}
        <div className="max-w-md space-y-2">
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] opacity-80">
            {house.name}
          </p>
          <p className="text-[22px] sm:text-[28px] font-semibold leading-tight">
            {house.tagline}
          </p>
        </div>
        <span className="rounded-lg bg-white px-5 py-2.5 text-[14px] font-bold text-[#1F4E5F]">
          {house.playStoreUrl ? "Get app" : "Learn more"}
        </span>
      </a>
      {tryAdsense ? (
        <ins
          key={reactId}
          className="adsbygoogle absolute inset-0 z-[2] m-0 block h-full w-full overflow-hidden"
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            opacity: adsenseFull ? 1 : 0,
            pointerEvents: adsenseFull ? "auto" : "none",
          }}
          data-ad-client={ADSENSE_CLIENT}
          data-ad-slot={ADSENSE_SLOT_RECTANGLE}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      ) : null}
    </div>
  );
}
