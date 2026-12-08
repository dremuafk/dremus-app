"use client";

import { useEffect, useState } from "react";
import ButtonLink from "../ButtonLink";
import AppsCatalog from "../AppsCatalog";
import { apps as staticApps } from "@/lib/apps";
import { defaultHomeSettings } from "@/lib/homeSettings-core";

function AppsSection() {
  const [totalApps, setTotalApps] = useState(staticApps.length);
  const [homeLimit, setHomeLimit] = useState(defaultHomeSettings.homeAppsLimit);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [{ loadPublicApps }, { loadHomeSettings }] = await Promise.all([
        import("@/lib/catalog"),
        import("@/lib/homeSettings"),
      ]);
      if (cancelled) return;
      const [list, home] = await Promise.all([
        loadPublicApps(),
        loadHomeSettings(),
      ]);
      if (cancelled) return;
      if (list.length) setTotalApps(list.filter((a) => a.visible !== false).length);
      setHomeLimit(home.homeAppsLimit);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const showing =
    !homeLimit || homeLimit <= 0 ? totalApps : Math.min(homeLimit, totalApps);
  const capped = homeLimit > 0 && totalApps > homeLimit;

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
          {capped && (
            <p className="mt-3 text-[13px] text-[#152238]/65">
              Showing {showing} of {totalApps} apps on the home page.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default AppsSection;
