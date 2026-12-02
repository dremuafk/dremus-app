import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import ContactForm from "../components/ContactForm";
import { loadAboutContent, telegramProfileUrl } from "@/lib/about";

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden>
      <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden>
      <path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1.1-.3 1.2.4 2.5.6 3.8.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.6.6 3.8.1.4 0 .8-.3 1.1L6.6 10.8z" />
    </svg>
  );
}

function TelegramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden>
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8-1.55 7.3c-.12.54-.43.67-.87.42l-2.4-1.77-1.16 1.12c-.13.13-.24.24-.49.24l.17-2.43 4.43-4c.19-.17-.04-.27-.3-.1l-5.48 3.45-2.36-.74c-.51-.16-.52-.51.11-.76l9.22-3.56c.43-.16.8.1.66.63z" />
    </svg>
  );
}

export default async function ContactPage() {
  const about = await loadAboutContent();
  const email = about.email.trim();
  const phone = about.phone.trim();
  const telegram = about.telegram.trim();
  const telegramUrl = telegramProfileUrl(telegram);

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
            {email ? (
              <a
                href={`https://mail.google.com/mail/?view=cm&fs=1&tf=1&to=${encodeURIComponent(email)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-4 text-[#152238] hover:opacity-80 transition-opacity"
              >
                <span className="w-12 h-12 rounded-full border border-[#152238] flex items-center justify-center">
                  <MailIcon />
                </span>
                <span className="tracking-[0.08em] text-[14px] normal-case">{email}</span>
              </a>
            ) : null}
            {phone ? (
              <a
                href={`tel:${phone.replace(/\s/g, "")}`}
                className="flex items-center gap-4 text-[#152238] hover:opacity-80 transition-opacity"
              >
                <span className="w-12 h-12 rounded-full border border-[#152238] flex items-center justify-center">
                  <PhoneIcon />
                </span>
                <span className="tracking-[0.08em] text-[14px]">{phone}</span>
              </a>
            ) : null}
            {telegram && telegramUrl ? (
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-4 text-[#152238] hover:opacity-80 transition-opacity"
              >
                <span className="w-12 h-12 rounded-full border border-[#152238] flex items-center justify-center">
                  <TelegramIcon />
                </span>
                <span className="tracking-[0.04em] text-[14px] normal-case">{telegram}</span>
              </a>
            ) : null}
          </div>

          {email ? (
            <p className="text-[13px] leading-[1.6] text-[#152238]/70 mb-8">
              Use the form below. When you press Send, Gmail opens in this browser with the message ready for{" "}
              <strong className="normal-case">{email}</strong> — review it there and click Send.
            </p>
          ) : null}

          <ContactForm toEmail={email} />
        </div>
      </section>
    </InnerPageShell>
  );
}
