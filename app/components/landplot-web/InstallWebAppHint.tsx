"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import {
  iosBrowser,
  isIosDevice,
  isStandaloneApp,
  type IosBrowser,
} from "@/lib/landplot-web/install-app";
import { asset } from "@/lib/paths";

const ink = "#1F4E5F";
const highlight = "#F5C518";

function ensureHeadTags() {
  const manifestHref = asset("/apps/landplot-mapper/web/manifest.webmanifest");
  let manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifest) {
    manifest = document.createElement("link");
    manifest.rel = "manifest";
    document.head.appendChild(manifest);
  }
  manifest.href = manifestHref;

  const appleIconHref = asset("/apps/landplot-mapper/icon-512.png");
  let appleIcon = document.querySelector<HTMLLinkElement>(
    'link[rel="apple-touch-icon"]',
  );
  if (!appleIcon) {
    appleIcon = document.createElement("link");
    appleIcon.rel = "apple-touch-icon";
    document.head.appendChild(appleIcon);
  }
  appleIcon.href = appleIconHref;

  if (!document.querySelector('meta[name="apple-mobile-web-app-capable"]')) {
    const capable = document.createElement("meta");
    capable.name = "apple-mobile-web-app-capable";
    capable.content = "yes";
    document.head.appendChild(capable);
  }
  if (!document.querySelector('meta[name="apple-mobile-web-app-title"]')) {
    const title = document.createElement("meta");
    title.name = "apple-mobile-web-app-title";
    title.content = "LandPlot Mapper";
    document.head.appendChild(title);
  }
  if (!document.querySelector('meta[name="mobile-web-app-capable"]')) {
    const mobile = document.createElement("meta");
    mobile.name = "mobile-web-app-capable";
    mobile.content = "yes";
    document.head.appendChild(mobile);
  }
}

function registerWorker() {
  if (!("serviceWorker" in navigator)) return;
  const swUrl = `${asset("/apps/landplot-mapper/web/sw.js")}`;
  void navigator.serviceWorker.register(swUrl, {
    scope: `${asset("/apps/landplot-mapper/web/")}`,
  });
}

function wantsShortcutCoach(): boolean {
  const params = new URLSearchParams(window.location.search);
  return params.get("shortcut") === "1" || params.get("install") === "1";
}

type CoachStep = "safari" | "share" | "add-row" | "confirm";

function firstStep(ios: boolean, browser: IosBrowser): CoachStep {
  if (ios && browser !== "safari") return "safari";
  return "share";
}

