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
import {
  ADSJUMBO_APP_ID,
  adsJumboSizeFor,
  hasAdsJumbo,
  loadAdsJumbo,
} from "@/lib/adsjumbo";
import {
  bannerMediationOrder,
  recordMediationResult,
  type BannerNetwork,
} from "@/lib/landplot-web/ad-mediation";
import { apps } from "@/lib/apps";
import { HOUSE_AD_TAB } from "@/lib/landplot-web/ad-click";
import { houseAdHref, openHouseAd } from "@/lib/landplot-web/house-ad";
import { asset } from "@/lib/paths";
import { adsAllowed } from "@/lib/consent";
import {
  MONETAG_DISPLAY_SRC,
  MONETAG_DISPLAY_ZONE,
  hasMonetagDisplay,
} from "@/lib/monetag";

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
};

const SIZES: Record<
  AdSlotKind,
  { width: number; height: number; short: string }
> = {
  banner: { width: 728, height: 90, short: "banner" },
  rectangle: { width: 300, height: 250, short: "300×250 rectangle" },
  vertical: { width: 160, height: 600, short: "160×600 vertical" },
};

/** Wait for AdSense fill before keeping Google; else keep house ad. */
const ADSENSE_WAIT_MS = 2800;
/** Side rails often paint after the map. Give Adsterra a longer first look. */
const ADSTERRA_WAIT_MS = 2800;
const ADSTERRA_VERTICAL_WAIT_MS = 5200;

function slotIsVisible(host: HTMLElement | null): boolean {
  if (!host) return false;
  const rect = host.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return false;
  if (typeof window.getComputedStyle === "function") {
    const style = window.getComputedStyle(host);
    if (style.display === "none" || style.visibility === "hidden") return false;
  }
  return true;
}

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
  // An AdSense iframe can appear before the request finishes. Only a filled
  // status counts; unfilled / empty must pass the spot to the next network.
  return ins.getAttribute("data-ad-status") === "filled";
}

function adsenseUnfilled(ins: Element | null): boolean {
  return ins?.getAttribute("data-ad-status") === "unfilled";
}

