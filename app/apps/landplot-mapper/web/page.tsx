import type { Metadata } from "next";
import LandPlotWebLoader from "./LandPlotWebLoader";

export const metadata: Metadata = {
  title: "LandPlot Mapper Online",
  description:
    "Use LandPlot Mapper in your browser — enter coordinates, review area, save plots. Ads support the free online version.",
  robots: { index: true, follow: true },
};

/** Heavy map/PDF code loads only on this route via client dynamic import. */
export default function LandPlotWebPage() {
  return <LandPlotWebLoader />;
}
