"use client";

import { useEffect } from "react";
import { CLOUDFLARE_MAPPER_URL } from "@/lib/mapper-online";

async function clearGithubCaches() {
  if (!("caches" in window)) return;
  const keys = await caches.keys();
  await Promise.all(keys.map((key) => caches.delete(key)));
}

async function retireGithubWebApp() {
  try {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    }
    await clearGithubCaches();
    window.setTimeout(() => {
      void clearGithubCaches();
    }, 1500);
  } catch {
    /* The move notice still shows if cache cleanup fails. */
  }
}

/** Old GitHub Home Screen installs must not open the mapper. */
export default function MapperMovedNotice() {
  useEffect(() => {
    void retireGithubWebApp();
  }, []);

  return (
    <main className="min-h-screen bg-[#F7F5F2] text-[#1F4E5F] px-6 py-16">
      <div className="mx-auto max-w-[40rem] space-y-4">
        <h1 className="text-[28px] font-medium">This Home Screen app has moved</h1>
        <p className="text-[15px] leading-[1.7]">
          The GitHub copy of LandPlot Mapper online no longer opens the map.
          Use the new site, then add that page to the Home Screen if you want
          the shortcut again.
        </p>
        <p className="text-[15px] leading-[1.7]">
          <a className="underline font-medium" href={CLOUDFLARE_MAPPER_URL}>
            Open the new LandPlot Mapper
          </a>
        </p>
        <p className="text-[14px] leading-[1.7] opacity-80">
          {CLOUDFLARE_MAPPER_URL}
        </p>
        <p className="text-[14px] leading-[1.7] opacity-80">
          Plots saved only inside this old GitHub app will not open here.
          Files you already exported, such as KML, KMZ, or a plot package, can
          still be imported on the new site.
        </p>
      </div>
    </main>
  );
}
