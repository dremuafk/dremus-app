"use client";

import Link from "next/link";
import { Icon } from "@iconify/react";
import AppDownloadActions from "./AppDownloadActions";
import SiteImg from "./SiteImg";
import { formatAppLastUpdated, type SiteApp } from "@/lib/catalog";
import {
  LANDPLOT_CHANGELOG,
  LANDPLOT_INSTALLER_FILE,
  LANDPLOT_INSTALLER_SHA256,
  LANDPLOT_SYSTEM_REQUIREMENTS,
} from "@/lib/trust";
import { CONTACT_EMAIL, CONTACT_TELEGRAM } from "@/lib/apps";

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

export default function AppDetailView({ app }: { app: SiteApp }) {
  const pictures = [
    ...(app.gallery || []),
    ...(app.screenshots || []),
  ].filter((src, i, arr) => src && arr.indexOf(src) === i);

  return (
    <div className="bg-[#f0f4f8] text-[#152238]">
      <section className="relative overflow-hidden bg-[#0b1220] text-[#f4f7fb] lg:px-[80px] px-[24px] pt-28 pb-16">
        <div
          className="absolute inset-0 opacity-80"
          style={{
            background: `linear-gradient(145deg, #0b1220 0%, #1a2d45 50%, ${app.accent} 140%)`,
          }}
        />
        <div className="relative z-10 max-w-[1100px]">
          <Link href="/apps/" className="text-[12px] tracking-[0.18em] uppercase text-[#f4f7fb]/70 hover:text-[#f4f7fb]">
            ← All apps
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {app.icon && (
              <SiteImg
                src={app.icon}
                alt={`${app.name} icon`}
                width={72}
                height={72}
                loading="eager"
                fetchPriority="high"
                className="w-[72px] h-[72px] rounded-2xl object-cover bg-white/10"
              />
            )}
            <div>
              <p className="text-[11.5px] tracking-[0.2em] uppercase text-[#f4f7fb]/65">
                {app.category} · {app.version}
                {formatAppLastUpdated(app.lastUpdatedAt)
                  ? ` · Updated ${formatAppLastUpdated(app.lastUpdatedAt)}`
                  : ""}
              </p>
              <h1 className="mt-2 text-[40px] lg:text-[4.5vw] font-black uppercase leading-tight">
                {app.name}
              </h1>
            </div>
          </div>
          <p className="mt-5 max-w-[52ch] text-[16px] lg:text-[1.15vw] text-[#f4f7fb]/85 leading-relaxed">
            {app.tagline}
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
        </div>
      </section>

      <section className="lg:px-[80px] px-[24px] lg:py-[90px] py-[60px] max-w-[1100px]">
        {app.cover && (
          <div className="relative w-full aspect-[16/9] overflow-hidden bg-[#0f1a2a] mb-12">
            <SiteImg
              src={app.cover}
              alt={`${app.name} cover`}
              width={1280}
              height={720}
              loading="lazy"
              sizes="(max-width: 1100px) 100vw, 1100px"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
        )}

        <h2 className="text-[28px] lg:text-[2vw] font-medium">About this app</h2>
        <p className="mt-5 text-[16px] leading-[1.7] text-[#152238]/90 max-w-[60ch]">{app.description}</p>

        {(app.features || []).length > 0 && (
          <ul className="mt-8 grid sm:grid-cols-2 gap-3 max-w-[900px]">
            {app.features!.map((feature) => (
              <li key={feature} className="flex items-start gap-2 text-[15px] text-[#152238]/85">
                <Icon icon="mdi:check-circle-outline" className="w-5 h-5 text-[#3d7ea6] shrink-0 mt-0.5" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        )}

        {app.id === "landplot-mapper" && (
          <div className="mt-12 max-w-[60ch] space-y-6">
            <h2 className="text-[24px] font-medium">Windows license</h2>
            <p className="text-[15px] leading-[1.7] text-[#152238]/90">
              The Windows installer is a paid one-PC license. Message {CONTACT_TELEGRAM} or{" "}
              {CONTACT_EMAIL} to buy a phrase code. Current price is confirmed when you order.
              After you receive the phrase, use Windows PC on this page, enter the code, and
              activate the same phrase once in the app.
            </p>
            <div>
              <h3 className="text-[18px] font-medium">System requirements</h3>
              <ul className="mt-3 list-disc pl-5 space-y-1 text-[15px] text-[#152238]/85">
                {LANDPLOT_SYSTEM_REQUIREMENTS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-[18px] font-medium">Installer checksum</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[#152238]/85">
                {LANDPLOT_INSTALLER_FILE}
              </p>
              <p className="mt-1 break-all font-mono text-[12px] text-[#152238]/80">
                SHA-256 {LANDPLOT_INSTALLER_SHA256}
              </p>
              <p className="mt-2 text-[14px] text-[#152238]/75">
                Windows may warn that the installer is from an unknown publisher until a
                code-signing certificate or Microsoft Store listing is in place. Check the
                SHA-256 after download if you want to confirm the file.
              </p>
            </div>
            <div>
              <h3 className="text-[18px] font-medium">Changelog</h3>
              {LANDPLOT_CHANGELOG.map((entry) => (
                <div key={entry.version} className="mt-3">
                  <p className="text-[15px] font-medium">
                    {entry.version} · {entry.date}
                  </p>
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-[15px] text-[#152238]/85">
                    {entry.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        {(app.notes || []).length > 0 && (
          <div className="mt-12">
            <h2 className="text-[24px] font-medium">Notes</h2>
            <div className="mt-4 space-y-4 max-w-[60ch]">
              {app.notes!.map((note) => (
                <p key={note.slice(0, 48)} className="text-[15px] leading-[1.7] text-[#152238]/85">
                  {note}
                </p>
              ))}
            </div>
          </div>
        )}

        {(app.promoVideos || []).length > 0 && (
          <div className="mt-14">
            <h2 className="text-[24px] font-medium">Videos</h2>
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
        )}

        {pictures.length > 0 && (
          <div className="mt-14">
            <h2 className="text-[24px] font-medium">Pictures</h2>
            <div className="mt-6 grid grid-cols-2 md:grid-cols-3 gap-4">
              {pictures.map((src, i) => (
                <div
                  key={src}
                  className="relative aspect-[9/16] overflow-hidden bg-[#0f1a2a] [content-visibility:auto]"
                >
                  <SiteImg
                    src={src}
                    alt={`${app.name} screenshot`}
                    width={420}
                    height={747}
                    loading={i < 2 ? "eager" : "lazy"}
                    fetchPriority={i < 2 ? "high" : "low"}
                    sizes="(max-width: 768px) 45vw, 220px"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-14">
          <AppDownloadActions
            app={app}
            windowsLabel="Windows PC"
            playLabel="Google Play"
          />
        </div>
      </section>
    </div>
  );
}
