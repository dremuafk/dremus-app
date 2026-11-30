import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/lib/apps";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact Dremu's App and Murtessa Afework at ${CONTACT_EMAIL}. Questions about downloads, Play Store listings, or new app ideas.`,
  alternates: { canonical: "/contact/" },
  openGraph: {
    title: "Contact | Dremu's App",
    description: `Reach Murtessa Afework at ${CONTACT_EMAIL}.`,
    url: "/contact/",
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
