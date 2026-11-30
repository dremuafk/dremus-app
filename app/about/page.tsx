"use client";

import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import ButtonLink from "../components/ButtonLink";
import { CONTACT_EMAIL, CONTACT_PHONE } from "@/lib/apps";
import { asset } from "@/lib/paths";

/**
 * About photos — add files under public/about/ then list them here.
 * See USER_GUIDE.txt for the full steps.
 */
const aboutPhotos: { src: string; alt: string }[] = [
  // Example (uncomment after you add the file):
  // { src: asset("/about/me-1.jpg"), alt: "Murtessa Afework" },
];

export default function AboutPage() {
  return (
    <InnerPageShell>
      <PageHero
        eyebrow="About"
        title="About me"
        subtitle="Apps built in Ethiopia for phones and desktops — clear tools people can actually use."
      />

      <section className="lg:px-[80px] px-[24px] lg:py-[110px] py-[80px] bg-[#e8eef5]">
        <div className="max-w-[720px]">
          <p className="text-[11.5px] tracking-[0.2em] uppercase text-[#152238]">Murtessa Afework</p>
          <h2 className="mt-4 text-[36px] lg:text-[2.6vw] font-medium text-[#152238] leading-tight">
            Independent developer behind Dremu&apos;s App.
          </h2>

          {/* YOUR STORY — edit these paragraphs anytime */}
          <p className="mt-8 text-[16px] leading-[1.7] text-[#152238]/85">
            I build practical software for Android and Windows. Dremu&apos;s App is the public home for those products —
            desktop installers you can download here, and Android apps on Google Play.
          </p>
          <p className="mt-6 text-[16px] leading-[1.7] text-[#152238]/85">
            Based in Addis Ababa, Ethiopia. This About page will grow with more personal detail later — for now, the
            apps and how to reach me are what matter most.
          </p>
          {/* Add more <p>...</p> blocks here as your story grows. */}

          {aboutPhotos.length > 0 && (
            <div className="mt-12 grid grid-cols-2 gap-4">
              {aboutPhotos.map((photo) => (
                <div key={photo.src} className="relative aspect-[4/5] overflow-hidden bg-[#0f1a2a]/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.src} alt={photo.alt} className="absolute inset-0 w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}

          <div className="mt-10 flex flex-col gap-3 text-[14px] tracking-[0.08em] uppercase text-[#152238]/80">
            <p>{CONTACT_EMAIL}</p>
            <p>{CONTACT_PHONE}</p>
            <p>Addis Ababa, Ethiopia</p>
          </div>

          <ButtonLink href="/apps/" color="#152238" text="See the apps" />
        </div>
      </section>
    </InnerPageShell>
  );
}
