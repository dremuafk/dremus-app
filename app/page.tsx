import type { Metadata } from "next";
import Navbar from "./components/Navbar";
import MobNavbar from "./components/MobNavbar";
import Banner from "./components/home/Banner";
import IntroSection from "./components/home/IntroSection";
import AppsSection from "./components/home/AppsSection";
import PlatformsSection from "./components/home/PlatformsSection";
import PartnersSection from "./components/home/PartnersSection";
import Footer from "./components/Footer";
import SmoothScroll from "./components/SmoothScroll";
import ScrollToTop from "./components/ScrollToTop";
import { SITE_DESCRIPTION, SITE_NAME, SITE_ORIGIN, SITE_URL } from "@/lib/site";
import { appDetailPath, apps } from "@/lib/apps";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} — Desktop & Android apps` },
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
      .map((p) => (p === "windows" ? "Windows" : "Android"))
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
    ...(app.windowsDownloadUrl
      ? { downloadUrl: absoluteAsset(app.windowsDownloadUrl) }
      : {}),
  })),
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }}
      />
      <SmoothScroll />
      <div id="top" />
      <Navbar />
      <MobNavbar />
      <Banner />

      <div className="w-full absolute bg-black mt-[100vh] z-10" data-scroll-extent>
        <IntroSection />
        <AppsSection />
        <PlatformsSection />
        <PartnersSection />
        <Footer />
      </div>
      <ScrollToTop />
    </>
  );
}
