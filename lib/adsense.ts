/** Public AdSense publisher id (safe to ship in client JS). */
export const ADSENSE_CLIENT =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ||
  "ca-pub-5597661859568957";

export const ADSENSE_SLOT_BANNER =
  process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER?.trim() || "";

export const ADSENSE_SLOT_RECTANGLE =
  process.env.NEXT_PUBLIC_ADSENSE_SLOT_RECTANGLE?.trim() || "";
