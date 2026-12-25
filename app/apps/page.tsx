"use client";

import InnerPageShell from "../components/InnerPageShell";
import PageHero from "../components/PageHero";
import AppsCatalog from "../components/AppsCatalog";

export default function AppsPage() {
  return (
    <InnerPageShell>
      <PageHero
        eyebrow="Catalog"
        title="Apps"
        subtitle="Windows downloads and Google Play links for every product we publish."
      />

      <section className="site-motion lg:px-[80px] px-[24px] lg:py-[100px] py-[70px] bg-[#f0f4f8]">
        <AppsCatalog mode="page" />
      </section>
    </InnerPageShell>
  );
}
