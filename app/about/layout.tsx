import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Murtessa Afework and Dremu's App — independent developer building Android and Windows apps in Addis Ababa, Ethiopia.",
  alternates: { canonical: "/about/" },
  openGraph: {
    title: "About | Dremu's App",
    description:
      "Independent developer behind LandPlot Mapper and Smart CV. Based in Addis Ababa, Ethiopia.",
    url: "/about/",
  },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
