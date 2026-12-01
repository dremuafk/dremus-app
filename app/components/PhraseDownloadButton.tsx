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

export default function PhraseDownloadButton({
  app,
  className,
  label = "Download for Windows",
}: Props) {
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const paused = app.downloadsPaused;
  // LandPlot Mapper installer always requires an admin-issued phrase.
  const needsPhrase =
    !!app.windowsDownloadUrl &&
    (app.requiresPhrase || app.id === "landplot-mapper");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    let reservationId = "";
    try {
      const started = await beginPhraseDownload(phrase, app.id);
      if (!started.ok) {
        setError(started.error);
        return;
      }
      reservationId = started.reservationId;
      setSuccess("Downloading installer… seat counts only after the file finishes.");

      const response = await fetch(started.downloadUrl);
      if (!response.ok) {
        await cancelPhraseDownload(reservationId);
        reservationId = "";
        setError("Could not download the installer from the site. Your phrase was not used.");
        setSuccess("");
        return;
      }

      const blob = await response.blob();
      if (!blob.size) {
        await cancelPhraseDownload(reservationId);
        reservationId = "";
        setError("The installer file was empty. Your phrase was not used.");
        setSuccess("");
        return;
      }

      const confirmed = await confirmPhraseDownload(reservationId);
      reservationId = "";
      if (!confirmed.ok) {
        setError(confirmed.error);
        setSuccess("");
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = "LandPlotMapper-Setup-1.0.0.exe";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);

      setSuccess(
        "Download complete. Enter the same phrase once when the PC app activates on that computer.",
      );
    } catch (err) {
      if (reservationId) {
        await cancelPhraseDownload(reservationId);
      }
      setSuccess("");
      setError(err instanceof Error ? err.message : "Download failed. Your phrase was not used.");
    } finally {
      setBusy(false);
    }
  }

  if (!app.windowsDownloadUrl) return null;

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
        onClick={() => setOpen(true)}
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
                  Enter the phrase code from your admin. A seat is used only after the installer
                  file finishes downloading. Each PC still needs its own activation.
                </p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="text-[#152238]">
                <Icon icon="mdi:close" className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-3">
              <input
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
                placeholder="PHRASE-CODE"
                className="h-11 rounded-xl border border-[#152238]/20 px-4 text-[#152238] uppercase tracking-wider outline-none focus:border-[#3d7ea6]"
                autoFocus
              />
              {error && <p className="text-sm text-red-700">{error}</p>}
              {success && <p className="text-sm text-emerald-800">{success}</p>}
              <button
                type="submit"
                disabled={busy}
                className="h-11 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase disabled:opacity-60"
              >
                {busy ? "Downloading…" : "Verify & download"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
