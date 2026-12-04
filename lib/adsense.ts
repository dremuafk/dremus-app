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
 * Sample / test creatives (no real AdSense fill).
 * Flip to false (or set NEXT_PUBLIC_ADSENSE_SAMPLE=0) when ready for live ads.
 * NEXT_PUBLIC_ADSENSE_SAMPLE=1 forces sample; =0 forces real slots.
 */
const sampleEnv = process.env.NEXT_PUBLIC_ADSENSE_SAMPLE?.trim();
export const ADSENSE_SAMPLE =
  sampleEnv === "0" ? false : sampleEnv === "1" ? true : true;
