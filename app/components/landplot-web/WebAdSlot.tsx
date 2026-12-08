"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ADSENSE_CLIENT,
  ADSENSE_SAMPLE,
  ADSENSE_SLOT_BANNER,
  ADSENSE_SLOT_RECTANGLE,
  ADSENSE_SLOT_VERTICAL,
} from "@/lib/adsense";
import {
  adsterraKeyFor,
  adsterraScriptUrl,
  adsterraSizeFor,
  hasAdsterra,
} from "@/lib/adsterra";
import { appDetailPath, apps } from "@/lib/apps";
import { asset } from "@/lib/paths";

export type AdSlotKind = "banner" | "rectangle" | "vertical";

type Props = {
  slot?: AdSlotKind;
  /** Force layout-test sample creatives (not used in production). */
  sample?: boolean;
  label?: string;
  className?: string;
  /**
   * When true, the slot takes no vertical space until an ad fills.
   * House ads still count as filled so the layout stays stable.
   */
  collapseUntilReady?: boolean;
  /**
   * Stretch a vertical skyscraper to the full height of its side rail
   * (left/right columns), so ads frame the interactive middle.
   */
  fillRail?: boolean;
  /**
   * Only in-app house creatives (no AdSense / Adsterra).
   */
  houseOnly?: boolean;
  /**
   * Contained AdSense display units only (no Adsterra scripts).
   * Use on LandPlot web: revenue in the rails, no overlay networks.
   */
  adsenseOnly?: boolean;
};

const SIZES: Record<
  AdSlotKind,
  { width: number; height: number; short: string }
> = {
  banner: { width: 728, height: 90, short: "banner" },
  rectangle: { width: 300, height: 250, short: "300×250 rectangle" },
  vertical: { width: 160, height: 600, short: "160×600 vertical" },
};

/**
 * Give AdSense time to load the script + request a fill.
 * House creative stays visible underneath the <ins> the whole time.
 * Only swap away from AdSense on confirmed `unfilled` (or after this timeout).
 */
const ADSENSE_WAIT_MS = 14000;
const ADSENSE_ONLY_WAIT_MS = 22000;

type HouseCreative = {
  brand: string;
  line: string;
  cta: string;
  href: string;
  iconSrc?: string;
  monogram: string;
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

function monogramFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "DA";
}

function creativeFromApp(
  app: (typeof apps)[number],
  variant: "default" | "windows" = "default",
): HouseCreative {
  if (variant === "windows" && app.windowsDownloadUrl) {
    return {
      brand: `${app.name} for Windows`,
      line: app.tagline,
      cta: "Download",
      href: app.windowsDownloadUrl,
      iconSrc: app.icon,
      monogram: monogramFor(app.name),
    };
  }
  const href =
    app.playStoreUrl ||
    app.windowsDownloadUrl ||
    asset(appDetailPath(app.id));
  const cta = app.playStoreUrl
    ? "Get app"
    : app.windowsDownloadUrl
      ? "Download"
      : "Learn more";
  return {
    brand: app.name,
    line: app.tagline,
    cta,
    href,
    iconSrc: app.icon,
    monogram: monogramFor(app.name),
  };
}

/** One creative per catalog app (+ Windows download when available). */
function houseCreativesFor(_slot: AdSlotKind): HouseCreative[] {
  const list: HouseCreative[] = [];
  for (const app of apps) {
    list.push(creativeFromApp(app));
    // Extra slide for desktop installers so Windows builds get airtime too.
    if (app.windowsDownloadUrl && app.playStoreUrl) {
      list.push(creativeFromApp(app, "windows"));
    }
  }
  list.push({
    brand: "Dremu's App",
    line: "Browse maps, CV, construction tools, and more",
    cta: "Browse",
    href: asset("/apps/"),
    monogram: "DA",
  });
  return list;
}

