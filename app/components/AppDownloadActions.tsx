"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { SiteApp } from "@/lib/catalog";
import { asset } from "@/lib/paths";
import PhraseDownloadButton from "./PhraseDownloadButton";

type Props = {
  app: SiteApp;
  windowsLabel?: string;
  playLabel?: string;
};

const WEB_APP_PATHS: Record<string, string> = {
  "landplot-mapper": "/apps/landplot-mapper/web/",
};

function InProgressNotice({ message }: { message: string }) {
  return (
    <span
      role="status"
      className="fixed bottom-6 left-1/2 z-[90] -translate-x-1/2 rounded-full bg-[#0f1a2a] px-5 py-3 text-[12px] tracking-[0.12em] uppercase text-[#f4f7fb] shadow-lg"
    >
      {message}
    </span>
  );
}

export default function AppDownloadActions({
  app,
  windowsLabel = "Download for Windows",
  playLabel = "Google Play",
}: Props) {
  const [notice, setNotice] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function showInProgress() {
    if (timer.current) clearTimeout(timer.current);
    setNotice("In progress — download coming soon");
    timer.current = setTimeout(() => setNotice(""), 2600);
  }

  const wantsWindows = app.platforms.includes("windows");
  const wantsAndroid = app.platforms.includes("android");
  const inProgress = app.inProgress === true;
  const webPath = WEB_APP_PATHS[app.id];
  const webHref = webPath ? asset(webPath) : "";

  function openWebVersion() {
    if (!webHref) return;
    window.open(webHref, "_blank", "noopener,noreferrer");
  }

  return (
    <>
      <div className="flex flex-wrap gap-3">
        {inProgress ? (
          <>
            {wantsWindows && (
              <button
                type="button"
                onClick={showInProgress}
                className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#152238]/35 text-[#f4f7fb]/80 text-[12px] tracking-[0.15em] uppercase"
              >
                <Icon icon="mdi:microsoft-windows" className="w-5 h-5" />
                {windowsLabel}
              </button>
            )}
            {wantsAndroid && (
              <button
                type="button"
                onClick={showInProgress}
                className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#3d7ea6]/35 text-[#f4f7fb]/80 text-[12px] tracking-[0.15em] uppercase"
              >
                <Icon icon="mdi:google-play" className="w-5 h-5" />
                {playLabel}
              </button>
            )}
            {!wantsWindows && !wantsAndroid && (
              <button
                type="button"
                onClick={showInProgress}
                className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#152238]/35 text-[#f4f7fb]/80 text-[12px] tracking-[0.15em] uppercase"
              >
                <Icon icon="mdi:progress-clock" className="w-5 h-5" />
                In progress
              </button>
            )}
          </>
        ) : (
          <>
            {wantsWindows && <PhraseDownloadButton app={app} label={windowsLabel} />}
            {webHref ? (
              <button
                type="button"
                onClick={openWebVersion}
                className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#8C6A3D] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
              >
                <Icon icon="mdi:web" className="w-5 h-5" />
                Use online
              </button>
            ) : null}
            {wantsAndroid && app.playStoreUrl ? (
              <a
                href={app.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#3d7ea6] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
              >
                <Icon icon="mdi:google-play" className="w-5 h-5" />
                {playLabel}
              </a>
            ) : null}
          </>
        )}
      </div>
      {notice ? <InProgressNotice message={notice} /> : null}
    </>
  );
}
