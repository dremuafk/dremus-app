"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  loadPartnersContent,
  resolvePartnerNameStyle,
  visiblePartnerLogos,
  type PartnersContent,
} from "@/lib/partners";

export default function PartnersSection() {
  const [content, setContent] = useState<PartnersContent | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadPartnersContent().then((next) => {
      if (!cancelled) setContent(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const logos = content ? visiblePartnerLogos(content.logos) : [];
  if (!content || !logos.length) return null;

  const loop = [...logos, ...logos];
  const width = content.tileWidth;
  const height = content.tileHeight;
  const lgWidth = Math.round(width * 1.25);
  const lgHeight = Math.round(height * 1.17);
  const defaults = content.nameStyleDefaults;

  return (
    <section className="relative bg-[#0f1a2a] lg:py-[90px] py-[70px] overflow-hidden">
      <div className="lg:px-[80px] px-[24px]">
        <p className="text-[11.5px] tracking-[0.2em] uppercase text-[#a8b6c8]">
          {content.eyebrow}
        </p>
        <h2 className="mt-3 text-[28px] lg:text-[2.2vw] font-medium text-[#f4f7fb] max-w-[18ch]">
          {content.title}
        </h2>
      </div>

      <div className="mt-12 relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-16 lg:w-28 z-10 bg-gradient-to-r from-[#0f1a2a] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-16 lg:w-28 z-10 bg-gradient-to-l from-[#0f1a2a] to-transparent" />

        <div
          className="partners-marquee flex w-max gap-8 lg:gap-12 items-center"
          style={{ animationDuration: `${content.speedSeconds}s` }}
        >
          {loop.map((partner, index) => {
            const nameStyle = resolvePartnerNameStyle(defaults, partner.nameStyle);
            return (
              <div
                key={`${partner.id}-${index}`}
                className="partners-tile shrink-0 bg-[#152238] border border-[#2f4563] flex flex-col items-center justify-center gap-3 px-4 py-5"
                title={partner.name}
                style={
                  {
                    "--partner-w": `${width}px`,
                    "--partner-h": `${height}px`,
                    "--partner-w-lg": `${lgWidth}px`,
                    "--partner-h-lg": `${lgHeight}px`,
                  } as CSSProperties
                }
              >
                <div className="flex-1 w-full min-h-0 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={partner.logo}
                    alt={partner.name || "Partner logo"}
                    className="max-w-full max-h-full object-contain opacity-95"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <p
                  className="shrink-0 w-full text-center leading-tight line-clamp-2"
                  style={{
                    fontSize: `${nameStyle.fontSize}px`,
                    fontWeight: nameStyle.fontWeight,
                    fontStyle: nameStyle.fontStyle,
                    color: nameStyle.color,
                    textTransform: nameStyle.textTransform,
                    letterSpacing:
                      nameStyle.textTransform === "uppercase" ? "0.06em" : "0.02em",
                  }}
                >
                  {partner.name}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
