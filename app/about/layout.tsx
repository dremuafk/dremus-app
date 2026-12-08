import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Murtessa Afework and Dremu's App — Windows, Android, and web/online tools built in Addis Ababa, Ethiopia.",
  alternates: { canonical: "/about/" },
  openGraph: {
    title: "About | Dremu's App",
    description:
      "Independent studio behind LandPlot Mapper, Smart CV, and web/online tools. Based in Addis Ababa, Ethiopia.",
    url: "/about/",
  },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
