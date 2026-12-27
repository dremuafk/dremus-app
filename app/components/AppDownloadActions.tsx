"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { SiteApp } from "@/lib/catalog";
import { asset } from "@/lib/paths";
import AppInterestPrompt from "./AppInterestPrompt";
import PhraseDownloadButton from "./PhraseDownloadButton";

type Props = {
  app: SiteApp;
  windowsLabel?: string;
  playLabel?: string;
  /** Show the optional “waiting for it” prompt under actions (in-progress apps). */
  showInterestPrompt?: boolean;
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
  windowsLabel = "Windows PC",
  playLabel = "Google Play",
  showInterestPrompt = true,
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
    setNotice(
      app.id === "building-boq"
        ? "Plugin in progress — ETABS, Revit & more"
        : "In progress — download coming soon",
    );
    timer.current = setTimeout(() => setNotice(""), 2600);
  }

  const wantsWindows = app.platforms.includes("windows");
  const wantsAndroid = app.platforms.includes("android");
  const wantsWeb = app.platforms.includes("web") && Boolean(app.webAppUrl);
  const inProgress = app.inProgress === true;
  const isPlugin = app.id === "building-boq";
  const webHref = app.webAppUrl
    ? app.webAppUrl.startsWith("http")
      ? app.webAppUrl
      : asset(app.webAppUrl)
    : "";

  function openWebVersion() {
    if (!webHref) return;
    window.open(webHref, "_blank", "noopener,noreferrer");
  }

  return (
    <>
      <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-3">
        {inProgress ? (
          <button
            type="button"
            onClick={showInProgress}
            className="inline-flex items-center gap-2 whitespace-nowrap px-4 sm:px-5 h-11 rounded-[60px] bg-[#152238]/35 text-[#f4f7fb]/80 text-[12px] tracking-[0.15em] uppercase"
          >
            <Icon
              icon={isPlugin ? "mdi:puzzle-outline" : "mdi:progress-clock"}
              className="w-5 h-5 shrink-0"
            />
            {isPlugin ? "Plugin coming soon" : "In progress"}
          </button>
        ) : (
          <>
            {wantsWindows && (
              <PhraseDownloadButton
                app={app}
                label={windowsLabel}
                className="inline-flex items-center gap-2 whitespace-nowrap px-4 sm:px-5 h-11 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
              />
            )}
            {wantsWeb && webHref ? (
              <button
                type="button"
                onClick={openWebVersion}
                className="inline-flex items-center gap-2 whitespace-nowrap px-4 sm:px-5 h-11 rounded-[60px] bg-[#8C6A3D] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
              >
                <Icon icon="mdi:web" className="w-5 h-5 shrink-0" />
                Use online
              </button>
            ) : null}
            {wantsAndroid && app.playStoreUrl ? (
              <a
                href={app.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 whitespace-nowrap px-4 sm:px-5 h-11 rounded-[60px] bg-[#3d7ea6] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
              >
                <Icon icon="mdi:google-play" className="w-5 h-5 shrink-0" />
                {playLabel}
              </a>
            ) : null}
            {wantsWeb && app.id === "landplot-mapper" && webHref ? (
              <button
                type="button"
                onClick={() => {
                  const join = webHref.includes("?") ? "&" : "?";
                  const opened = window.open(`${webHref}${join}shortcut=1`, "_blank");
                  if (opened) opened.opener = null;
                  else window.location.assign(`${webHref}${join}shortcut=1`);
                }}
                className="inline-flex items-center gap-2 whitespace-nowrap px-4 sm:px-5 h-11 rounded-[60px] bg-[#111827] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
              >
                <Icon icon="mdi:apple" className="w-5 h-5 shrink-0" />
                iPhone shortcut
              </button>
            ) : null}
          </>
        )}
      </div>
      {inProgress && showInterestPrompt ? (
        <AppInterestPrompt
          appId={app.id}
          appName={app.name}
          className="mt-4 max-w-[36rem]"
        />
      ) : null}
      {notice ? <InProgressNotice message={notice} /> : null}
    </>
  );
}
