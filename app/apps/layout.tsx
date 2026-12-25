import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Apps — LandPlot Mapper & Smart CV",
    template: "%s | Dremu's App",
  },
  description:
    "LandPlot Mapper for Windows, Android, and web/online; Smart CV on Google Play. Downloads and browser tools from Dremu's App.",
  keywords: [
    "LandPlot Mapper download",
    "LandPlot Mapper online",
    "Smart CV Google Play",
    "land plot mapper Windows",
    "offline resume builder",
    "web app",
  ],
  alternates: { canonical: "/apps/" },
  openGraph: {
    title: "Apps | Dremu's App",
    description:
      "Windows, Google Play, and web/online tools — LandPlot Mapper and Smart CV from Dremu's App.",
    url: "/apps/",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Dremu's App" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Apps | Dremu's App",
    description:
      "Windows, Google Play, and web/online tools — LandPlot Mapper and Smart CV from Dremu's App.",
    images: ["/og.jpg"],
  },
};

export default function AppsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
