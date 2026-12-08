import { basePath } from "./paths";

/** Canonical public origin (GitHub Pages project site). */
export const SITE_ORIGIN = "https://dremuafk.github.io";

/** Full site root including basePath, no trailing slash. */
export const SITE_URL = `${SITE_ORIGIN}${basePath || "/dremus-app"}`;

export const SITE_NAME = "Dremu's App";
/** Extra names Google / schema can associate with the site. */
export const SITE_ALTERNATE_NAMES = ["Dremu", "Dremus App", "dremuafk", "Dremu App"];

export const SITE_TAGLINE =
  "Windows downloads, Google Play apps, and web/online tools by Murtessa Afework.";

export const SITE_DESCRIPTION =
  "Dremu's App (dremuafk) — Windows desktop downloads, Android apps on Google Play, and web/online tools like LandPlot Mapper. Practical software by Murtessa Afework in Ethiopia.";

/** Optional Google Search Console HTML-tag verification code (no spaces). */
export const GOOGLE_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || "";

export function absoluteUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized === "/" ? "/" : normalized}`;
}