function adsterraFilled(host: Element | null): boolean {
  const frame = host?.querySelector("[data-lp-ad-adsterra] iframe") as
    | HTMLIFrameElement
    | null;
  if (!frame) return false;
  try {
    const doc = frame.contentDocument;
    if (!doc?.body) return false;
    return Boolean(
      doc.querySelector("iframe, img, a, ins, canvas") ||
        doc.body.children.length > 2,
    );
  } catch {
    // Real Adsterra creatives navigate the frame cross-origin.
    return frame.getBoundingClientRect().height > 20;
  }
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
      href: houseAdHref(app, "windows"),
      iconSrc: app.icon,
      monogram: monogramFor(app.name),
    };
  }
  const href = houseAdHref(app);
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
      target={HOUSE_AD_TAB}
      rel="noreferrer sponsored"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        openHouseAd(copy.href);
      }}
      className={`mx-auto relative overflow-hidden overscroll-none rounded-md border border-[#d5cbb8] shadow-sm block no-underline ${className}`}
      style={{
        width: isVertical ? width : "100%",
        maxWidth: isBanner ? 728 : width,
        height: isBanner ? 90 : stretch ? "100%" : height,
        // Keep a floor so rail never collapses to 0 while layout settles (map black flash).
        minHeight: isBanner ? 90 : height,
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
  /** Fill a parent shell without changing outer layout size. */
  embed = false,
}: {
  slot: AdSlotKind;
  className: string;
  fillRail?: boolean;
  embed?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const key = adsterraKeyFor(slot);
  const { width, height } = adsterraSizeFor(slot);
  const stretch = fillRail && slot === "vertical";

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !key || !adsAllowed()) return;
    host.innerHTML = "";

    // Adsterra’s invoke.js uses document.write + a shared atOptions global.
    // appendChild on the main page fails after React mounts (document closed),
    // and two rails overwrite each other’s options. Write into a fresh iframe
    // document so each zone is isolated and document.write still works.
    const scriptUrl = adsterraScriptUrl(key);
    const frame = document.createElement("iframe");
    frame.title = "Advertisement";
    frame.setAttribute("scrolling", "no");
    frame.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
    frame.style.cssText = [
      "border:0",
      "margin:0",
      "padding:0",
      "overflow:hidden",
      "display:block",
      `width:${width}px`,
      `height:${height}px`,
      "max-width:100%",
      stretch ? "margin-inline:auto" : "",
    ]
      .filter(Boolean)
      .join(";");
    host.appendChild(frame);

    const doc = frame.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>` +
          `<script type="text/javascript">atOptions=${JSON.stringify({
            key,
            format: "iframe",
            height,
            width,
            params: {},
          })};<\/script>` +
          `<script type="text/javascript" src="${scriptUrl}"><\/script>` +
          `</body></html>`,
      );
      doc.close();
    }

    return () => {
      host.innerHTML = "";
    };
  }, [key, width, height, slot, stretch]);

  if (!key) return null;

  if (embed) {
    return (
      <div
        ref={hostRef}
        className={`absolute inset-0 overflow-hidden ${className}`}
        style={{ touchAction: "none" }}
        data-lp-ad-adsterra="1"
        aria-label="Advertisement"
      />
    );
  }

  return (
    <div
      ref={hostRef}
      className={`mx-auto overflow-hidden overscroll-none rounded-md bg-[#f3eee6] ${className}`}
      style={{
        width: slot === "vertical" ? width : "100%",
        maxWidth: slot === "banner" ? 728 : width,
        minHeight: slot === "banner" ? 90 : height,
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

function AdsJumboBanner({
  slot,
  className,
  onFilled,
  onEmpty,
}: {
  slot: AdSlotKind;
  className: string;
  onFilled: () => void;
  onEmpty: () => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const filledRef = useRef(onFilled);
  const emptyRef = useRef(onEmpty);
  filledRef.current = onFilled;
  emptyRef.current = onEmpty;
  const size = adsJumboSizeFor(slot);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !hasAdsJumbo() || !adsAllowed()) return;
    let cancelled = false;
    let settled = false;
    const markFilled = () => {
      if (cancelled || settled) return;
      settled = true;
      filledRef.current();
    };
    const markEmpty = () => {
      if (cancelled || settled) return;
      settled = true;
      emptyRef.current();
    };

    const mount = () => {
      if (cancelled || !hostRef.current) return;
      hostRef.current.innerHTML = "";
      const unit = document.createElement("div");
      unit.className = "adsjumbo-ad";
      unit.setAttribute("data-app", ADSJUMBO_APP_ID);
      unit.setAttribute("data-size", size);
      unit.setAttribute("data-refresh", "60000");
      unit.addEventListener("adsjumbo:loaded", markFilled);
      unit.addEventListener("adsjumbo:noad", markEmpty);
      hostRef.current.appendChild(unit);
      window.AdsJumbo?.refresh?.();
    };

    void loadAdsJumbo().then(mount);
    const timer = window.setTimeout(() => {
      const frame = hostRef.current?.querySelector("iframe");
      if (frame) markFilled();
      else markEmpty();
    }, 3200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      host.innerHTML = "";
    };
  }, [size, slot]);

  if (!hasAdsJumbo()) return null;

  return (
    <div
      ref={hostRef}
      className={`absolute inset-0 overflow-hidden flex items-center justify-center ${className}`}
      data-lp-ad-adsjumbo="1"
      aria-label="Advertisement"
    />
  );
}

function MonetagBanner({
  slot,
  className,
  onFilled,
  onEmpty,
}: {
  slot: AdSlotKind;
  className: string;
  onFilled: () => void;
  onEmpty: () => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const filledRef = useRef(onFilled);
  const emptyRef = useRef(onEmpty);
  filledRef.current = onFilled;
  emptyRef.current = onEmpty;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !adsAllowed()) return;
    if (!hasMonetagDisplay()) {
      emptyRef.current();
      return;
    }
    let cancelled = false;
    let settled = false;
    const markFilled = () => {
      if (cancelled || settled) return;
      settled = true;
      filledRef.current();
    };
    const markEmpty = () => {
      if (cancelled || settled) return;
      settled = true;
      emptyRef.current();
    };
    host.innerHTML = "";
    const script = document.createElement("script");
    script.src = MONETAG_DISPLAY_SRC;
    script.async = true;
    script.setAttribute("data-zone", MONETAG_DISPLAY_ZONE);
    script.setAttribute("data-lp-monetag-display", "1");
    host.appendChild(script);
    const timer = window.setTimeout(() => {
      const creative = host.querySelector("iframe, img, ins, a");
      if (creative) markFilled();
      else markEmpty();
    }, 2800);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      host.innerHTML = "";
    };
  }, [slot]);

  return (
    <div
      ref={hostRef}
      className={`absolute inset-0 overflow-hidden flex items-center justify-center ${className}`}
      data-lp-ad-monetag="1"
      aria-label="Advertisement"
    />
  );
}

function availableBannerNetworks(
  slot: AdSlotKind,
  canAdSense: boolean,
): BannerNetwork[] {
  const list: BannerNetwork[] = [];
  if (hasAdsterra(slot)) list.push("adsterra");
  if (hasMonetagDisplay()) list.push("monetag");
  if (hasAdsJumbo()) list.push("adsjumbo");
  if (canAdSense) list.push("adsense");
  return list;
}

