import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import localFont from "next/font/local";
import { ADSENSE_CLIENT } from "@/lib/adsense";
import {
  GOOGLE_SITE_VERIFICATION,
  SITE_ALTERNATE_NAMES,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_URL,
} from "@/lib/site";
import { CONTACT_EMAIL, CONTACT_TELEGRAM } from "@/lib/apps";
import { AuthProvider } from "./components/AuthProvider";
import CookieConsentBanner from "./components/CookieConsent";
import { LanguageProvider } from "./components/LanguageProvider";
import RouteProgressHost from "./components/RouteProgressHost";
import SiteMotion from "./components/SiteMotion";
import SkipLink from "./components/SkipLink";
import { ogImageUrl } from "@/lib/seo";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "900"],
  preload: true,
  adjustFontFallback: true,
});

const ethiopic = localFont({
  src: "./fonts/NotoSansEthiopic-Ethiopic.woff2",
  variable: "--font-ethiopic",
  display: "swap",
  weight: "400 700",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(`${SITE_URL}/`),
  title: {
    default:
      process.env.NEXT_PUBLIC_HOST === "cloudflare"
        ? `${SITE_NAME} online — map a plot in the browser`
        : `${SITE_NAME} — Desktop, Android & web`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: "Murtessa Afework", url: `${SITE_URL}/about/` }],
  creator: "Murtessa Afework",
  keywords: [
    "Dremu's App",
    "Dremu",
    "dremuafk",
    "dremuafk.github.io",
    "LandPlot Mapper",
    "Smart CV",
    "Windows download",
    "Google Play",
    "web app",
    "online tools",
    "land plot map",
    "resume builder",
    "Murtessa Afework",
    "Ethiopia apps",
    "Addis Ababa",
    CONTACT_TELEGRAM,
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${SITE_URL}/`,
    siteName: SITE_NAME,
    title:
      process.env.NEXT_PUBLIC_HOST === "cloudflare"
        ? `${SITE_NAME} online — map a plot in the browser`
        : `${SITE_NAME} — Desktop, Android & web`,
    description: SITE_DESCRIPTION,
    images: [{ url: ogImageUrl(), width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title:
      process.env.NEXT_PUBLIC_HOST === "cloudflare"
        ? `${SITE_NAME} online — map a plot in the browser`
        : `${SITE_NAME} — Desktop, Android & web`,
    description: SITE_DESCRIPTION,
    images: [ogImageUrl()],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  ...(GOOGLE_SITE_VERIFICATION
    ? { verification: { google: GOOGLE_SITE_VERIFICATION } }
    : {}),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1220",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: SITE_ALTERNATE_NAMES,
      url: `${SITE_URL}/`,
      email: CONTACT_EMAIL,
      description: SITE_TAGLINE,
      sameAs: [
        "https://t.me/dremu",
        "https://github.com/dremuafk",
        "https://github.com/dremuafk/dremus-app",
      ],
      founder: {
        "@type": "Person",
        name: "Murtessa Afework",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      alternateName: SITE_ALTERNATE_NAMES,
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en",
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {ADSENSE_CLIENT ? (
          <>
            <meta name="google-adsense-account" content={ADSENSE_CLIENT} />
            <script
              async
              src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
              crossOrigin="anonymous"
            />
          </>
        ) : null}
        <link rel="sitemap" type="application/xml" href={`${SITE_URL}/sitemap.xml`} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className={`${montserrat.variable} ${ethiopic.variable} antialiased`}>
        <LanguageProvider>
          <SkipLink />
          <SiteMotion />
          <RouteProgressHost />
          <AuthProvider>
            <div id="main">{children}</div>
          </AuthProvider>
          <CookieConsentBanner />
        </LanguageProvider>
      </body>
    </html>
  );
}
