import type { Metadata } from "next";
import Script from "next/script";
import LandPlotWebApp from "@/app/components/landplot-web/LandPlotWebApp";

export const metadata: Metadata = {
  title: "LandPlot Mapper Online",
  description:
    "Use LandPlot Mapper in your browser — enter coordinates, review area, save plots. Ads support the free online version.",
  robots: { index: true, follow: true },
};

export default function LandPlotWebPage() {
  const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();

  return (
    <>
      {adsenseClient ? (
        <Script
          async
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
      ) : null}
      <LandPlotWebApp />
    </>
  );
}
