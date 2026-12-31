import { CLOUDFLARE_MAPPER_ORIGIN } from "./mapper-online";
import { basePath } from "./paths";

const cloudflareHost = process.env.NEXT_PUBLIC_HOST === "cloudflare";

/** Canonical public origin for this build. */
export const SITE_ORIGIN = cloudflareHost
  ? process.env.NEXT_PUBLIC_SITE_ORIGIN?.trim() || CLOUDFLARE_MAPPER_ORIGIN
  : "https://dremuafk.github.io";

/** Full site root including basePath, no trailing slash. */
export const SITE_URL = cloudflareHost
  ? SITE_ORIGIN
  : `${SITE_ORIGIN}${basePath || "/dremus-app"}`;

export const SITE_NAME = cloudflareHost ? "LandPlot Mapper" : "Dremu's App";
/** Extra names Google / schema can associate with the site. */
export const SITE_ALTERNATE_NAMES = cloudflareHost
  ? ["LandPlot Mapper Online", "LandPlot Mapper", "Dremu's App"]
  : ["Dremu", "Dremus App", "dremuafk", "Dremu App"];

export const SITE_TAGLINE = cloudflareHost
  ? "Record a land plot in the browser, measure area, and export a map report."
  : "Windows downloads, Google Play apps, and web/online tools by Murtessa Afework.";

export const SITE_DESCRIPTION = cloudflareHost
  ? "LandPlot Mapper online — enter coordinates, draw a plot, import Excel or KML, measure area, and export a map report. Field guides, privacy, and contact from Murtessa Afework."
  : "Dremu's App (dremuafk) — Windows desktop downloads, Android apps on Google Play, and web/online tools like LandPlot Mapper. Practical software by Murtessa Afework in Ethiopia.";

/** Optional Google Search Console HTML-tag verification code (no spaces). */
export const GOOGLE_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || "";

export function absoluteUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized === "/" ? "/" : normalized}`;
}
