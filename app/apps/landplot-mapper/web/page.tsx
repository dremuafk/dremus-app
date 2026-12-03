import type { Metadata } from "next";
import LandPlotWebApp from "@/app/components/landplot-web/LandPlotWebApp";

export const metadata: Metadata = {
  title: "LandPlot Mapper Online",
  description:
    "Use LandPlot Mapper in your browser — enter coordinates, review area, save plots. Ads support the free online version.",
  robots: { index: true, follow: true },
};

/** AdSense script loads once in root layout; page-level auto-ads are not enabled here (manual slots only). */
export default function LandPlotWebPage() {
  return <LandPlotWebApp />;
}
