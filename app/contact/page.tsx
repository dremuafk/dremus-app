"use client";

import { Icon } from "@iconify/react";
import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import { CONTACT_EMAIL, CONTACT_PHONE } from "@/lib/apps";

export default function ContactPage() {
  return (
    <InnerPageShell>
      <PageHero
        eyebrow="Contact"
        title="Get in touch"
        subtitle="Questions about downloads, Play Store listings, or a new app idea — messages go straight to me."
      />

      <section className="lg:px-[80px] px-[24px] lg:py-[110px] py-[80px] bg-[#f0f4f8]">
        <div className="max-w-[640px]">
          <div className="flex flex-col gap-5 mb-12">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="flex items-center gap-4 text-[#152238] hover:opacity-80 transition-opacity"
            >
              <span className="w-12 h-12 rounded-full border border-[#152238] flex items-center justify-center">
                <Icon icon="entypo:email" className="w-5 h-5" />
              </span>
              <span className="tracking-[0.08em] text-[14px]">{CONTACT_EMAIL}</span>
            </a>
            <a
              href={`tel:${CONTACT_PHONE.replace(/\s/g, "")}`}
              className="flex items-center gap-4 text-[#152238] hover:opacity-80 transition-opacity"
            >
              <span className="w-12 h-12 rounded-full border border-[#152238] flex items-center justify-center">
                <Icon icon="solar:phone-outline" className="w-5 h-5" />
              </span>
              <span className="tracking-[0.08em] text-[14px]">{CONTACT_PHONE}</span>
            </a>
          </div>

          <p className="text-[13px] leading-[1.6] text-[#152238]/70 mb-8">
            Use the form below. When you press Send, your email app opens with the message addressed to{" "}
            <strong>{CONTACT_EMAIL}</strong> — there is no hidden or fake address in the background.
          </p>

          <form
            className="flex flex-col gap-6"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = new FormData(form);
              const name = String(data.get("name") || "");
              const email = String(data.get("email") || "");
              const message = String(data.get("message") || "");
              const subject = encodeURIComponent(`Dremu's App — message from ${name || "visitor"}`);
              const body = encodeURIComponent(
                `From: ${name}\nReply-to: ${email}\n\n${message}`
              );
              window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
            }}
          >
            <label className="flex flex-col gap-2">
              <span className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/70">Name</span>
              <input
                name="name"
                required
                className="h-12 px-4 bg-transparent border border-[#152238]/30 text-[#152238] outline-none focus:border-[#3d7ea6]"
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/70">Your email</span>
              <input
                name="email"
                type="email"
                required
                className="h-12 px-4 bg-transparent border border-[#152238]/30 text-[#152238] outline-none focus:border-[#3d7ea6]"
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-[11px] tracking-[0.2em] uppercase text-[#152238]/70">Message</span>
              <textarea
                name="message"
                required
                rows={5}
                className="p-4 bg-transparent border border-[#152238]/30 text-[#152238] outline-none focus:border-[#3d7ea6] resize-y"
              />
            </label>
            <button
              type="submit"
              className="mt-2 w-fit px-8 h-12 rounded-[60px] bg-[#3d7ea6] text-[#f4f7fb] text-[12px] tracking-[0.2em] uppercase"
            >
              Send message
            </button>
          </form>
        </div>
      </section>
    </InnerPageShell>
  );
}
