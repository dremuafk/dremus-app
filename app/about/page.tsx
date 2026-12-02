"use client";

import { useEffect, useState } from "react";
import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import AboutContentView from "../components/AboutContentView";
import { getDefaultAbout, loadAboutContent, type AboutContent } from "@/lib/about";

export default function AboutPage() {
  const [hero, setHero] = useState<Pick<AboutContent, "eyebrow" | "title" | "subtitle">>(() => {
    const about = getDefaultAbout();
    return {
      eyebrow: about.eyebrow,
      title: about.title,
      subtitle: about.subtitle,
    };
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
