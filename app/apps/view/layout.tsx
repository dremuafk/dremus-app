import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "App details",
  description: "App details, downloads, pictures, and videos on Dremu's App.",
  robots: { index: false, follow: true },
};

export default function AppViewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