function HouseAd({
  slot,
  className,
  fillRail = false,
}: {
  slot: AdSlotKind;
  className: string;
  fillRail?: boolean;
}) {
  const { width, height } = SIZES[slot];
  const list = useMemo(() => houseCreativesFor(slot), [slot]);
  const [idx, setIdx] = useState(() => {
    if (typeof window === "undefined" || list.length === 0) return 0;
    try {
      const saved = window.sessionStorage.getItem(`lp-house-ad-${slot}`);
      const n = saved == null ? NaN : Number(saved);
      if (Number.isFinite(n) && n >= 0) return Math.floor(n) % list.length;
    } catch {
      /* private mode */
    }
    return Math.floor(Math.random() * list.length);
  });
  const copy = list[idx % list.length] ?? list[0];
  const isVertical = slot === "vertical";
  const isBanner = slot === "banner";
  const stretch = fillRail && isVertical;

  useEffect(() => {
    if (list.length < 2) return;
    const t = window.setInterval(() => {
      setIdx((i) => {
        const next = (i + 1) % list.length;
        try {
          window.sessionStorage.setItem(`lp-house-ad-${slot}`, String(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    }, 8000);
    return () => window.clearInterval(t);
  }, [list.length, slot]);

  return (
    <a
      href={copy.href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className={`mx-auto relative overflow-hidden overscroll-none rounded-md border border-[#d5cbb8] shadow-sm block no-underline ${className}`}
      style={{
        width: isVertical ? width : "100%",
        maxWidth: isBanner ? 728 : width,
        height: isBanner ? 90 : stretch ? "100%" : height,
        minHeight: isBanner ? 90 : stretch ? 0 : height,
        maxHeight: isBanner ? 90 : stretch ? "none" : height,
        touchAction: "manipulation",
        background: isVertical
          ? "linear-gradient(180deg, #1F4E5F 0%, #2f6a7a 45%, #8C6A3D 100%)"
          : isBanner
            ? "linear-gradient(90deg, #1F4E5F 0%, #2f6a7a 55%, #c4a574 100%)"
            : "linear-gradient(145deg, #1F4E5F 0%, #355f6d 50%, #8C6A3D 100%)",
      }}
      aria-label={`Sponsored · ${copy.brand}`}
      data-lp-ad-slot={slot}
      data-lp-ad-house="1"
    >
      <div className="absolute top-1.5 left-1.5 z-[1]">
        <span className="rounded bg-black/45 px-1.5 py-0.5 text-[8px] font-bold tracking-[0.14em] text-white uppercase">
          Ad
        </span>
      </div>

      {isBanner ? (
        <div className="relative h-full flex items-center gap-3 px-4 sm:px-5 text-white">
          {copy.iconSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={copy.iconSrc}
              alt=""
              className="shrink-0 w-12 h-12 rounded-lg bg-white/15 object-contain p-1"
            />
          ) : (
            <div
              className="shrink-0 w-12 h-12 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center text-[11px] font-black tracking-wide"
              aria-hidden
            >
              {copy.monogram}
            </div>
          )}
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
            {copy.iconSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={copy.iconSrc}
                alt=""
                className="mx-auto w-14 h-14 rounded-xl bg-white/15 object-contain p-1.5"
              />
            ) : (
              <div
                className="mx-auto w-14 h-14 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-[13px] font-black"
                aria-hidden
              >
                {copy.monogram}
              </div>
            )}
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-85">
              {copy.brand}
            </p>
            <p className="text-[15px] font-semibold leading-snug px-1">
              {copy.line}
            </p>
          </div>
          <span className="inline-flex w-full justify-center rounded-md bg-white text-[#1F4E5F] text-[11px] font-bold px-2 py-2">
            {copy.cta}
          </span>
        </div>
      ) : (
        <div className="relative h-full flex flex-col p-3.5 text-white">
          <div className="flex-1 flex flex-col justify-center gap-2 pt-4">
            {copy.iconSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={copy.iconSrc}
                alt=""
                className="w-12 h-12 rounded-xl bg-white/15 object-contain p-1"
              />
            ) : (
              <div
                className="w-12 h-12 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-[12px] font-black"
                aria-hidden
              >
                {copy.monogram}
              </div>
            )}
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-85">
              {copy.brand}
            </p>
            <p className="text-[17px] font-semibold leading-snug">{copy.line}</p>
          </div>
          <div className="flex items-center justify-end pt-2">
            <span className="rounded-md bg-white text-[#1F4E5F] text-[11px] font-bold px-3 py-1.5">
              {copy.cta}
            </span>
          </div>
        </div>
      )}
    </a>
  );
}

function AdsterraBanner({
  slot,
  className,
  fillRail = false,
}: {
  slot: AdSlotKind;
  className: string;
  fillRail?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const key = adsterraKeyFor(slot);
  const { width, height } = adsterraSizeFor(slot);
  const stretch = fillRail && slot === "vertical";

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !key) return;
    host.innerHTML = "";

    // Adsterra’s invoke.js reads window.atOptions at load time.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).atOptions = {
      key,
      format: "iframe",
      height,
      width,
      params: {},
    };

    const conf = document.createElement("script");
    conf.type = "text/javascript";
    conf.text = `atOptions = ${JSON.stringify({
      key,
      format: "iframe",
      height,
      width,
      params: {},
    })};`;

    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = adsterraScriptUrl(key);
    script.async = true;
    script.setAttribute("data-cfasync", "false");

    host.appendChild(conf);
    host.appendChild(script);

    return () => {
      host.innerHTML = "";
    };
  }, [key, width, height, slot]);

  if (!key) return null;

  return (
    <div
      ref={hostRef}
      className={`mx-auto overflow-hidden overscroll-none rounded-md bg-[#f3eee6] ${className}`}
      style={{
        width: slot === "vertical" ? width : "100%",
        maxWidth: slot === "banner" ? 728 : width,
        minHeight: stretch ? 0 : height,
        height: slot === "banner" ? 90 : stretch ? "100%" : height,
        maxHeight: stretch ? "none" : height,
        touchAction: "none",
      }}
      data-lp-ad-slot={slot}
      data-lp-ad-adsterra="1"
      aria-label="Advertisement"
    />
  );
}

