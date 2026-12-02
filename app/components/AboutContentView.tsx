"use client";

import { useEffect, useState } from "react";
import ButtonLink from "./ButtonLink";
import AboutPhotoSlide from "./AboutPhotoSlide";
import AboutTeamSection from "./AboutTeamSection";
import {
  getDefaultAbout,
  loadAboutContent,
  telegramProfileUrl,
  type AboutContent,
} from "@/lib/about";

export default function AboutContentView() {
  const [content, setContent] = useState<AboutContent>(() => getDefaultAbout());

  useEffect(() => {
    let cancelled = false;
    loadAboutContent().then((next) => {
      if (!cancelled) setContent(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const hasSlides = content.photos.length > 0;
  const hasProfile = Boolean(content.profilePhoto?.url);

  return (
    <>
      <section className="relative overflow-hidden lg:px-[80px] px-[24px] lg:py-[110px] py-[80px] bg-[#e8eef5]">
        {hasSlides && (
          <AboutPhotoSlide
            photos={content.photos}
            variant="background"
            overlay={content.slideOverlay}
          />
        )}

        <div className="relative z-10 max-w-[1100px] mx-auto grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-10 lg:gap-16 items-start">
          <div className="order-2 lg:order-1">
            <div
              className={`rounded-[28px] p-1 ${
                hasSlides
                  ? "bg-[#e8eef5]/45 backdrop-blur-[2px] lg:bg-transparent lg:backdrop-blur-0"
                  : ""
              }`}
            >
              <p className="text-[11.5px] tracking-[0.2em] uppercase text-[#152238]">
                {content.nameLabel}
              </p>
              <h2 className="mt-2 text-[32px] lg:text-[2.4vw] font-medium text-[#152238] leading-tight">
                {content.headline}
              </h2>

              {content.paragraphs.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 40)}
                  className="mt-8 text-[16px] leading-[1.7] text-[#152238]/85"
                >
                  {paragraph}
                </p>
              ))}

              <div className="mt-10 flex flex-col gap-3 text-[14px] tracking-[0.04em] text-[#152238]/80">
                <p className="normal-case">{content.email}</p>
                <p>{content.phone}</p>
                {content.telegram ? (
                  <a
                    href={telegramProfileUrl(content.telegram)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="normal-case hover:text-[#152238] transition-colors"
                  >
                    {content.telegram}
                  </a>
                ) : null}
                <p>{content.location}</p>
              </div>

              <ButtonLink href="/apps/" color="#152238" text="See the apps" />
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:sticky lg:top-28">
            {hasProfile ? (
              <div className="relative w-full overflow-hidden rounded-[28px] bg-[#0f1a2a] aspect-[4/5] lg:aspect-[5/6] shadow-[0_24px_60px_rgba(15,26,42,0.22)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={content.profilePhoto!.url}
                  alt={content.profilePhoto!.alt || content.nameLabel}
                  className="absolute inset-0 w-full h-full object-cover"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(11,18,32,0.12) 0%, rgba(11,18,32,0.05) 45%, rgba(11,18,32,0.4) 100%)",
                  }}
                />
              </div>
            ) : hasSlides ? (
              <AboutPhotoSlide photos={content.photos} variant="card" />
            ) : null}
          </div>
        </div>
      </section>

      <AboutTeamSection members={content.team} />
    </>
  );
}
