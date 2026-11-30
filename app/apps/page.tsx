"use client";

import { Icon } from "@iconify/react";
import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import { apps } from "@/lib/apps";

export default function AppsPage() {
  return (
    <InnerPageShell>
      <PageHero
        eyebrow="Catalog"
        title="Apps"
        subtitle="Windows downloads and Google Play links for every product we publish."
      />

      <section className="lg:px-[80px] px-[24px] lg:py-[100px] py-[70px] bg-[#f0f4f8]">
        <div className="flex flex-col gap-20">
          {apps.map((app) => (
            <article
              key={app.id}
              id={app.id}
              className="grid lg:grid-cols-2 gap-10 items-start border-t border-[#152238]/15 pt-12"
            >
              <div>
                <div className="flex items-center gap-4 mb-3">
                  {app.icon && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={app.icon}
                      alt={`${app.name} icon`}
                      width={48}
                      height={48}
                      loading="lazy"
                      decoding="async"
                      className="rounded-[12px] w-12 h-12 object-cover"
                    />
                  )}
                  <p className="text-[11.5px] tracking-[0.2em] uppercase text-[#152238]/70">
                    {app.category} · {app.version}
                  </p>
                </div>
                <h2 className="mt-1 text-[32px] lg:text-[2.2vw] font-medium text-[#152238]">{app.name}</h2>
                <p className="mt-3 text-[#152238]/80">{app.tagline}</p>
                <p className="mt-6 text-[15px] leading-[1.65] text-[#152238] max-w-[48ch]">{app.description}</p>

                {app.features && (
                  <ul className="mt-6 flex flex-col gap-2">
                    {app.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-[14px] text-[#152238]/85">
                        <Icon icon="mdi:check-circle-outline" className="w-5 h-5 text-[#3d7ea6] shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap gap-3 mt-8">
                  {app.windowsDownloadUrl && (
                    <a
                      href={app.windowsDownloadUrl}
                      className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase"
                    >
                      <Icon icon="mdi:microsoft-windows" className="w-5 h-5" />
                      Download for Windows
                    </a>
                  )}
                  {app.playStoreUrl && (
                    <a
                      href={app.playStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#3d7ea6] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase"
                    >
                      <Icon icon="mdi:google-play" className="w-5 h-5" />
                      Get on Google Play
                    </a>
                  )}
                </div>
              </div>

              <div>
                {app.screenshots && app.screenshots.length > 0 ? (
                  <div className="grid grid-cols-3 gap-3">
                    {app.screenshots.slice(0, 6).map((src) => (
                      <div key={src} className="relative aspect-[9/16] overflow-hidden bg-[#0f1a2a]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`${app.name} screenshot`}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    className="aspect-[16/10] w-full flex items-center justify-center"
                    style={{
                      background: `linear-gradient(145deg, #0b1220 0%, #1a2d45 55%, ${app.accent} 130%)`,
                    }}
                  >
                    {app.icon ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={app.icon}
                        alt={app.name}
                        width={120}
                        height={120}
                        loading="lazy"
                        decoding="async"
                        className="rounded-[28px]"
                      />
                    ) : (
                      <Icon icon="mdi:application-outline" className="w-14 h-14 text-[#e8eef5]" />
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </InnerPageShell>
  );
}
