"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Icon } from "@iconify/react";
import AppDownloadActions from "./AppDownloadActions";
import AppPageDemo from "./AppPageDemo";
import SiteImg from "./SiteImg";
import { formatAppLastUpdated, type SiteApp } from "@/lib/catalog";
import { appPictures, resolveAppPage } from "@/lib/app-page";
import { CONTACT_EMAIL, CONTACT_TELEGRAM, CONTACT_TELEGRAM_URL } from "@/lib/apps";
import { asset } from "@/lib/paths";

function youtubeEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace("/", "");
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname.includes("youtube.com")) {
      const id = u.searchParams.get("v");
      if (id) return `https://www.youtube.com/embed/${id}`;
      const parts = u.pathname.split("/");
      const embedIdx = parts.indexOf("embed");
      if (embedIdx >= 0 && parts[embedIdx + 1]) {
        return `https://www.youtube.com/embed/${parts[embedIdx + 1]}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function vimeoEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    if (!u.hostname.includes("vimeo.com")) return null;
    const id = u.pathname.split("/").filter(Boolean).pop();
    return id ? `https://player.vimeo.com/video/${id}` : null;
  } catch {
    return null;
  }
}

function planHref(href: string): string {
  if (!href) return "#contact";
  if (href.startsWith("#") || href.startsWith("http") || href.startsWith("mailto:")) return href;
  return asset(href);
}

function siteHeaderBottom(): number {
  let bottom = 0;
  document.querySelectorAll("div.fixed").forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top <= 2 && rect.width >= window.innerWidth * 0.9 && rect.height >= 40 && rect.height <= 140) {
      bottom = Math.max(bottom, rect.bottom);
    }
  });
  if (bottom) return bottom;
  return window.innerWidth >= 1024 ? window.innerHeight * 0.052 : 56;
}

