"use client";

import ButtonLink from "../ButtonLink";
import AppsCatalog from "../AppsCatalog";

function AppsSection() {
  return (
    <section className="relative bg-[#f0f4f8] lg:px-[80px] px-[24px] lg:py-[120px] py-[90px]">
      <p className="lg:text-[0.75vw] text-[11.5px] font-normal tracking-[0.2em] uppercase text-[#152238]">
        Featured
      </p>
      <h2 className="lg:text-[3vw] text-[36px] font-medium text-[#152238] mt-[16px]">Our apps</h2>
      <AppsCatalog mode="home" />
      <ButtonLink href="/apps/" color="#152238" text="View all apps" />
    </section>
  );
}

export default AppsSection;
