/** Public AdSense publisher id (safe to ship in client JS). */
export const ADSENSE_CLIENT =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ||
  "ca-pub-5597661859568957";

export const ADSENSE_SLOT_BANNER =
  process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER?.trim() || "6173616860";

export const ADSENSE_SLOT_RECTANGLE =
  process.env.NEXT_PUBLIC_ADSENSE_SLOT_RECTANGLE?.trim() || "3379932563";

export const ADSENSE_SLOT_VERTICAL =
  process.env.NEXT_PUBLIC_ADSENSE_SLOT_VERTICAL?.trim() || "1093302692";

/**
 * AdSense said the site is not ready, so the mapper does not request Google ads.
 * The publisher meta tag stays so Google can keep reviewing the site.
 */
export const ADSENSE_ENABLED = false;

/**
 * Sample / test creatives (no real AdSense fill).
 * Default: live AdSense. Set NEXT_PUBLIC_ADSENSE_SAMPLE=1 only for local layout tests.
 */
const sampleEnv = process.env.NEXT_PUBLIC_ADSENSE_SAMPLE?.trim();
export const ADSENSE_SAMPLE = sampleEnv === "1";
