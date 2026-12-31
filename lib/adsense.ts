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
 * Keep display units off until AdSense marks the site Ready.
 * The site-wide adsbygoogle.js tag and publisher meta stay in the HTML so
 * Google can verify ownership and review the pages.
 */
export const ADSENSE_ENABLED = false;

/**
 * Sample / test creatives (no real AdSense fill).
 * Default: live AdSense. Set NEXT_PUBLIC_ADSENSE_SAMPLE=1 only for local layout tests.
 */
const sampleEnv = process.env.NEXT_PUBLIC_ADSENSE_SAMPLE?.trim();
export const ADSENSE_SAMPLE = sampleEnv === "1";
