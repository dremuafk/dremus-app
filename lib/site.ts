import { basePath } from "./paths";

/** Canonical public origin (GitHub Pages project site). */
export const SITE_ORIGIN = "https://dremuafk.github.io";

/** Full site root including basePath, no trailing slash. */
export const SITE_URL = `${SITE_ORIGIN}${basePath || "/dremus-app"}`;

export const SITE_NAME = "Dremu's App";
export const SITE_TAGLINE =
  "Windows desktop downloads and Google Play links for apps by Murtessa Afework.";

export const SITE_DESCRIPTION =
  "Download LandPlot Mapper for Windows and Android, and Smart CV on Google Play. Practical apps by Murtessa Afework — Dremu's App.";

export function absoluteUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized === "/" ? "/" : normalized}`;
}
