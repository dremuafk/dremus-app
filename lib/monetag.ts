/**
 * Monetag (PropellerAds publisher brand).
 *
 * Monetag does NOT sell classic IAB boxes (728×90 / 300×250 / 160×600).
 * Their formats are: Multitag, OnClick/Popunder, Push, In-Page Push,
 * Vignette Banner, SmartLink.
 *
 * We only support Vignette (overlay with a Close button) — never popunder/push.
 * Paste the numeric zone id from Monetag → Zones → Get tag.
 */

export const MONETAG_VIGNETTE_ZONE =
  process.env.NEXT_PUBLIC_MONETAG_VIGNETTE_ZONE?.trim() || "12421698";

/** Script host from Monetag’s Get tag snippet (domains rotate). */
export const MONETAG_SCRIPT_SRC =
  process.env.NEXT_PUBLIC_MONETAG_SCRIPT_SRC?.trim() ||
  "https://n6wxm.com/vignette.min.js";

export function hasMonetagVignette(): boolean {
  return /^\d{4,}$/.test(MONETAG_VIGNETTE_ZONE);
}
