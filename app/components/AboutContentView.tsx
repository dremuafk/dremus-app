"use client";

import { useEffect, useState } from "react";
import ButtonLink from "./ButtonLink";
import { defaultAbout, loadAboutContent, type AboutContent } from "@/lib/about";

export default function AboutContentView() {
  const [content, setContent] = useState<AboutContent>(defaultAbout);

  useEffect(() => {
    let cancelled = false;
    loadAboutContent().then((next) => {
      if (!cancelled) setContent(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="lg:px-[80px] px-[24px] lg:py-[110px] py-[80px] bg-[#e8eef5]">
      <div className="max-w-[720px]">
        <p className="text-[11.5px] tracking-[0.2em] uppercase text-[#152238]">{content.nameLabel}</p>
        <h2 className="mt-4 text-[36px] lg:text-[2.6vw] font-medium text-[#152238] leading-tight">
          {content.headline}
        </h2>

        {content.paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 40)} className="mt-8 text-[16px] leading-[1.7] text-[#152238]/85">
            {paragraph}
          </p>
        ))}

        {content.photos.length > 0 && (
          <div className="mt-12 grid grid-cols-2 gap-4">
            {content.photos.map((photo) => (
              <div key={photo.url} className="relative aspect-[4/5] overflow-hidden bg-[#0f1a2a]/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        )}

        <div className="mt-10 flex flex-col gap-3 text-[14px] tracking-[0.08em] uppercase text-[#152238]/80">
          <p>{content.email}</p>
          <p>{content.phone}</p>
          <p>{content.location}</p>
        </div>

        <ButtonLink href="/apps/" color="#152238" text="See the apps" />
      </div>
    </section>
  );
}
