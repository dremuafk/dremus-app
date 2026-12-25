"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import {
  beginPhraseDownload,
  cancelPhraseDownload,
  confirmPhraseDownload,
  type SiteApp,
} from "@/lib/catalog";

type Props = {
  app: SiteApp;
  className?: string;
  label?: string;
};

function installerFileName(downloadUrl: string): string {
  try {
    const path = new URL(downloadUrl, window.location.href).pathname;
    const name = path.split("/").filter(Boolean).pop();
    if (name && /\.exe$/i.test(name)) return decodeURIComponent(name);
  } catch {
    /* ignore */
  }
  return "LandPlotMapper-Setup.exe";
}

export default function PhraseDownloadButton({
  app,
  className,
  label = "Windows PC",
}: Props) {
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const paused = app.downloadsPaused;
  const inProgress = app.inProgress === true;
  // LandPlot Mapper installer always requires an admin-issued phrase.
  const needsPhrase =
    app.platforms.includes("windows") &&
    (app.requiresPhrase || app.id === "landplot-mapper" || !!app.windowsDownloadUrl);

  function resetForm() {
    setPhrase("");
    setError("");
    setStatus("");
    setBusy(false);
  }

  function closeModal() {
    setOpen(false);
    resetForm();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setStatus("Checking phrase…");
    let reservationId = "";
    try {
      const started = await beginPhraseDownload(phrase, app.id);
      if (!started.ok) {
        setError(started.error);
        setStatus("");
        setBusy(false);
        return;
      }
      reservationId = started.reservationId;
      setStatus("Starting download…");

      // Fetch the installer, then hand it to the browser download UI.
      // (Direct <a download> often fails for cross-origin Storage / CDN URLs.)
      let blob: Blob | null = null;
      try {
        const response = await fetch(started.downloadUrl);
        if (response.ok) blob = await response.blob();
      } catch {
        blob = null;
      }

      if (!blob || !blob.size) {
        // Cross-origin signed URLs may block fetch; opening the short-lived link still downloads.
        const confirmed = await confirmPhraseDownload(reservationId);
        reservationId = "";
        if (!confirmed.ok) {
          setError(confirmed.error);
          setStatus("");
          setBusy(false);
          return;
        }
        const a = document.createElement("a");
        a.href = started.downloadUrl;
        a.download = installerFileName(started.downloadUrl);
        a.rel = "noopener";
        a.target = "_blank";
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => {
          closeModal();
        }, 450);
        return;
      }

      const confirmed = await confirmPhraseDownload(reservationId);
      reservationId = "";
      if (!confirmed.ok) {
        setError(confirmed.error);
        setStatus("");
        setBusy(false);
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = installerFileName(started.downloadUrl);
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Revoke after the browser has a chance to start the save dialog.
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);

      setStatus("Starting download…");
      // Close as soon as the browser download has been triggered — do not sit open.
      window.setTimeout(() => {
        closeModal();
      }, 450);
    } catch (err) {
      if (reservationId) {
        await cancelPhraseDownload(reservationId);
      }
      setStatus("");
      setError(err instanceof Error ? err.message : "Download failed. Your phrase was not used.");
      setBusy(false);
    }
  }

  if (inProgress) return null;
  if (!app.platforms.includes("windows") && !app.windowsDownloadUrl) return null;

  if (paused) {
    return (
      <span className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#152238]/40 text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase cursor-not-allowed">
        <Icon icon="mdi:pause-circle-outline" className="w-5 h-5" />
        Downloads paused
      </span>
    );
  }

  if (!needsPhrase) {
    return (
      <a
        href={app.windowsDownloadUrl}
        className={
          className ||
          "inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
        }
      >
        <Icon icon="mdi:microsoft-windows" className="w-5 h-5" />
        {label}
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          resetForm();
          setOpen(true);
        }}
        className={
          className ||
          "inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
        }
      >
        <Icon icon="mdi:microsoft-windows" className="w-5 h-5" />
        {label}
      </button>

      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#f4f7fb] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/60">Windows PC</p>
                <h3 className="mt-1 text-xl font-medium text-[#152238]">{app.name}</h3>
                <p className="mt-2 text-sm text-[#152238]/75">
                  Enter your phrase code. When the installer is ready, the download starts and this
                  window closes. Use the same phrase once to activate that PC.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  if (!busy) closeModal();
                }}
                disabled={busy}
                className="text-[#152238] disabled:opacity-40"
              >
                <Icon icon="mdi:close" className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-3">
              <label className="flex flex-col gap-2">
                <span className="text-[11px] tracking-[0.16em] uppercase text-[#152238]/70">
                  Phrase code
                </span>
                <input
                  value={phrase}
                  onChange={(e) => setPhrase(e.target.value)}
                  placeholder="PHRASE-CODE"
                  disabled={busy}
                  autoComplete="off"
                  className="h-11 rounded-xl border border-[#152238]/20 px-4 text-[#152238] uppercase tracking-wider outline-none focus:border-[#3d7ea6] disabled:opacity-60"
                  autoFocus
                />
              </label>
              {error && <p className="text-sm text-red-700">{error}</p>}
              {status && <p className="text-sm text-emerald-800">{status}</p>}
              <button
                type="submit"
                disabled={busy || !phrase.trim()}
                className="h-11 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase disabled:opacity-60"
              >
                {busy ? status || "Starting download…" : "Verify & download"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
