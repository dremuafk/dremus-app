"use client";

import { getPartnerLogos } from "@/lib/partners";

export default function PartnersSection() {
  const logos = getPartnerLogos();
  const loop = [...logos, ...logos];

  return (
    <section className="relative bg-[#0f1a2a] lg:py-[90px] py-[70px] overflow-hidden">
      <div className="lg:px-[80px] px-[24px]">
        <p className="text-[11.5px] tracking-[0.2em] uppercase text-[#a8b6c8]">Partners</p>
        <h2 className="mt-3 text-[28px] lg:text-[2.2vw] font-medium text-[#f4f7fb] max-w-[18ch]">
          Companies we work alongside
        </h2>
      </div>

      <div className="mt-12 relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-16 lg:w-28 z-10 bg-gradient-to-r from-[#0f1a2a] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-16 lg:w-28 z-10 bg-gradient-to-l from-[#0f1a2a] to-transparent" />

        <div className="partners-marquee flex w-max gap-10 lg:gap-14 items-center">
          {loop.map((partner, index) => (
            <div
              key={`${partner.id}-${index}`}
              className="shrink-0 w-[120px] h-[72px] lg:w-[150px] lg:h-[84px] bg-[#152238] border border-[#2f4563] flex items-center justify-center px-4"
              title={partner.name}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={partner.logo}
                alt={partner.name}
                className="max-h-[48px] lg:max-h-[56px] w-auto object-contain opacity-90"
                loading="lazy"
                decoding="async"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
