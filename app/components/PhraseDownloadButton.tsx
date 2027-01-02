"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import {
  beginPhraseDownload,
  cancelPhraseDownload,
  confirmPhraseDownload,
  formatLicensePrice,
  requestTrialPhrase,
  type SiteApp,
} from "@/lib/catalog";

type Props = {
  app: SiteApp;
  className?: string;
  label?: string;
};

type TrialState = {
  code: string;
  expiresAt: number;
};

function triggerBlobDownload(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

function trialTicketBlob(
  appId: string,
  confirmed: {
    trial?: boolean;
    activationToken?: string;
    phraseCode?: string;
    licenseExpiresAt?: string | null;
  },
): Blob | null {
  if (!confirmed.trial || !confirmed.activationToken) return null;
  return new Blob(
    [
      JSON.stringify(
        {
          appId,
          activationToken: confirmed.activationToken,
          phraseCode: confirmed.phraseCode || "",
          licenseExpiresAt: confirmed.licenseExpiresAt || "",
        },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
}

function installerFileName(app: SiteApp): string {
  if (app.id === "landplot-mapper") {
    return app.version ? `LandPlotMapper-Setup-${app.version}.exe` : "LandPlotMapper-Setup.exe";
  }
  return `${app.id}-Setup.exe`;
}

async function fetchInstallerBlob(downloadUrl: string): Promise<Blob> {
  const response = await fetch(downloadUrl);
  const contentType = String(response.headers.get("content-type") || "").toLowerCase();
  if (!response.ok || contentType.includes("application/json")) {
    let message = "The installer is not available for download yet.";
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* keep default */
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const magic = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (blob.size < 1024 * 1024 || magic[0] !== 0x4d || magic[1] !== 0x5a) {
    throw new Error("The download was not the Windows installer. Try again.");
  }
  return blob;
}

function trialStorageKey(appId: string): string {
  return `trial-phrase:${appId}`;
}

function readStoredTrial(appId: string): TrialState | null {
  try {
    const raw = sessionStorage.getItem(trialStorageKey(appId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { code?: string; expiresAt?: number };
    const code = String(parsed.code || "").trim();
    const expiresAt = Number(parsed.expiresAt || 0);
    if (!code || !expiresAt) return null;
    return { code, expiresAt };
  } catch {
    return null;
  }
}

function writeStoredTrial(appId: string, trial: TrialState | null) {
  try {
    if (!trial) sessionStorage.removeItem(trialStorageKey(appId));
    else sessionStorage.setItem(trialStorageKey(appId), JSON.stringify(trial));
  } catch {
    /* ignore */
  }
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function PhraseDownloadButton({
  app,
  className,
  label = "Windows PC",
}: Props) {
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [trialBusy, setTrialBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [trial, setTrial] = useState<TrialState | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [downloadFinished, setDownloadFinished] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [installerBlob, setInstallerBlob] = useState<Blob | null>(null);
  const [trialTicket, setTrialTicket] = useState<Blob | null>(null);
  const priceLabel = formatLicensePrice(app);
  const hasPhrase = !!phrase.trim();

  const paused = app.downloadsPaused;
  const inProgress = app.inProgress === true;
  // LandPlot Mapper installer always requires an admin-issued phrase.
  const needsPhrase =
    app.platforms.includes("windows") &&
    (app.requiresPhrase || app.id === "landplot-mapper" || !!app.windowsDownloadUrl);

  const trialSecondsLeft = trial ? Math.ceil((trial.expiresAt - now) / 1000) : 0;
  const trialExpired = !!trial && trialSecondsLeft <= 0;
  const trialActive = !!trial && trialSecondsLeft > 0;

  useEffect(() => {
    if (!open || !trial) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [open, trial]);

  useEffect(() => {
    if (!trialExpired) return;
    writeStoredTrial(app.id, null);
  }, [trialExpired, app.id]);

  function resetForm() {
    setPhrase("");
    setError("");
    setStatus("");
    setBusy(false);
    setTrialBusy(false);
    setDownloadFinished(false);
    setPayOpen(false);
    setInstallerBlob(null);
    setTrialTicket(null);
  }

  function closeModal() {
    setOpen(false);
    resetForm();
  }

  function openModal() {
    resetForm();
    const stored = readStoredTrial(app.id);
    if (stored && stored.expiresAt > Date.now()) {
      setTrial(stored);
      setPhrase(stored.code);
      setNow(Date.now());
    } else {
      setTrial(null);
      writeStoredTrial(app.id, null);
    }
    setOpen(true);
  }

  async function onRequestTrial() {
    if (busy || trialBusy) return;
    setTrialBusy(true);
    setError("");
    setStatus("Creating a trial phrase…");
    try {
      const issued = await requestTrialPhrase(app.id);
      if (!issued.ok) {
        setError(issued.error);
        setStatus("");
        setTrialBusy(false);
        return;
      }
      const nextTrial = {
        code: issued.phraseCode,
        expiresAt: Date.now() + issued.expiresInSeconds * 1000,
      };
      setTrial(nextTrial);
      setPhrase(issued.phraseCode);
      setNow(Date.now());
      writeStoredTrial(app.id, nextTrial);
      setStatus("Trial phrase ready. Download within 5 minutes.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create a trial phrase.");
      setStatus("");
    } finally {
      setTrialBusy(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!phrase.trim()) {
      setPayOpen(true);
      return;
    }
    if (trial && phrase.trim().toUpperCase() === trial.code && trialExpired) {
      setError("That trial phrase expired. Request a new trial phrase.");
      return;
    }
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
      setStatus("Downloading the Windows installer…");

      const blob = await fetchInstallerBlob(started.downloadUrl);
      const confirmed = await confirmPhraseDownload(reservationId);
      reservationId = "";
      if (!confirmed.ok) {
        setError(confirmed.error);
        setStatus("");
        setBusy(false);
        return;
      }

      const ticket = trialTicketBlob(app.id, confirmed);
      setInstallerBlob(blob);
      setTrialTicket(ticket);
      triggerBlobDownload(blob, installerFileName(app));
      if (ticket) {
        window.setTimeout(() => {
          triggerBlobDownload(ticket, `DremuTrial-${app.id}.json`);
        }, 400);
      }

      writeStoredTrial(app.id, null);
      setBusy(false);
      setDownloadFinished(true);
      setStatus(
        confirmed.trial
          ? "The Windows installer is downloading. Keep the trial activation file in Downloads, then tap X to close."
          : "The Windows installer is downloading. Tap X to close.",
      );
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
        onClick={openModal}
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
          <div className="w-full max-w-lg rounded-2xl bg-[#f4f7fb] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/60">Windows PC</p>
                <h3 className="mt-1 text-xl font-medium text-[#152238]">{app.name}</h3>
                <p className="mt-2 text-lg font-black text-[#152238]">{priceLabel}</p>
                <p className="mt-2 text-sm text-[#152238]/75">
                  Paid checkout is under maintenance. Request a trial phrase, or enter a phrase
                  code you already have. If this PC already has the app and the license ended,
                  open the app and request a new phrase there. That renewal phrase works only
                  on the same computer.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  if ((!busy && !trialBusy) || downloadFinished) closeModal();
                }}
                disabled={(busy || trialBusy) && !downloadFinished}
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
                  disabled={busy || downloadFinished}
                  autoComplete="off"
                  className="h-11 rounded-xl border border-[#152238]/20 px-4 text-[#152238] uppercase tracking-wider outline-none focus:border-[#3d7ea6] disabled:opacity-60"
                  autoFocus
                />
              </label>

              {trialActive && (
                <div className="rounded-xl border border-[#3d7ea6]/30 bg-white px-4 py-3 text-sm text-[#152238]">
                  <p className="font-medium">Trial phrase: {trial?.code}</p>
                  <p className="mt-1 text-[#152238]/75">
                    Use this code in the next{" "}
                    <span className="font-mono font-medium">{formatCountdown(trialSecondsLeft)}</span>
                    . Download for a first install, or enter it in the installed app to extend
                    an ended license.
                  </p>
                </div>
              )}
              {trialExpired && (
                <p className="text-sm text-red-700">
                  That trial phrase expired. Request a new trial phrase to download.
                </p>
              )}

              {error && <p className="text-sm text-red-700">{error}</p>}
              {status && <p className="text-sm text-emerald-800">{status}</p>}
              {downloadFinished && installerBlob && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(installerBlob, installerFileName(app))}
                    className="h-11 flex-1 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.12em] uppercase"
                  >
                    Download installer again
                  </button>
                  {trialTicket && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerBlobDownload(trialTicket, `DremuTrial-${app.id}.json`)
                      }
                      className="h-11 flex-1 rounded-[60px] border border-[#152238] text-[#152238] text-[12px] tracking-[0.12em] uppercase"
                    >
                      Save trial file again
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="submit"
                  disabled={
                    busy ||
                    trialBusy ||
                    downloadFinished ||
                    (hasPhrase && trialExpired && phrase.trim().toUpperCase() === trial?.code)
                  }
                  className="h-11 flex-1 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase disabled:opacity-60"
                >
                  {busy
                    ? status || "Starting download…"
                    : hasPhrase
                      ? "Verify & download"
                      : "Buy"}
                </button>
                <button
                  type="button"
                  onClick={() => void onRequestTrial()}
                  disabled={busy || trialBusy || trialActive || downloadFinished}
                  className="h-11 flex-1 rounded-[60px] border border-[#152238] text-[#152238] text-[12px] tracking-[0.12em] uppercase disabled:opacity-60"
                >
                  {trialBusy
                    ? "Requesting…"
                    : trialExpired
                      ? "Request again"
                      : "Request trial phrase"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {payOpen ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#f4f7fb] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/60">
                  Under maintenance
                </p>
                <h3 className="mt-1 text-xl font-medium text-[#152238]">Buying is paused</h3>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPayOpen(false)}
                className="text-[#152238]"
              >
                <Icon icon="mdi:close" className="w-6 h-6" />
              </button>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#3d7ea6]/30 bg-white px-4 py-3">
              <Icon icon="mdi:loading" className="mt-0.5 h-5 w-5 animate-spin text-[#3d7ea6]" />
              <p className="text-sm leading-relaxed text-[#152238]/80">
                The payment system is under maintenance. Please try the trial app, or contact
                the admins if you need a full license.
              </p>
            </div>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setPayOpen(false);
                  void onRequestTrial();
                }}
                disabled={trialBusy || trialActive}
                className="h-11 flex-1 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase disabled:opacity-60"
              >
                {trialBusy ? "Requesting…" : "Try the trial"}
              </button>
              <Link
                href="/contact/"
                className="inline-flex h-11 flex-1 items-center justify-center rounded-[60px] border border-[#152238] text-[#152238] text-[12px] tracking-[0.12em] uppercase"
              >
                Contact admin
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
