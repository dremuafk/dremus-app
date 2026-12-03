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

/** Set NEXT_PUBLIC_ADSENSE_SAMPLE=1 to force dashed preview creatives. */
export const ADSENSE_SAMPLE =
  process.env.NEXT_PUBLIC_ADSENSE_SAMPLE?.trim() === "1";
