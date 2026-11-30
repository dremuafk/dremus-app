"use client";

import { Icon } from "@iconify/react";
import { apps } from "@/lib/apps";
import ButtonLink from "../ButtonLink";

function AppsSection() {
  return (
    <section className="relative bg-[#f0f4f8] lg:px-[80px] px-[24px] lg:py-[120px] py-[90px]">
      <p className="lg:text-[0.75vw] text-[11.5px] font-normal tracking-[0.2em] uppercase text-[#152238]">
        Featured
      </p>
      <h2 className="lg:text-[3vw] text-[36px] font-medium text-[#152238] mt-[16px]">Our apps</h2>

      <div className="mt-[60px] flex flex-col gap-[100px]">
        {apps.map((app, index) => (
          <article
            key={app.id}
            className={`flex lg:flex-row flex-col items-start justify-between gap-[40px] ${
              index % 2 === 1 ? "lg:flex-row-reverse" : ""
            }`}
          >
            <div className="lg:w-[42%] w-full">
              <div className="flex items-center gap-4 mb-4">
                {app.icon && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={app.icon}
                    alt={`${app.name} icon`}
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="rounded-[14px] w-14 h-14 object-cover"
                  />
                )}
                <p className="lg:text-[0.75vw] text-[11.5px] tracking-[0.2em] uppercase text-[#152238]/70">
                  {app.category} · {app.version}
                </p>
              </div>
              <h3 className="lg:text-[2.4vw] text-[32px] font-medium text-[#152238]">{app.name}</h3>
              <p className="lg:text-[1vw] text-[15px] text-[#152238]/80 mt-[12px]">{app.tagline}</p>
              <p className="lg:text-[1vw] text-[15px] lg:leading-[1.5vw] leading-[24px] text-[#152238] mt-[28px]">
                {app.description}
              </p>

              {app.features && (
                <ul className="mt-6 flex flex-col gap-2">
                  {app.features.slice(0, 4).map((feature) => (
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
                    className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#152238] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
                  >
                    <Icon icon="mdi:microsoft-windows" className="w-5 h-5" />
                    Windows PC
                  </a>
                )}
                {app.playStoreUrl && (
                  <a
                    href={app.playStoreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 h-11 rounded-[60px] bg-[#3d7ea6] text-[#f4f7fb] text-[12px] tracking-[0.15em] uppercase hover:opacity-90 transition-opacity"
                  >
                    <Icon icon="mdi:google-play" className="w-5 h-5" />
                    Google Play
                  </a>
                )}
              </div>

              {app.platforms.includes("windows") && (
                <p className="mt-5 text-[12px] leading-[18px] text-[#152238]/65 max-w-[42ch]">
                  Windows: run the installer. If SmartScreen appears, choose More info → Run anyway.
                </p>
              )}
              {app.platforms.length === 1 && app.platforms[0] === "android" && (
                <p className="mt-5 text-[12px] leading-[18px] text-[#152238]/65 max-w-[42ch]">
                  Android only — available on Google Play. No Windows version yet.
                </p>
              )}
            </div>

            <div className="lg:w-[50%] w-full">
              {app.screenshots && app.screenshots.length > 0 ? (
                <div className="grid grid-cols-3 gap-3">
                  {app.screenshots.slice(0, 3).map((src) => (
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
              ) : app.cover ? (
                <div className="relative w-full aspect-[16/10] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={app.cover}
                    alt={app.name}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div
                  className="relative w-full aspect-[4/3] overflow-hidden flex items-center justify-center"
                  style={{
                    background: `linear-gradient(145deg, #0b1220 0%, #1a2d45 50%, ${app.accent} 120%)`,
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
                    <Icon icon="mdi:cellphone" className="w-16 h-16 text-[#e8eef5]" />
                  )}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      <ButtonLink href="/apps/" color="#152238" text="View all apps" />
    </section>
  );
}

export default AppsSection;