function nextFallback(
  from: "adsense" | "adsterra",
  slot: AdSlotKind,
  adsenseOnly = false,
): "adsterra" | "house" {
  if (from === "adsense" && !adsenseOnly && hasAdsterra(slot)) return "adsterra";
  return "house";
}

/**
 * Waterfall: AdSense (when Ready) → Adsterra banners → house ads (your apps).
 * House shows first so slots are never empty while networks load / review.
 */
export default function WebAdSlot({
  slot = "banner",
  sample = false,
  className = "",
  collapseUntilReady = false,
  fillRail = false,
  houseOnly = false,
  adsenseOnly = false,
}: Props) {
  const reactId = useId();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pushGeneration = useRef(0);
  const [insKey, setInsKey] = useState(0);
  const client = ADSENSE_CLIENT;
  const unit = unitFor(slot);
  const { width, height } = SIZES[slot];
  const canAdSense =
    !houseOnly && Boolean(client && unit) && !sample && !ADSENSE_SAMPLE;
  // House first so the slot is never empty while AdSense is “Getting ready”.
  const [mode, setMode] = useState<"house" | "adsense" | "adsterra">("house");
  const [probing, setProbing] = useState(false);
  const stretch = fillRail && slot === "vertical";

  // After mount: switch into AdSense probe (house stays underneath the <ins>).
  useEffect(() => {
    if (houseOnly || sample || ADSENSE_SAMPLE) {
      setMode("house");
      return;
    }
    if (canAdSense) {
      const start = window.setTimeout(() => {
        setProbing(true);
        setMode("adsense");
      }, 200);
      return () => window.clearTimeout(start);
    }
    if (!adsenseOnly && hasAdsterra(slot)) setMode("adsterra");
  }, [canAdSense, sample, slot, houseOnly, adsenseOnly]);

  useEffect(() => {
    if (!canAdSense || mode !== "adsense") return;
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    const generation = ++pushGeneration.current;
    let pushedThisIns = false;
    let fallbackTimer: number | undefined;
    const waitMs = adsenseOnly ? ADSENSE_ONLY_WAIT_MS : ADSENSE_WAIT_MS;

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

    const giveUp = () => {
      setMode(nextFallback("adsense", slot, adsenseOnly));
      setProbing(false);
    };

    const tryPush = (): boolean => {
      if (cancelled || generation !== pushGeneration.current) return false;
      const ins = currentIns();
      if (!ins) return false;
      if (alreadyFilled(ins)) {
        pushedThisIns = true;
        setProbing(false);
        return true;
      }
      if (ins.getAttribute("data-ad-status") === "unfilled") {
        giveUp();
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
        /* fall back via timer */
      }
      return true;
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
      const ins = currentIns();
      if (alreadyFilled(ins)) {
        setProbing(false);
        window.clearInterval(pushTimer);
        return;
      }
      if (ins?.getAttribute("data-ad-status") === "unfilled") {
        giveUp();
        return;
      }
      tryPush();
    }, 700);

    // Start the patience timer only after adsbygoogle.js is present (or soon).
    const armFallback = () => {
      if (fallbackTimer != null) return;
      fallbackTimer = window.setTimeout(() => {
        if (cancelled || generation !== pushGeneration.current) return;
        const ins = currentIns();
        if (alreadyFilled(ins)) {
          setProbing(false);
          return;
        }
        // adsenseOnly: keep probing with house underlay — don't yank the unit
        // unless Google explicitly marked unfilled (handled above).
        if (adsenseOnly) {
          setProbing(false);
          return;
        }
        giveUp();
      }, waitMs) as unknown as number;
    };

    const scriptReady =
      Boolean(document.querySelector("script[data-lp-adsense]")) ||
      Boolean(
        document.querySelector(
          'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle"]',
        ),
      );
    if (scriptReady) {
      armFallback();
    } else {
      const scriptWait = window.setInterval(() => {
        if (
          document.querySelector("script[data-lp-adsense]") ||
          document.querySelector(
            'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle"]',
          )
        ) {
          window.clearInterval(scriptWait);
          armFallback();
          tryPush();
        }
      }, 400);
      // Absolute ceiling so we still arm even if script tag detection fails.
      window.setTimeout(() => {
        window.clearInterval(scriptWait);
        armFallback();
      }, 8000);
    }

    return () => {
      cancelled = true;
      ro?.disconnect();
      io?.disconnect();
      window.clearInterval(pushTimer);
      if (fallbackTimer != null) window.clearTimeout(fallbackTimer);
    };
  }, [canAdSense, mode, unit, insKey, slot, adsenseOnly]);

  // One remount retry if the script arrived late and the first push was empty.
  useEffect(() => {
    if (!probing || mode !== "adsense") return;
    const t = window.setTimeout(() => {
      const host = hostRef.current;
      const ins = host?.querySelector("ins.adsbygoogle");
      if (ins && alreadyFilled(ins)) return;
      if (ins?.getAttribute("data-ad-status") === "unfilled") return;
      setInsKey((k) => (k === 0 ? 1 : k));
    }, 4500);
    return () => window.clearTimeout(t);
  }, [probing, mode, slot]);

  if (mode === "adsterra" && !adsenseOnly && hasAdsterra(slot)) {
    return (
      <AdsterraBanner slot={slot} className={className} fillRail={fillRail} />
    );
  }

  if (!canAdSense || mode === "house") {
    if (collapseUntilReady && !canAdSense) return null;
    return (
      <HouseAd slot={slot} className={className} fillRail={fillRail} />
    );
  }

  const isVertical = slot === "vertical";
  const isBanner = slot === "banner";
  // Fixed pixel sizes for AdSense — percentage heights often stay unfilled.
  const insW = isVertical ? width : isBanner ? undefined : width;
  const insH = isBanner ? 90 : height;
  return (
    <div
      ref={hostRef}
      className={`mx-auto overflow-hidden overscroll-none relative ${className} ${
        stretch ? "flex items-center justify-center" : ""
      }`}
      style={{
        maxWidth: isBanner ? "100%" : width,
        width: isVertical ? width : "100%",
        minWidth: isVertical ? width : isBanner ? 320 : undefined,
        minHeight: isBanner ? 90 : stretch ? 0 : height,
        height: isBanner ? 90 : stretch ? "100%" : isVertical ? height : height,
        maxHeight: isBanner ? 90 : stretch ? "none" : height,
        background: "#f3eee6",
        touchAction: "none",
      }}
      data-lp-ad-slot={slot}
      data-lp-ad-unit={unit}
    >
      {/* House stays visible until a real network ad paints over it. */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-90">
        <HouseAd
          slot={slot}
          fillRail={fillRail}
          className="!max-w-none !w-full !h-full !min-h-0 !max-h-none"
        />
      </div>
      <ins
        key={`${reactId}-${insKey}`}
        className="adsbygoogle relative z-[1]"
        style={{
          display: "block",
          width: insW != null ? `${insW}px` : "100%",
          height: `${insH}px`,
          minWidth: isBanner ? "320px" : isVertical ? `${width}px` : "250px",
          minHeight: `${insH}px`,
        }}
        data-ad-client={client}
        data-ad-slot={unit}
        data-ad-format={isVertical ? "vertical" : isBanner ? "horizontal" : "rectangle"}
        data-full-width-responsive="false"
      />
    </div>
  );
}
