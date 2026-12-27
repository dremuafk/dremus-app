"use client";

import { useEffect, useState } from "react";
import {
  fullscreenNetworkFrames,
  lowerFullscreenNetworkFrames,
  networkInterstitialVisible,
  restoreFullscreenNetworkFrames,
  suppressFullscreenNetworkFrames,
} from "@/lib/adsterra";
import { adsAllowed } from "@/lib/consent";
import { loadMonetagVignette } from "@/lib/monetag";
import { bindWebInterstitial } from "@/lib/landplot-web/web-interstitial";
import WebInterstitialFill from "./WebInterstitialFill";

const NETWORK_WAIT_MS = 7000;

/** Full-screen interstitial shown before export / save-file / report PDF. */
export default function WebInterstitialAd() {
  const [open, setOpen] = useState(false);
  const [finish, setFinish] = useState<(() => void) | null>(null);
  const [phase, setPhase] = useState<"wait" | "network" | "house" | "done">(
    "wait",
  );

  useEffect(() => {
    bindWebInterstitial((done) => {
      setFinish(() => done);
      setOpen(true);
    });
    return () => bindWebInterstitial(null);
  }, []);

  useEffect(() => {
    if (!open) return;
    if (!adsAllowed()) {
      setOpen(false);
      setPhase("wait");
      finish?.();
      setFinish(null);
      return;
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Social Bar already injects a full-page iframe for a small card.
    // That leftover must not count as the export fullscreen ad.
    const monetagLoaded = Boolean(
      document.querySelector("script[data-lp-monetag]"),
    );
    const vignetteAlreadyOnScreen =
      monetagLoaded && networkInterstitialVisible();
    if (vignetteAlreadyOnScreen) {
      setPhase("network");
    } else {
      const baseline = fullscreenNetworkFrames();
      suppressFullscreenNetworkFrames(baseline);
      setPhase("wait");
      loadMonetagVignette({ reload: monetagLoaded });
    }

    let sawNetwork = false;
    const started = Date.now();
    const sync = () => {
      if (networkInterstitialVisible()) {
        sawNetwork = true;
        lowerFullscreenNetworkFrames();
        setPhase("network");
        return;
      }
      setPhase((current) => {
        if (sawNetwork || current === "network") return "done";
        if (current === "wait" && Date.now() - started > NETWORK_WAIT_MS) {
          return "house";
        }
        return current;
      });
    };

    const timer = window.setInterval(sync, 200);
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class"],
    });

    return () => {
      document.body.style.overflow = previous;
      window.clearInterval(timer);
      observer.disconnect();
      restoreFullscreenNetworkFrames();
    };
  }, [open]);

  if (!open) return null;

  const close = () => {
    setOpen(false);
    setPhase("wait");
    finish?.();
    setFinish(null);
  };

  const waiting = phase === "wait";
  const network = phase === "network";
  const canClose = phase === "network" || phase === "house" || phase === "done";

  return (
    <div
      className={`fixed inset-0 ${
        network
          ? "z-[2147483646] bg-transparent pointer-events-none"
          : "z-[2147483646]"
      }`}
      style={
        network
          ? undefined
          : { background: "#1F4E5F" }
      }
      role="dialog"
      aria-modal="true"
      aria-label="Advertisement"
      data-lp-interstitial="1"
      data-lp-interstitial-phase={phase}
    >
      {phase === "house" ? <WebInterstitialFill /> : null}
      {waiting ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
          <p className="text-[12px] uppercase tracking-[0.16em] text-white/80">
            Advertisement
          </p>
          <p className="text-[20px] font-semibold">Loading advertisement…</p>
          <p className="text-[13px] text-white/75">
            Please wait. Export continues after the ad.
          </p>
        </div>
      ) : null}
      {phase === "done" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white bg-[#1F4E5F]">
          <p className="text-[12px] uppercase tracking-[0.16em] text-white/80">
            Advertisement
          </p>
          <p className="text-[20px] font-semibold">Continue export</p>
          <p className="text-[13px] text-white/75">
            Close this screen to finish saving the file.
          </p>
        </div>
      ) : null}
      {canClose ? (
        <div className="absolute inset-x-0 top-0 z-[2147483647] flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/80 to-transparent pointer-events-auto">
          <p className="text-[12px] uppercase tracking-[0.14em] text-white/85">
            Advertisement
          </p>
          <button
            type="button"
            onClick={close}
            className="relative z-[2147483647] h-11 px-4 rounded-lg text-[13px] font-semibold bg-white"
            style={{ color: "#1F4E5F" }}
          >
            Close and continue
          </button>
        </div>
      ) : (
        <div className="absolute inset-x-0 top-0 z-[2147483647] flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/80 to-transparent pointer-events-none">
          <p className="text-[12px] uppercase tracking-[0.14em] text-white/85">
            Advertisement
          </p>
        </div>
      )}
    </div>
  );
}
