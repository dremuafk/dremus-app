import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Apps — LandPlot Mapper & Smart CV",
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
  },
};

export default function AppsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
