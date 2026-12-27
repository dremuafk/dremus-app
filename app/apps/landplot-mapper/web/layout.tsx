import type { Metadata } from "next";
import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "LandPlot Mapper Online",
    description:
      "Use LandPlot Mapper in your browser — enter coordinates, review area, save plots. Ads support the free online version.",
    path: "/apps/landplot-mapper/web/",
  }),
  appleWebApp: {
    capable: true,
    title: "LandPlot Mapper",
    statusBarStyle: "default",
  },
  manifest: "/apps/landplot-mapper/web/manifest.webmanifest",
  icons: {
    apple: "/apps/landplot-mapper/icon-512.png",
  },
};

/** Full-window web app shell (no marketing chrome). */
export default function LandPlotWebLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-[#F7F5F2]">{children}</div>;
}
