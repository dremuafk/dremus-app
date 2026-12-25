"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readCookieConsent, writeCookieConsent, type CookieConsent } from "@/lib/consent";
import { useLang } from "./LanguageProvider";

export default function CookieConsentBanner() {
  const { tx } = useLang();
  const [choice, setChoice] = useState<CookieConsent | null | "pending">("pending");

  useEffect(() => {
    setChoice(readCookieConsent());
  }, []);

  if (choice === "pending" || choice) return null;

  return (
    <div
      role="dialog"
      aria-labelledby="cookie-consent-title"
      className="fixed bottom-4 left-4 right-4 z-[95] mx-auto max-w-[640px] rounded-2xl border border-[#2f4563] bg-[#0f1a2a] p-5 text-[#f4f7fb] shadow-2xl"
    >
      <p id="cookie-consent-title" className="text-sm font-medium">
        {tx("cookieTitle")}
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-[#d5deea]">{tx("cookieBody")}</p>
      <p className="mt-2 text-[12px] text-[#a8b6c8]">
        <Link href="/privacy/" className="underline hover:text-white">
          Privacy
        </Link>
        {" · "}
        <Link href="/terms/" className="underline hover:text-white">
          Terms
        </Link>
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          className="h-10 rounded-[60px] bg-[#3d7ea6] px-5 text-[12px] tracking-[0.14em] uppercase"
          onClick={() => {
            writeCookieConsent("accepted");
            setChoice("accepted");
          }}
        >
          {tx("accept")}
        </button>
        <button
          type="button"
          className="h-10 rounded-[60px] border border-white/30 px-5 text-[12px] tracking-[0.14em] uppercase"
          onClick={() => {
            writeCookieConsent("rejected");
            setChoice("rejected");
          }}
        >
          {tx("reject")}
        </button>
      </div>
    </div>
  );
}
