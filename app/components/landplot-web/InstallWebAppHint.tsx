"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { asset, basePath } from "@/lib/paths";

const DISMISS_KEY = "landplot-web-install-hint-v1";
const ink = "#1F4E5F";

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export default function InstallWebAppHint() {
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);
  const [installEvent, setInstallEvent] = useState<Event | null>(null);

  useEffect(() => {
    const start = `${window.location.origin}${basePath}/apps/landplot-mapper/web/`;
    const manifest = {
      name: "LandPlot Mapper",
      short_name: "LandPlot",
      description: "Map land plots, save coordinates, and export reports.",
      start_url: start,
      scope: start,
      display: "standalone",
      background_color: "#F7F5F2",
      theme_color: "#1F4E5F",
      icons: [
        {
          src: `${window.location.origin}${asset("/apps/landplot-mapper/icon-512.png")}`,
          sizes: "512x512",
          type: "image/png",
        },
      ],
    };
    const blob = new Blob([JSON.stringify(manifest)], {
      type: "application/manifest+json",
    });
    const href = URL.createObjectURL(blob);
    let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "manifest";
      document.head.appendChild(link);
    }
    link.href = href;

    const apple = document.querySelector('meta[name="apple-mobile-web-app-capable"]');
    if (!apple) {
      const capable = document.createElement("meta");
      capable.name = "apple-mobile-web-app-capable";
      capable.content = "yes";
      document.head.appendChild(capable);
      const title = document.createElement("meta");
      title.name = "apple-mobile-web-app-title";
      title.content = "LandPlot Mapper";
      document.head.appendChild(title);
      const icon = document.createElement("link");
      icon.rel = "apple-touch-icon";
      icon.href = asset("/apps/landplot-mapper/icon-512.png");
      document.head.appendChild(icon);
    }

    if ("serviceWorker" in navigator) {
      const swUrl = `${basePath}/apps/landplot-mapper/web/sw.js`;
      void navigator.serviceWorker.register(swUrl, {
        scope: `${basePath}/apps/landplot-mapper/web/`,
      });
    }

    if (isStandalone()) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === "seen") return;
    } catch {
      /* private mode */
    }
    const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    setIos(isIos());
    if (phone) setVisible(true);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      URL.revokeObjectURL(href);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, "seen");
    } catch {
      /* ignore */
    }
  };

  const install = async () => {
    const promptEvent = installEvent as
      | (Event & { prompt?: () => Promise<void> })
      | null;
    if (promptEvent?.prompt) {
      await promptEvent.prompt();
      dismiss();
    }
  };

  return (
    <div className="fixed left-3 right-3 bottom-[calc(5.6rem+env(safe-area-inset-bottom))] z-[45] rounded-2xl border border-[#E2DDD4] bg-white shadow-lg p-3">
      <div className="flex items-start gap-2">
        <Icon icon="mdi:cellphone-arrow-down" className="w-6 h-6 shrink-0" style={{ color: ink }} />
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-bold">Keep LandPlot Mapper on this phone</p>
          <p className="text-[12px] opacity-75 mt-1">
            {ios
              ? "On iPhone, open this page in Safari, tap Share, then Add to Home Screen. The mapper then opens like an app."
              : "Install the web app to open LandPlot Mapper from your home screen."}
          </p>
          <div className="flex gap-2 mt-2">
            {!ios && installEvent ? (
              <button
                type="button"
                onClick={() => void install()}
                className="h-9 px-3 rounded-lg text-white text-[12px] font-semibold"
                style={{ background: ink }}
              >
                Install
              </button>
            ) : null}
            <button
              type="button"
              onClick={dismiss}
              className="h-9 px-3 rounded-lg border text-[12px]"
              style={{ borderColor: ink, color: ink }}
            >
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
