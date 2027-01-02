"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { CONTACT_EMAIL, CONTACT_TELEGRAM, CONTACT_TELEGRAM_URL } from "@/lib/apps";
import {
  formatLicensePrice,
  getLicensePaymentStatus,
  submitLicensePayment,
  type SiteApp,
} from "@/lib/catalog";

function fileToBase64(file: File): Promise<{ mime: string; data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve({
        mime: file.type || "image/jpeg",
        data: comma >= 0 ? result.slice(comma + 1) : result,
      });
    };
    reader.onerror = () => reject(new Error("Could not read the screenshot."));
    reader.readAsDataURL(file);
  });
}

type Props = {
  app: SiteApp;
  onClose: () => void;
};

export default function PaymentWall({ app, onClose }: Props) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [method, setMethod] = useState("Telegram");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const [phrase, setPhrase] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const priceLabel = formatLicensePrice(app);

  useEffect(() => {
    if (!paymentId || phrase) return;
    let cancelled = false;
    const tick = async () => {
      const result = await getLicensePaymentStatus(paymentId, email);
      if (cancelled || !result.ok) return;
      if (result.status === "approved" && result.phraseCode) {
        setPhrase(result.phraseCode);
        setEmailSent(result.emailSent === true);
      }
      if (result.status === "rejected") {
        setError(result.rejectReason || "That payment was not confirmed. Check the screenshot and try again.");
        setPaymentId("");
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [paymentId, email, phrase]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (!file) {
      setError("Attach the payment screenshot.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError("Send a screenshot under 3 MB.");
      return;
    }
    setBusy(true);
    try {
      const shot = await fileToBase64(file);
      const result = await submitLicensePayment({
        name: name.trim() || email.trim(),
        email: email.trim(),
        phone: "",
        appId: app.id,
        machineId: "",
        method,
        note: "",
        mime: shot.mime,
        screenshot: shot.data,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPaymentId(result.paymentId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the payment.");
    } finally {
      setBusy(false);
    }
  }

  async function copyPhrase() {
    try {
      await navigator.clipboard.writeText(phrase);
    } catch {
      /* still close after they confirm they saved it */
    }
    setCopied(true);
    window.setTimeout(() => onClose(), 700);
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#f4f7fb] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/60">Payment</p>
            <h3 className="mt-1 text-xl font-medium text-[#152238]">{app.name}</h3>
            <p className="mt-2 text-2xl font-black text-[#152238]">{priceLabel}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="text-[#152238]">
            <Icon icon="mdi:close" className="w-6 h-6" />
          </button>
        </div>

        {phrase ? (
          <div className="mt-5 grid gap-3">
            <p className="text-sm text-[#152238]/80">
              Payment confirmed. Save this download phrase. You will need it to download the app.
            </p>
            <p className="rounded-xl bg-white border border-[#152238]/15 px-4 py-3 font-mono text-lg tracking-wider text-center">
              {phrase}
            </p>
            <p className="text-sm text-[#152238]/70">
              {emailSent
                ? `A receipt with this phrase was sent to ${email}.`
                : `Save this phrase now. We will also email it to ${email} when mail delivery is available.`}
            </p>
            <button
              type="button"
              onClick={() => void copyPhrase()}
              className="h-11 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase"
            >
              {copied ? "Copied" : "Copy phrase"}
            </button>
          </div>
        ) : paymentId ? (
          <div className="mt-5 grid gap-3">
            <p className="text-sm text-[#152238]/80">
              Payment screenshot received. Keep this window open. After the payment is confirmed,
              your download phrase will appear here and a receipt will be sent to {email}.
            </p>
            <p className="text-sm text-[#152238]/60">Checking payment…</p>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
          </div>
        ) : (
          <form className="mt-5 grid gap-3" onSubmit={onSubmit}>
            <p className="text-sm text-[#152238]/75">
              Pay {priceLabel} for a full license, then send the receipt screenshot. After the
              payment is confirmed you will get a phrase code to download the app.
            </p>
            {app.paymentInstructions ? (
              <p className="rounded-xl bg-white border border-[#152238]/10 px-4 py-3 text-sm whitespace-pre-wrap">
                {app.paymentInstructions}
              </p>
            ) : (
              <p className="text-sm text-[#152238]/75">
                Pay by{" "}
                <a className="underline" href={CONTACT_TELEGRAM_URL} target="_blank" rel="noreferrer">
                  Telegram {CONTACT_TELEGRAM}
                </a>{" "}
                or email {CONTACT_EMAIL}.
              </p>
            )}
            <label className="grid gap-1 text-sm">
              Email for the receipt and phrase
              <input
                className="h-11 rounded-xl border border-[#152238]/20 px-3"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={120}
              />
            </label>
            <label className="grid gap-1 text-sm">
              Name (optional)
              <input
                className="h-11 rounded-xl border border-[#152238]/20 px-3"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
              />
            </label>
            <label className="grid gap-1 text-sm">
              Payment method
              <select
                className="h-11 rounded-xl border border-[#152238]/20 px-3"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                <option>Telegram</option>
                <option>Email</option>
                <option>Bank / mobile transfer</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Payment screenshot
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
            </label>
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
            <button
              type="submit"
              disabled={busy}
              className="h-11 rounded-[60px] bg-[#3d7ea6] text-white text-[12px] tracking-[0.15em] uppercase disabled:opacity-60"
            >
              {busy ? "Sending…" : "I paid — send screenshot"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
