"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { dismissAdsNotice, readAdsNoticeDismissed } from "@/lib/consent";
import { isLandPlotMapperWeb } from "@/lib/landplot-web/mapper-path";
import { useLang } from "./LanguageProvider";

export default function CookieConsentBanner() {
  const { tx } = useLang();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setVisible(isLandPlotMapperWeb(pathname) && !readAdsNoticeDismissed());
  }, [pathname]);

  useEffect(() => {
    const node = document.createElement("div");
    node.id = "dremu-ads-notice-host";
    document.documentElement.appendChild(node);
    setHost(node);

    const keepOnTop = () => {
      if (document.documentElement.lastElementChild !== node) {
        document.documentElement.appendChild(node);
      }
    };
    const observer = new MutationObserver(keepOnTop);
    observer.observe(document.documentElement, { childList: true });

    return () => {
      observer.disconnect();
      node.remove();
    };
  }, []);

  if (!visible || !host) return null;

  return createPortal(
    <div
      role="status"
      aria-labelledby="cookie-consent-title"
      className="fixed bottom-20 left-4 right-4 z-[2147483647] mx-auto max-w-[640px] rounded-2xl border border-[#2f4563] bg-[#0f1a2a] p-5 text-[#f4f7fb] shadow-2xl md:bottom-6"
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
      <div className="mt-4">
        <button
          type="button"
          className="h-10 rounded-[60px] bg-[#3d7ea6] px-5 text-[12px] tracking-[0.14em] uppercase"
          onClick={() => {
            dismissAdsNotice();
            setVisible(false);
          }}
        >
          {tx("cookieOk")}
        </button>
      </div>
    </div>,
    host,
  );
}
