import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Apps — LandPlot Mapper & Smart CV",
  description:
    "Download LandPlot Mapper for Windows and Android, and get Smart CV on Google Play. Windows installers and Play Store links from Dremu's App.",
  keywords: [
    "LandPlot Mapper download",
    "Smart CV Google Play",
    "land plot mapper Windows",
    "offline resume builder",
  ],
  alternates: { canonical: "/apps/" },
  openGraph: {
    title: "Apps | Dremu's App",
    description:
      "Windows downloads and Google Play links for LandPlot Mapper and Smart CV.",
    url: "/apps/",
  },
};

export default function AppsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
