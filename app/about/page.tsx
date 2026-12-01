"use client";

import { useEffect, useState } from "react";
import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import AboutContentView from "../components/AboutContentView";
import { defaultAbout, loadAboutContent, type AboutContent } from "@/lib/about";

export default function AboutPage() {
  const [hero, setHero] = useState<Pick<AboutContent, "eyebrow" | "title" | "subtitle">>({
    eyebrow: defaultAbout.eyebrow,
    title: defaultAbout.title,
    subtitle: defaultAbout.subtitle,
  });

  useEffect(() => {
    let cancelled = false;
    loadAboutContent().then((content) => {
      if (!cancelled) {
        setHero({
          eyebrow: content.eyebrow,
          title: content.title,
          subtitle: content.subtitle,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <InnerPageShell>
      <PageHero eyebrow={hero.eyebrow} title={hero.title} subtitle={hero.subtitle} />
      <AboutContentView />
    </InnerPageShell>
  );
}
