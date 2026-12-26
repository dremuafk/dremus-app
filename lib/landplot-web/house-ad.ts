import { appDetailPath, type AppItem } from "@/lib/apps";
import { openAdInNewTab } from "@/lib/landplot-web/ad-click";
import { asset } from "@/lib/paths";

/** Play Store when the app is listed there; otherwise the website app page. */
export function houseAdHref(
  app: AppItem,
  variant: "default" | "windows" = "default",
): string {
  if (variant === "windows") {
    if (app.windowsDownloadUrl && app.windowsDownloadUrl !== "private") {
      return app.windowsDownloadUrl;
    }
    return asset(appDetailPath(app.id));
  }
  if (app.playStoreUrl) return app.playStoreUrl;
  if (app.windowsDownloadUrl && app.windowsDownloadUrl !== "private") {
    return app.windowsDownloadUrl;
  }
  return asset(appDetailPath(app.id));
}

/** Open a house-ad destination in a new focused tab. Never replace the mapper. */
export function openHouseAd(href: string): void {
  openAdInNewTab(href);
}
