import type { Metadata } from "next";
import Navbar from "./components/Navbar";
import ClientMobNavbar from "./components/ClientMobNavbar";
import HeroFirstPaint from "./components/home/HeroFirstPaint";
import HomeBanner from "./components/home/HomeBanner";
import IntroSection from "./components/home/IntroSection";
import DeferredAppsSection from "./components/home/DeferredAppsSection";
import DeferredHomeSections from "./components/DeferredHomeSections";
import DeferredSmoothScroll from "./components/DeferredSmoothScroll";
import Footer from "./components/Footer";
import ScrollToTop from "./components/ScrollToTop";
import CloudflareMapperHome from "./components/CloudflareMapperHome";
import { SITE_DESCRIPTION, SITE_NAME, SITE_ORIGIN, SITE_URL } from "@/lib/site";
import { appDetailPath, apps } from "@/lib/apps";
import { isCloudflareHost } from "@/lib/mapper-online";
import { asset } from "@/lib/paths";

export const metadata: Metadata = {
  title: {
    absolute: isCloudflareHost()
      ? `${SITE_NAME} online — map a plot in the browser`
      : `${SITE_NAME} — Desktop, Android & web`,
  },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

function absoluteAsset(path?: string) {
  if (!path) return undefined;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/dremus-app")) return `${SITE_ORIGIN}${path}`;
  return `${SITE_URL}${path}`;
}

const softwareJsonLd = {
  "@context": "https://schema.org",
  "@graph": apps.map((app) => ({
    "@type": "SoftwareApplication",
    name: app.name,
    description: app.description,
    applicationCategory: app.category,
    operatingSystem: app.platforms
      .map((p) =>
        p === "windows" ? "Windows" : p === "android" ? "Android" : "Web Browser",
      )
      .join(", "),
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    url: `${SITE_URL}${appDetailPath(app.id)}`,
    image: absoluteAsset(app.icon || app.cover),
    author: {
      "@type": "Person",
      name: "Murtessa Afework",
    },
    ...(app.playStoreUrl ? { installUrl: app.playStoreUrl } : {}),
    ...(app.windowsDownloadUrl && app.windowsDownloadUrl !== "private"
      ? { downloadUrl: absoluteAsset(app.windowsDownloadUrl) }
      : {}),
  })),
};

export default function Home() {
  if (isCloudflareHost()) {
    return <CloudflareMapperHome />;
  }
  const heroPreload = asset("/apps/landplot-mapper/promo-landscape.webp");
  const iconPreload = asset("/apps/landplot-mapper/icon-transparent.webp");
  return (
    <>
      <link rel="preload" as="image" href={heroPreload} type="image/webp" />
      <link rel="preload" as="image" href={iconPreload} type="image/webp" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }}
      />
      <DeferredSmoothScroll />
      <div id="top" />
      <Navbar />
      <ClientMobNavbar />
      {/* SSR brand paint first; client Banner enhances with carousel. */}
      <HeroFirstPaint />
      <HomeBanner />

      <div className="site-motion w-full absolute bg-black mt-[100vh] z-10" data-scroll-extent>
        <IntroSection />
        <DeferredAppsSection />
        <DeferredHomeSections />
        <Footer />
      </div>
      <ScrollToTop />
    </>
  );
}