export default function InstallWebAppHint() {
  const [coachOpen, setCoachOpen] = useState(false);
  const [step, setStep] = useState<CoachStep>("share");
  const [ios, setIos] = useState(false);
  const [browser, setBrowser] = useState<IosBrowser>("other");

  useEffect(() => {
    ensureHeadTags();
    registerWorker();

    if (isStandaloneApp()) return;
    setIos(isIosDevice());
    const nextBrowser = iosBrowser();
    setBrowser(nextBrowser);
    if (wantsShortcutCoach()) {
      setStep(firstStep(isIosDevice(), nextBrowser));
      setCoachOpen(true);
    }
  }, []);

  if (!coachOpen) return null;

  const close = () => setCoachOpen(false);

  return (
    <div
      className="fixed inset-0 z-[10060] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-labelledby="landplot-shortcut-title"
    >
      <div className="absolute inset-0 bg-black/80" onClick={close} />

      <div className="relative z-10 mx-3 mt-[max(0.75rem,env(safe-area-inset-top))] flex justify-end">
        <button
          type="button"
          onClick={close}
          className="h-10 px-3 rounded-full bg-white/95 text-[12px] font-semibold"
          style={{ color: ink }}
        >
          Close
        </button>
      </div>

      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 pt-3 pb-4">
        <div
          className="mx-auto w-full max-w-md rounded-2xl bg-white p-4 shadow-xl"
          style={{ color: ink }}
        >
          <p className="text-[10px] tracking-[0.18em] uppercase opacity-70">
            iPhone shortcut
          </p>
          <h2
            id="landplot-shortcut-title"
            className="text-[20px] font-black leading-tight mt-1"
          >
            {step === "safari"
              ? "Open this page in Safari"
              : step === "share"
                ? "Tap the Safari Share button"
                : step === "add-row"
                  ? "Tap Add to Home Screen"
                  : "Tap Add"}
          </h2>
          <p className="text-[13px] leading-relaxed mt-2 opacity-85">
            {step === "safari"
              ? "The Home Screen shortcut is made in Safari. Use the ••• or Share menu in this browser, then choose Open in Safari. After Safari opens, tap Share."
              : step === "share"
                ? "The online mapper is open. Follow the arrow to Safari’s Share button: a square with an arrow pointing up. On iPhone it sits in the Safari bar at the bottom of the screen."
                : step === "add-row"
                  ? "Safari’s Share list is open. Scroll if needed, then tap the row with the plus icon: Add to Home Screen."
                  : "Keep the name LandPlot Mapper, then tap Add in the top-right corner. The icon appears on the Home Screen."}
          </p>

          {step === "add-row" ? (
            <div className="mt-4 rounded-2xl border-2 border-[#F5C518] bg-[#111827] text-white overflow-hidden shadow-[0_0_0_6px_rgba(245,197,24,0.28)]">
              <p className="px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-white/60">
                Safari Share list
              </p>
              <div className="px-3 py-2 text-[13px] opacity-50">Copy</div>
              <div className="px-3 py-2 text-[13px] opacity-50">Add Bookmark</div>
              <div className="mx-2 mb-2 flex items-center gap-3 rounded-xl bg-[#F5C518] px-3 py-3 text-[#111827]">
                <span className="w-9 h-9 rounded-lg bg-white inline-flex items-center justify-center">
                  <Icon icon="mdi:plus-box-outline" className="w-6 h-6" />
                </span>
                <span className="font-bold text-[15px]">Add to Home Screen</span>
                <Icon icon="mdi:arrow-left-bold" className="w-6 h-6 ml-auto animate-pulse" />
              </div>
            </div>
          ) : null}

          {step === "confirm" ? (
            <div className="mt-4 rounded-2xl border border-[#E2DDD4] bg-[#F7F5F2] p-3">
              <div className="flex items-center justify-between text-[13px]">
                <span className="opacity-60">Cancel</span>
                <span className="font-semibold">LandPlot Mapper</span>
                <span
                  className="rounded-lg px-3 py-1 font-black text-[#111827] shadow-[0_0_0_4px_rgba(245,197,24,0.45)]"
                  style={{ background: highlight }}
                >
                  Add
                </span>
              </div>
            </div>
          ) : null}

          {!ios ? (
            <p className="text-[12px] leading-relaxed mt-3 opacity-75">
              These taps happen on the iPhone. Open this same page in iPhone
              Safari, then follow the arrow.
            </p>
          ) : null}

          {ios && browser !== "safari" && step !== "safari" ? (
            <p className="text-[12px] leading-relaxed mt-3 opacity-75">
              If Share is missing, copy the address, open Safari, paste it, then
              tap Share.
            </p>
          ) : null}

          <div className="flex gap-2 mt-4">
            {step !== "safari" && step !== "share" ? (
              <button
                type="button"
                onClick={() =>
                  setStep(step === "confirm" ? "add-row" : "share")
                }
                className="h-11 flex-1 rounded-xl border text-[13px] font-semibold"
                style={{ borderColor: ink, color: ink }}
              >
                Back
              </button>
            ) : null}
            {step === "confirm" ? (
              <button
                type="button"
                onClick={close}
                className="h-11 flex-[1.4] rounded-xl text-white text-[13px] font-semibold"
                style={{ background: ink }}
              >
                Done
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setStep(
                    step === "safari"
                      ? "share"
                      : step === "share"
                        ? "add-row"
                        : "confirm",
                  )
                }
                className="h-11 flex-[1.4] rounded-xl text-white text-[13px] font-semibold"
                style={{ background: ink }}
              >
                {step === "share" ? "I tapped Share" : "Next"}
              </button>
            )}
          </div>
        </div>
      </div>

      {step === "share" || step === "safari" ? (
        <div className="relative z-10 pointer-events-none px-4 pb-[max(0.4rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-md flex-col items-center">
            <p
              className="mb-1 rounded-full px-3 py-1 text-[12px] font-black uppercase tracking-[0.12em] text-[#111827] shadow-[0_0_0_5px_rgba(245,197,24,0.35)]"
              style={{ background: highlight }}
            >
              {step === "safari" ? "Then tap Share" : "Tap Share"}
            </p>
            <Icon
              icon="mdi:arrow-down-bold"
              className="w-12 h-12 animate-bounce"
              style={{ color: highlight }}
            />
            <div className="mt-1 w-full rounded-2xl border-2 border-[#F5C518] bg-[#1c1c1e] px-3 py-2 shadow-[0_0_18px_rgba(245,197,24,0.55)]">
              <div className="flex items-center justify-between text-white/70">
                <Icon icon="mdi:chevron-left" className="w-6 h-6" />
                <Icon icon="mdi:chevron-right" className="w-6 h-6" />
                <span
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl"
                  style={{ background: highlight, color: "#111827" }}
                >
                  <span className="absolute inset-0 rounded-xl animate-ping bg-[#F5C518]/70" />
                  <Icon icon="mdi:export-variant" className="relative w-7 h-7" />
                </span>
                <Icon icon="mdi:book-outline" className="w-6 h-6" />
                <Icon icon="mdi:checkbox-multiple-blank-outline" className="w-6 h-6" />
              </div>
              <p className="mt-1 text-center text-[11px] font-semibold text-[#F5C518]">
                Safari Share button
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
