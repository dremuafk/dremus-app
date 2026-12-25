"use client";

import { useState } from "react";
import { FUNCTIONS_BASE } from "@/lib/firebase";

type Props = {
  /** Recipient from About admin contact details. */
  toEmail: string;
};

export default function ContactForm({ toEmail }: Props) {
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!toEmail.trim() || busy) return;
        const form = e.currentTarget;
        const data = new FormData(form);
        const honeypot = String(data.get("company_website") || "").trim();
        const name = String(data.get("name") || "").trim();
        const email = String(data.get("email") || "").trim();
        const message = String(data.get("message") || "").trim();
        setError("");
        if (honeypot) {
          setSent(true);
          return;
        }
        if (name.length < 2 || name.length > 80) {
          setError("Enter your name.");
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
          setError("Enter a valid email address.");
          return;
        }
        if (message.length < 10 || message.length > 4000) {
          setError("Write a message of at least 10 characters.");
          return;
        }
        setBusy(true);
        try {
          const res = await fetch(`${FUNCTIONS_BASE}/submitContact`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, message, company_website: honeypot }),
          });
          const payload = (await res.json()) as { ok?: boolean; error?: string };
          if (!res.ok || !payload.ok) {
            throw new Error(payload.error || "Could not send the message.");
          }
          setSent(true);
          form.reset();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not send the message.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="flex flex-col gap-2">
        <span className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/70">Name</span>
        <input
          id="contact-name"
          name="name"
          required
          autoComplete="name"
          className="h-12 px-4 bg-transparent border border-[#152238]/30 text-[#152238] outline-none focus:border-[#3d7ea6]"
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/70">Your email</span>
        <input
          id="contact-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="h-12 px-4 bg-transparent border border-[#152238]/30 text-[#152238] outline-none focus:border-[#3d7ea6]"
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/70">Message</span>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={5}
          className="p-4 bg-transparent border border-[#152238]/30 text-[#152238] outline-none focus:border-[#3d7ea6] resize-y"
        />
      </label>
      <div hidden aria-hidden="true">
        <input
          name="company_website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {sent ? (
        <p className="text-sm text-emerald-800">
          Message sent. I will reply to the email you entered.
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="mt-2 w-fit px-8 h-12 rounded-[60px] bg-[#3d7ea6] text-[#f4f7fb] text-[12px] tracking-[0.2em] uppercase disabled:opacity-60"
      >
        {busy ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
