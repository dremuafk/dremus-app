"use client";

import { useEffect } from "react";
import { CLOUDFLARE_MAPPER_URL } from "@/lib/mapper-online";

/** Sends old GitHub mapper visits to the Cloudflare host. */
export default function MapperMovedNotice() {
  useEffect(() => {
    window.location.replace(CLOUDFLARE_MAPPER_URL);
  }, []);

  return (
    <main className="min-h-screen bg-[#F7F5F2] text-[#1F4E5F] px-6 py-16">
      <div className="mx-auto max-w-[40rem] space-y-4">
        <h1 className="text-[28px] font-medium">LandPlot Mapper online has moved</h1>
        <p className="text-[15px] leading-[1.7]">
          The browser tool now runs at{" "}
          <a className="underline" href={CLOUDFLARE_MAPPER_URL}>
            {CLOUDFLARE_MAPPER_URL}
          </a>
          . You will be sent there automatically. Guides, privacy, and contact
          stay available on this catalog site and on the mapper site.
        </p>
      </div>
    </main>
  );
}
