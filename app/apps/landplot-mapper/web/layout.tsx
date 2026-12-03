import type { ReactNode } from "react";

/** Full-window web app shell (no marketing chrome). */
export default function LandPlotWebLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-[#F7F5F2]">{children}</div>;
}