/**
 * Mediation: Adsterra, Monetag, and AdsJumbo compete first.
 * AdSense is requested last because Google is still reviewing the site
 * and is not sending ads yet.
 * House shows first so slots are never empty while networks load / review.
 */
export default function WebAdSlot({
  slot = "banner",
  sample = false,
  className = "",
  collapseUntilReady = false,
  fillRail = false,
}: Props) {
  const reactId = useId();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pushGeneration = useRef(0);
  const [insKey, setInsKey] = useState(0);
  const client = ADSENSE_CLIENT;
  const unit = unitFor(slot);
  const { width, height } = SIZES[slot];
  const canAdSense = Boolean(client && unit) && !sample && !ADSENSE_SAMPLE;
  // House first so the slot is never empty while networks compete.
  const [mode, setMode] = useState<"house" | BannerNetwork>("house");
  const [probing, setProbing] = useState(false);
  const [networkFilled, setNetworkFilled] = useState(false);
  const stretch = fillRail && slot === "vertical";
  const queueRef = useRef<BannerNetwork[]>([]);
  const queueIndexRef = useRef(-1);
  const modeRef = useRef(mode);
  const filledRef = useRef(false);
  const heldRef = useRef(false);
  const [adsterraAttempt, setAdsterraAttempt] = useState(0);
  modeRef.current = mode;
  filledRef.current = networkFilled;

  const passSpot = () => {
    const current = modeRef.current;
    const host = hostRef.current;
    // AdSense can report unfilled after an empty iframe appeared. Release the
    // hold so a later request cannot keep a blank Google unit on the spot.
    if (
      current === "adsense" &&
      adsenseUnfilled(host?.querySelector("ins.adsbygoogle") ?? null)
    ) {
      heldRef.current = false;
      filledRef.current = false;
      setNetworkFilled(false);
    }
    // A real network already filled this spot. Closing or refreshing that
    // creative must not bring the house ad back.
    if (heldRef.current || filledRef.current) return;
    if (current !== "house") {
      recordMediationResult("banner", current, false, slot);
    }
    const order = queueRef.current;
    const nextIndex = queueIndexRef.current + 1;
    queueIndexRef.current = nextIndex;
    const next = order[nextIndex];
    setNetworkFilled(false);
    setProbing(Boolean(next));
    if (next === "adsterra") setAdsterraAttempt((n) => n + 1);
    setMode(next ?? "house");
  };

  const keepSpot = () => {
    const current = modeRef.current;
    if (current === "house") return;
    heldRef.current = true;
    if (filledRef.current) {
      setNetworkFilled(true);
      setProbing(false);
      return;
    }
    recordMediationResult("banner", current, true, slot);
    setNetworkFilled(true);
    setProbing(false);
  };

  // After mount: start the mediation order. Wait for map first paint to settle
  // so the rail size does not thrash (black half-screen flash). Hidden rails
  // (display:none tabs, or a window narrower than lg) wait until they are
  // actually on screen so Adsterra is not asked for a 0×0 slot.
  useEffect(() => {
    if (sample || ADSENSE_SAMPLE) return;
    let started = false;
    let poll = 0;
    const startAds = () => {
      if (started) return;
      if (!adsAllowed()) return;
      if (!slotIsVisible(hostRef.current)) return;
      started = true;
      window.clearInterval(poll);
      heldRef.current = false;
      let order = bannerMediationOrder(
        slot,
        availableBannerNetworks(slot, canAdSense),
      );
      // Side rails: ask Adsterra twice before passing the spot on.
      if (slot === "vertical" && order[0] === "adsterra") {
        order = ["adsterra", ...order];
      }
      queueRef.current = order;
      queueIndexRef.current = 0;
      if (!order[0]) return;
      setAdsterraAttempt((n) => n + 1);
      setProbing(true);
      setMode(order[0]);
    };
    const start = window.setTimeout(() => {
      startAds();
      if (!started) poll = window.setInterval(startAds, 400);
    }, 1800);
    const onConsent = () => startAds();
    window.addEventListener("dremu-consent", onConsent);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(poll);
      window.removeEventListener("dremu-consent", onConsent);
    };
  }, [canAdSense, sample, slot]);

  useEffect(() => {
    if (!canAdSense || mode !== "adsense") return;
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
        keepSpot();
        return true;
      }
      if (adsenseUnfilled(ins)) {
        passSpot();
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
        keepSpot();
        window.clearInterval(pushTimer);
        return;
      }
      if (adsenseUnfilled(ins)) {
        passSpot();
        return;
      }
      tryPush();
    }, 600);

    const fallbackTimer = window.setTimeout(() => {
      if (cancelled || generation !== pushGeneration.current) return;
      const ins = currentIns();
      if (alreadyFilled(ins)) {
        keepSpot();
        return;
      }
      passSpot();
    }, ADSENSE_WAIT_MS);

    return () => {
      cancelled = true;
      ro?.disconnect();
      io?.disconnect();
      window.clearInterval(pushTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [canAdSense, mode, unit, insKey, slot]);

  useEffect(() => {
    if (mode === "house") {
      setNetworkFilled(false);
      return;
    }
    if (mode === "adsjumbo" || mode === "monetag") return;
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    const check = () => {
      if (cancelled) return;
      if (mode === "adsense") {
        if (alreadyFilled(host.querySelector("ins.adsbygoogle"))) keepSpot();
        return;
      }
      if (mode === "adsterra" && adsterraFilled(host)) keepSpot();
    };
    check();
    const poll = window.setInterval(check, 400);
    const waitMs =
      slot === "vertical" ? ADSTERRA_VERTICAL_WAIT_MS : ADSTERRA_WAIT_MS;
    const fallback = window.setTimeout(() => {
      if (cancelled) return;
      check();
      if (mode === "adsterra" && !adsterraFilled(host) && !filledRef.current) {
        passSpot();
      }
    }, waitMs);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
      window.clearTimeout(fallback);
    };
  }, [mode, slot, adsterraAttempt]);

  if (collapseUntilReady && !canAdSense && mode === "house") {
    return null;
  }

  const isVertical = slot === "vertical";
  const isBanner = slot === "banner";
  const showAdSense = mode === "adsense" && canAdSense;
  const showAdsterra = mode === "adsterra" && hasAdsterra(slot);
  const showMonetag = mode === "monetag";
  const showAdsJumbo = mode === "adsjumbo" && hasAdsJumbo();

  // One stable outer shell for every mode — swapping roots was collapsing the
  // map (black half-screen) when real ads replaced house creatives.
  return (
    <div
      ref={hostRef}
      className={`mx-auto overflow-hidden overscroll-none relative ${className}`}
      style={{
        maxWidth: isBanner ? "100%" : width,
        width: isVertical ? width : "100%",
        minWidth: isVertical ? width : isBanner ? 320 : undefined,
        minHeight: isBanner ? 90 : height,
        height: isBanner ? 90 : stretch ? "100%" : height,
        maxHeight: isBanner ? 90 : stretch ? "none" : height,
        background: "#f3eee6",
        touchAction: "manipulation",
      }}
      data-lp-ad-slot={slot}
      data-lp-ad-unit={unit || undefined}
      data-lp-ad-mode={mode}
      data-lp-ad-filled={networkFilled ? "1" : "0"}
    >
      <div
        className={`absolute inset-0 z-0 ${
          networkFilled ? "pointer-events-none invisible hidden" : ""
        }`}
      >
        <HouseAd
          slot={slot}
          fillRail={fillRail}
          className="!max-w-none !w-full !h-full !min-h-0 !max-h-none !rounded-none !border-0 !shadow-none"
        />
      </div>

      {showAdSense ? (
        <ins
          key={`${reactId}-${insKey}`}
          className="adsbygoogle absolute inset-0 z-[1] m-0 max-h-full max-w-full overflow-hidden"
          style={{
            display: "block",
            width: isVertical ? `${width}px` : "100%",
            // Fixed pixel height only — never % — so AdSense cannot resize the rail/map.
            height: isBanner ? "90px" : `${height}px`,
            minWidth: isBanner ? "320px" : isVertical ? `${width}px` : "250px",
            minHeight: isBanner ? "90px" : `${height}px`,
            maxHeight: isBanner ? "90px" : `${height}px`,
            pointerEvents: networkFilled ? "auto" : "none",
            opacity: networkFilled ? 1 : 0,
          }}
          data-ad-client={client}
          data-ad-slot={unit}
          data-ad-format={isVertical ? "vertical" : isBanner ? "horizontal" : "rectangle"}
          data-full-width-responsive="false"
        />
      ) : null}

      {showAdsterra ? (
        <AdsterraBanner
          key={`adsterra-${adsterraAttempt}`}
          slot={slot}
          fillRail={fillRail}
          embed
          className={`z-[1] ${networkFilled ? "" : "pointer-events-none opacity-0"}`}
        />
      ) : null}

      {showMonetag ? (
        <MonetagBanner
          slot={slot}
          onFilled={keepSpot}
          onEmpty={passSpot}
          className={`z-[1] ${networkFilled ? "" : "pointer-events-none opacity-0"}`}
        />
      ) : null}

      {showAdsJumbo ? (
        <AdsJumboBanner
          slot={slot}
          onFilled={keepSpot}
          onEmpty={passSpot}
          className={`z-[1] ${networkFilled ? "" : "pointer-events-none opacity-0"}`}
        />
      ) : null}
    </div>
  );
}
