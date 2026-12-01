"use client";

import { useEffect, useState } from "react";
import ButtonLink from "../ButtonLink";
import AppsCatalog from "../AppsCatalog";
import { loadPublicApps } from "@/lib/catalog";
import { apps as staticApps } from "@/lib/apps";

function AppsSection() {
  const [totalApps, setTotalApps] = useState(staticApps.length);

  useEffect(() => {
    let cancelled = false;
    loadPublicApps().then((list) => {
      if (!cancelled && list.length) setTotalApps(list.length);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="relative bg-[#f0f4f8] lg:px-[80px] px-[24px] lg:py-[120px] py-[90px]">
      <p className="lg:text-[0.75vw] text-[11.5px] font-normal tracking-[0.2em] uppercase text-[#152238]">
        Featured
      </p>
      <h2 className="lg:text-[3vw] text-[36px] font-medium text-[#152238] mt-[16px]">Our apps</h2>
      <AppsCatalog mode="home" />
      {totalApps > 0 && (
        <div className="mt-12">
          <ButtonLink href="/apps/" color="#152238" text="View all apps" />
          {totalApps > 5 && (
            <p className="mt-3 text-[13px] text-[#152238]/65">
              Showing 5 of {totalApps} apps on the home page.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default AppsSection;
