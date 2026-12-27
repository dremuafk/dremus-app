/** True only for the online LandPlot Mapper, including the iPhone Home Screen shortcut. */
export function isLandPlotMapperWeb(
  pathname = typeof window === "undefined" ? "" : window.location.pathname,
): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return (
    path.endsWith("/apps/landplot-mapper/web") ||
    path.includes("/apps/landplot-mapper/web/")
  );
}
