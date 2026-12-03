import type { Metadata } from "next";
import Script from "next/script";
import LandPlotWebApp from "@/app/components/landplot-web/LandPlotWebApp";
import { ADSENSE_CLIENT } from "@/lib/adsense";

export const metadata: Metadata = {
  title: "LandPlot Mapper Online",
  description:
    "Use LandPlot Mapper in your browser — enter coordinates, review area, save plots. Ads support the free online version.",
  robots: { index: true, follow: true },
};

export default function LandPlotWebPage() {
  return (
    <>
      <Script
        async
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
        crossOrigin="anonymous"
        strategy="afterInteractive"
      />
      {/* Auto ads + site verification helper meta for AdSense crawl */}
      <Script id="adsense-auto-ads" strategy="afterInteractive">{`
        (adsbygoogle = window.adsbygoogle || []).push({
          google_ad_client: "${ADSENSE_CLIENT}",
          enable_page_level_ads: true
        });
      `}</Script>
      <LandPlotWebApp />
    </>
  );
}
