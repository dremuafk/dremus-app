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
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Dremu's App" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "About | Dremu's App",
    description:
      "Independent studio behind LandPlot Mapper, Smart CV, and web/online tools. Based in Addis Ababa, Ethiopia.",
    images: ["/og.jpg"],
  },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
