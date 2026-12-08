import type { ReactNode } from "react";

/**
 * Full-window web app shell (no marketing chrome).
 * Side rails may show contained house ads; overlay/vignette networks stay off.
 */
export default function LandPlotWebLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="min-h-screen bg-[#F7F5F2] overflow-x-hidden"
      data-lp-tool="landplot-web"
    >
      {children}
    </div>
  );
}
