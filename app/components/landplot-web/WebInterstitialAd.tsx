"use client";

import { useEffect, useState } from "react";
import { loadAdsterraSocialBar } from "@/lib/adsterra";
import { adsAllowed } from "@/lib/consent";
import { bindWebInterstitial } from "@/lib/landplot-web/web-interstitial";
import WebAdSlot from "./WebAdSlot";

/** Full-page interstitial shown before export / save-file / report PDF. */
export default function WebInterstitialAd() {
  const [open, setOpen] = useState(false);
  const [finish, setFinish] = useState<(() => void) | null>(null);

  useEffect(() => {
    bindWebInterstitial((done) => {
      setFinish(() => done);
      setOpen(true);
    });
    return () => bindWebInterstitial(null);
  }, []);

  useEffect(() => {
    if (!open || !adsAllowed()) return;
    loadAdsterraSocialBar();
  }, [open]);

  if (!open) return null;

  const close = () => {
    setOpen(false);
    finish?.();
    setFinish(null);
  };

  return (
    <div
      className="fixed inset-0 z-[20000] bg-black flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Advertisement"
    >
      <div className="shrink-0 px-4 py-3 flex items-center justify-between text-white">
        <p className="text-[12px] uppercase tracking-[0.14em] opacity-80">
          Advertisement
        </p>
        <button
          type="button"
          onClick={close}
          className="h-10 px-4 rounded-lg text-[13px] font-semibold bg-white"
          style={{ color: "#1F4E5F" }}
        >
          Close and continue
        </button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center p-4 bg-[#111]">
        <WebAdSlot slot="rectangle" />
      </div>
      <p className="shrink-0 px-4 py-3 text-[12px] text-white/70 text-center">
        This ad supports the free online mapper. Close it to continue the export.
      </p>
    </div>
  );
}