export default function AppDetailView({ app }: { app: SiteApp }) {
  const page = useMemo(() => resolveAppPage(app), [app]);
  const pictures = useMemo(() => appPictures(app), [app]);
  const visual = app.cover || pictures[0] || app.icon;
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const jumpSentinelRef = useRef<HTMLDivElement>(null);
  const jumpNavRef = useRef<HTMLElement>(null);
  const [jumpPinned, setJumpPinned] = useState(false);
  const [jumpTop, setJumpTop] = useState(64);
  const [jumpHeight, setJumpHeight] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (lightbox == null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(null);
      if (event.key === "ArrowLeft") {
        setLightbox((current) =>
          current == null ? current : (current + pictures.length - 1) % pictures.length,
        );
      }
      if (event.key === "ArrowRight") {
        setLightbox((current) => (current == null ? current : (current + 1) % pictures.length));
      }
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [lightbox, pictures.length]);

  const jumps = [
    page.showFeatures ? { href: "#features", label: "Features" } : null,
    page.showScreens && pictures.length ? { href: "#screens", label: "Screenshots" } : null,
    page.showDemo ? { href: "#demo", label: "Try it" } : null,
    page.showSteps && page.steps.length ? { href: "#activate", label: "Activate" } : null,
    page.showPricing && page.plans.length ? { href: "#pricing", label: "Pricing" } : null,
    page.showFaq && page.faqs.length ? { href: "#faq", label: "FAQ" } : null,
    page.showContact ? { href: "#contact", label: "Contact" } : null,
  ].filter((item): item is { href: string; label: string } => !!item);

  useEffect(() => {
    if (!jumps.length) return;
    const update = () => {
      const sentinel = jumpSentinelRef.current;
      const nav = jumpNavRef.current;
      if (!sentinel || !nav) return;
      const top = siteHeaderBottom();
      setJumpTop(top);
      setJumpHeight(nav.offsetHeight);
      setJumpPinned(sentinel.getBoundingClientRect().top <= top);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [jumps.length]);

  return (
    <div className="site-motion app-detail bg-[#f0f4f8] text-[#152238]">
      <section className="relative overflow-hidden bg-[#0b1220] text-[#f4f7fb] lg:px-[80px] px-[24px] pt-28 pb-16">
        <div
          className="absolute inset-0 opacity-80"
          style={{
            background: `linear-gradient(145deg, #0b1220 0%, #1a2d45 50%, ${app.accent} 140%)`,
          }}
        />
        <div className="relative z-10 grid lg:grid-cols-[1.05fr_1fr] gap-10 items-center max-w-[1140px]">
          <div>
            <Link
              href="/apps/"
              className="text-[12px] tracking-[0.18em] uppercase text-[#f4f7fb]/70 hover:text-[#f4f7fb]"
            >
              ← All apps
            </Link>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {app.icon && (
                <SiteImg
                  src={app.icon}
                  alt={`${app.name} icon`}
                  width={64}
                  height={64}
                  loading="eager"
                  fetchPriority="high"
                  className="site-icon-float w-16 h-16 rounded-2xl object-cover bg-white/10"
                />
              )}
              <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-[12px] tracking-[0.14em] uppercase text-[#f4f7fb]/85">
                {page.heroBadge}
                {formatAppLastUpdated(app.lastUpdatedAt)
                  ? ` · Updated ${formatAppLastUpdated(app.lastUpdatedAt)}`
                  : ""}
              </span>
            </div>
            <h1 className="mt-5 text-[40px] lg:text-[4.2vw] font-black uppercase leading-tight">
              {page.heroTitle}
            </h1>
            <p className="mt-5 max-w-[52ch] text-[16px] lg:text-[1.1vw] text-[#f4f7fb]/85 leading-relaxed">
              {page.heroLead}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px] tracking-[0.14em] uppercase text-[#f4f7fb]/70">
              {app.inProgress && <span className="text-[#E29A5C]">In progress</span>}
              {app.id === "building-boq" ? (
                <>
                  <span>ETABS plugin</span>
                  <span>Revit plugin</span>
                  <span>More hosts</span>
                </>
              ) : (
                <>
                  {app.platforms.includes("windows") && <span>Windows</span>}
                  {app.platforms.includes("android") && <span>Android</span>}
                  {app.platforms.includes("web") && <span>Web</span>}
                </>
              )}
            </div>
            <div className="mt-8 flex flex-wrap gap-3 items-center">
              <AppDownloadActions app={app} />
              {(app.extraLinks || []).map((link) => (
                <a
                  key={`${link.label}-${link.url}`}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] border border-white/30 text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase"
                >
                  <Icon icon="mdi:open-in-new" className="w-4 h-4" />
                  {link.label}
                </a>
              ))}
            </div>
            {page.heroNote ? (
              <p className="mt-4 text-sm text-[#f4f7fb]/70 max-w-[52ch]">{page.heroNote}</p>
            ) : null}
          </div>
          {visual ? (
            <div className="rounded-[22px] border border-white/15 bg-white/5 p-3 shadow-2xl">
              <div className="relative overflow-hidden rounded-[16px] bg-[#0f1a2a] aspect-[4/3]">
                <SiteImg
                  src={visual}
                  alt={`${app.name} preview`}
                  width={960}
                  height={720}
                  loading="eager"
                  sizes="(max-width: 1024px) 100vw, 520px"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {jumps.length > 0 && (
        <>
          <div ref={jumpSentinelRef} className="h-0" aria-hidden />
          {jumpPinned ? <div style={{ height: jumpHeight }} aria-hidden /> : null}
        <nav
          ref={jumpNavRef}
          aria-label="On this page"
          className={`${
            jumpPinned ? "fixed left-0 right-0" : "relative"
          } z-30 border-b border-[#d5deea] bg-[#f0f4f8]/95 backdrop-blur-md`}
          style={jumpPinned ? { top: jumpTop } : undefined}
        >
          <div className="lg:px-[80px] px-[24px] max-w-[1140px] mx-auto flex gap-2 overflow-x-auto py-3">
            {jumps.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-full border border-[#d5deea] bg-white px-3 py-1.5 text-[12px] tracking-[0.12em] uppercase text-[#152238]/80 hover:border-[#3d7ea6]"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>
        </>
      )}

      {page.showFeatures && (
        <section id="features" className="scroll-mt-36 lg:px-[80px] px-[24px] py-16 lg:py-20">
          <div className="max-w-[1140px] mx-auto">
            <div className="text-center max-w-[62ch] mx-auto">
              <h2 className="app-rv text-[28px] lg:text-[2.2vw] font-medium">{page.featuresTitle}</h2>
              {page.featuresLead ? (
                <p className="mt-3 text-[16px] leading-relaxed text-[#152238]/75">{page.featuresLead}</p>
              ) : null}
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {page.featureCards.map((card) => (
                <article
                  key={`${card.title}-${card.icon}`}
                  className="app-rv app-card rounded-2xl border border-[#d5deea] bg-white p-5 shadow-sm"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#3d7ea6]/15 text-[#3d7ea6] grid place-items-center">
                    <Icon icon={card.icon || "mdi:check-circle-outline"} className="w-6 h-6" />
                  </div>
                  <h3 className="app-rv mt-3 text-[17px] font-medium">{card.title}</h3>
                  {card.body ? (
                    <p className="mt-2 text-[15px] leading-relaxed text-[#152238]/75">{card.body}</p>
                  ) : null}
                </article>
              ))}
            </div>
            {page.featureNote ? (
              <p className="mt-6 rounded-xl border-l-4 border-[#8C6A3D] bg-[#8C6A3D]/10 px-4 py-3 text-[15px] leading-relaxed">
                {page.featureNote}
              </p>
            ) : null}
          </div>
        </section>
      )}

      {page.showScreens && pictures.length > 0 && (
        <section id="screens" className="scroll-mt-36 bg-white border-y border-[#d5deea] lg:px-[80px] px-[24px] py-16 lg:py-20">
          <div className="max-w-[1140px] mx-auto">
            <div className="text-center max-w-[62ch] mx-auto">
              <h2 className="app-rv text-[28px] lg:text-[2.2vw] font-medium">{page.screensTitle}</h2>
              {page.screensLead ? (
                <p className="mt-3 text-[16px] leading-relaxed text-[#152238]/75">{page.screensLead}</p>
              ) : null}
            </div>
            <div className="mt-8 flex md:grid md:grid-cols-3 gap-4 overflow-x-auto snap-x snap-mandatory pb-2">
              {pictures.map((src, index) => (
                <figure
                  key={src}
                  className="app-rv min-w-[72%] md:min-w-0 snap-center rounded-[18px] overflow-hidden border border-[#d5deea] bg-[#f0f4f8] shadow-sm"
                >
                  <button
                    type="button"
                    className="block w-full cursor-zoom-in"
                    aria-label={`Enlarge: ${page.shotCaptions[index] || `${app.name} screenshot`}`}
                    onClick={() => setLightbox(index)}
                  >
                    <span className="relative block aspect-[9/16]">
                      <SiteImg
                        src={src}
                        alt={page.shotCaptions[index] || `${app.name} screenshot`}
                        width={420}
                        height={747}
                        loading="lazy"
                        sizes="(max-width: 768px) 72vw, 280px"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    </span>
                  </button>
                  {page.shotCaptions[index] ? (
                    <figcaption className="px-3 py-2 text-sm text-[#152238]/70">
                      {page.shotCaptions[index]}
                    </figcaption>
                  ) : null}
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {page.showVideos && (app.promoVideos || []).length > 0 && (
        <section className="lg:px-[80px] px-[24px] py-16">
          <div className="max-w-[1140px] mx-auto">
            <h2 className="app-rv text-[28px] font-medium">{page.videosTitle}</h2>
            <div className="mt-6 grid lg:grid-cols-2 gap-6">
              {app.promoVideos!.map((video) => {
                const embed = youtubeEmbed(video.url) || vimeoEmbed(video.url);
                return (
                  <div key={`${video.title}-${video.url}`} className="rounded-2xl overflow-hidden bg-[#0f1a2a]">
                    {embed ? (
                      <div className="relative aspect-video">
                        <iframe
                          src={embed}
                          title={video.title}
                          className="absolute inset-0 w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <video src={video.url} controls className="w-full aspect-video bg-black" />
                    )}
                    <p className="px-4 py-3 text-sm text-[#f4f7fb]/85">{video.title}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {page.showDemo && (
        <section id="demo" className="scroll-mt-36 lg:px-[80px] px-[24px] py-16 lg:py-20">
          <div className="max-w-[1140px] mx-auto">
            <div className="text-center max-w-[62ch] mx-auto">
              <h2 className="app-rv text-[28px] lg:text-[2.2vw] font-medium">{page.demoTitle}</h2>
              {page.demoLead ? (
                <p className="mt-3 text-[16px] leading-relaxed text-[#152238]/75">{page.demoLead}</p>
              ) : null}
            </div>
            <AppPageDemo hint={page.demoHint} />
          </div>
        </section>
      )}

      {page.showSteps && page.steps.length > 0 && (
        <section id="activate" className="scroll-mt-36 bg-white border-y border-[#d5deea] lg:px-[80px] px-[24px] py-16 lg:py-20">
          <div className="max-w-[1140px] mx-auto">
            <div className="text-center max-w-[62ch] mx-auto">
              <h2 className="app-rv text-[28px] lg:text-[2.2vw] font-medium">{page.stepsTitle}</h2>
              {page.stepsLead ? (
                <p className="mt-3 text-[16px] leading-relaxed text-[#152238]/75">{page.stepsLead}</p>
              ) : null}
            </div>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {page.steps.map((step, index) => (
                <li key={`${step.title}-${index}`} className="app-rv app-card rounded-2xl border border-[#d5deea] bg-[#f0f4f8] p-5">
                  <span className="inline-grid place-items-center w-9 h-9 rounded-full bg-[#3d7ea6] text-white font-bold">
                    {index + 1}
                  </span>
                  <h3 className="app-rv mt-3 text-[17px] font-medium">{step.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#152238]/75">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {page.showWindowsDetails && (
        <section className="lg:px-[80px] px-[24px] py-16">
          <div className="max-w-[760px] mx-auto space-y-6">
            <h2 className="app-rv text-[28px] font-medium">{page.windowsTitle}</h2>
            {page.windowsLead ? (
              <p className="text-[15px] leading-[1.7] text-[#152238]/90">{page.windowsLead}</p>
            ) : null}
            {page.systemRequirements.length > 0 && (
              <div>
                <h3 className="app-rv text-[18px] font-medium">System requirements</h3>
                <ul className="app-rv mt-3 list-disc pl-5 space-y-1 text-[15px] text-[#152238]/85">
                  {page.systemRequirements.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {(page.installerFile || page.installerSha256) && (
              <div>
                <h3 className="app-rv text-[18px] font-medium">Installer checksum</h3>
                {page.installerFile ? (
                  <p className="mt-2 text-[14px] leading-relaxed text-[#152238]/85">{page.installerFile}</p>
                ) : null}
                {page.installerSha256 ? (
                  <p className="mt-1 break-all font-mono text-[12px] text-[#152238]/80">
                    SHA-256 {page.installerSha256}
                  </p>
                ) : null}
              </div>
            )}
            {page.changelog.length > 0 && (
              <div>
                <h3 className="app-rv text-[18px] font-medium">Changelog</h3>
                {page.changelog.map((entry) => (
                  <div key={`${entry.version}-${entry.date}`} className="mt-3">
                    <p className="text-[15px] font-medium">
                      {entry.version}
                      {entry.date ? ` · ${entry.date}` : ""}
                    </p>
                    <ul className="app-rv mt-2 list-disc pl-5 space-y-1 text-[15px] text-[#152238]/85">
                      {entry.notes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {page.showPricing && page.plans.length > 0 && (
        <section id="pricing" className="scroll-mt-36 lg:px-[80px] px-[24px] py-16 lg:py-20">
          <div className="max-w-[1140px] mx-auto">
            <div className="text-center max-w-[62ch] mx-auto">
              <h2 className="app-rv text-[28px] lg:text-[2.2vw] font-medium">{page.pricingTitle}</h2>
              {page.pricingLead ? (
                <p className="mt-3 text-[16px] leading-relaxed text-[#152238]/75">{page.pricingLead}</p>
              ) : null}
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {page.plans.map((plan) => (
                <article
                  key={plan.name}
                  className={`app-rv app-card rounded-2xl bg-white p-5 shadow-sm flex flex-col ${
                    plan.highlight ? "border-2 border-[#3d7ea6]" : "border border-[#d5deea]"
                  }`}
                >
                  <h3 className="app-rv text-[18px] font-medium">{plan.name}</h3>
                  <p className="mt-2 text-[28px] font-black">{plan.amount}</p>
                  <ul className="app-rv mt-3 list-disc pl-5 text-[15px] text-[#152238]/75 flex-1 space-y-1">
                    {plan.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                  <a
                    href={planHref(plan.ctaHref)}
                    className={`mt-5 inline-flex justify-center items-center h-11 px-5 rounded-[60px] text-[12px] tracking-[0.15em] uppercase ${
                      plan.highlight
                        ? "bg-[#3d7ea6] text-white"
                        : "border border-[#3d7ea6] text-[#3d7ea6]"
                    }`}
                  >
                    {plan.ctaLabel}
                  </a>
                </article>
              ))}
            </div>
            {page.paymentMethods.length > 0 && (
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {page.paymentMethods.map((method) => (
                  <span
                    key={method}
                    className="rounded-full border border-[#d5deea] bg-white px-4 py-2 text-sm font-medium"
                  >
                    {method}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {page.showPricing && app.requiresPhrase ? (
        <section id="pay" className="scroll-mt-36 lg:px-[80px] px-[24px] pb-16">
          <div className="max-w-[720px] mx-auto rounded-2xl bg-white p-6 shadow-sm border border-[#d5deea] text-center">
            <h2 className="text-[24px] font-medium">Buying is under maintenance</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[#152238]/75">
              Paid checkout is paused for now. Open Windows PC and request a trial phrase, or
              contact the admins on the Get in touch page.
            </p>
            <Link
              href="/contact/"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-[60px] bg-[#152238] px-5 text-[12px] tracking-[0.15em] uppercase text-white"
            >
              Contact admin
            </Link>
          </div>
        </section>
      ) : null}

      {page.showNotes && (app.notes || []).length > 0 && (
        <section className="lg:px-[80px] px-[24px] py-12">
          <div className="max-w-[760px] mx-auto">
            <h2 className="app-rv text-[24px] font-medium">{page.notesTitle}</h2>
            <div className="mt-4 space-y-4">
              {app.notes!.map((note) => (
                <p key={note.slice(0, 48)} className="text-[15px] leading-[1.7] text-[#152238]/85">
                  {note}
                </p>
              ))}
            </div>
          </div>
        </section>
      )}

      {page.showFaq && page.faqs.length > 0 && (
        <section id="faq" className="scroll-mt-36 bg-white border-y border-[#d5deea] lg:px-[80px] px-[24px] py-16 lg:py-20">
          <div className="max-w-[780px] mx-auto">
            <h2 className="app-rv text-center text-[28px] lg:text-[2.2vw] font-medium">{page.faqTitle}</h2>
            <div className="mt-8">
              {page.faqs.map((item) => (
                <details
                  key={item.question}
                  className="app-rv app-card rounded-xl border border-[#d5deea] bg-[#f0f4f8] px-4 mb-3"
                >
                  <summary className="cursor-pointer py-4 font-medium list-none flex justify-between gap-4">
                    {item.question}
                    <span className="text-[#3d7ea6]">+</span>
                  </summary>
                  <p className="pb-4 whitespace-pre-line text-[15px] leading-relaxed text-[#152238]/75">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {page.showContact && (
        <section id="contact" className="scroll-mt-36 lg:px-[80px] px-[24px] py-16 lg:py-20">
          <div className="max-w-[760px] mx-auto text-center">
            <h2 className="app-rv text-[28px] lg:text-[2.2vw] font-medium">{page.contactTitle}</h2>
            {page.contactLead ? (
              <p className="mt-3 text-[16px] leading-relaxed text-[#152238]/75">{page.contactLead}</p>
            ) : null}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <a
                href={CONTACT_TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center h-11 px-5 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase"
              >
                Telegram {CONTACT_TELEGRAM}
              </a>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center h-11 px-5 rounded-[60px] border border-[#3d7ea6] text-[#3d7ea6] text-[12px] tracking-[0.15em] uppercase"
              >
                {CONTACT_EMAIL}
              </a>
            </div>
            <div className="mt-10">
              <AppDownloadActions app={app} windowsLabel="Windows PC" playLabel="Google Play" />
            </div>
          </div>
        </section>
      )}

      {mounted && lightbox != null && pictures[lightbox]
        ? createPortal(
            <div
              className="fixed inset-0 z-[400] bg-black/90 flex items-center justify-center"
              role="dialog"
              aria-modal="true"
              aria-label="Screenshot viewer"
              onClick={() => setLightbox(null)}
            >
              <button
                type="button"
                className="absolute top-4 right-4 z-10 w-12 h-12 rounded-full bg-white/15 text-white text-xl"
                aria-label="Close"
                onClick={() => setLightbox(null)}
              >
                ×
              </button>
              <button
                type="button"
                className="absolute left-4 z-10 w-12 h-12 rounded-full bg-white/15 text-white text-2xl"
                aria-label="Previous"
                onClick={(event) => {
                  event.stopPropagation();
                  setLightbox((lightbox + pictures.length - 1) % pictures.length);
                }}
              >
                ‹
              </button>
              <SiteImg
                src={pictures[lightbox]}
                alt={page.shotCaptions[lightbox] || `${app.name} screenshot`}
                width={900}
                height={1600}
                className="relative z-10 max-h-[88vh] max-w-[92vw] rounded-xl object-contain shadow-2xl ring-1 ring-white/30 bg-[#0f1a2a]"
              />
              <button
                type="button"
                className="absolute right-4 z-10 w-12 h-12 rounded-full bg-white/15 text-white text-2xl"
                aria-label="Next"
                onClick={(event) => {
                  event.stopPropagation();
                  setLightbox((lightbox + 1) % pictures.length);
                }}
              >
                ›
              </button>
              <span className="absolute bottom-4 text-white text-sm">
                {lightbox + 1} / {pictures.length}
              </span>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
