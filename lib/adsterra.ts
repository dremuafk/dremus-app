/**
 * Adsterra display banners (safe formats only — no popunder / social bar).
 * Paste each unit’s `key` from Adsterra → Websites → Get code.
 *
 * Create these sizes in Adsterra:
 * - Banner: 728×90 (desktop) — also works for our mobile banner slot
 * - Rectangle: 300×250
 * - Vertical: 160×600
 */

export type AdsterraSlotKind = "banner" | "rectangle" | "vertical";

/** CDN host used in Adsterra invoke.js (from their Get code snippet). */
export const ADSTERRA_INVOKE_HOST =
  process.env.NEXT_PUBLIC_ADSTERRA_INVOKE_HOST?.trim() ||
  "www.highperformanceformats.com";

export const ADSTERRA_KEY_BANNER =
  process.env.NEXT_PUBLIC_ADSTERRA_KEY_BANNER?.trim() || "";

export const ADSTERRA_KEY_RECTANGLE =
  process.env.NEXT_PUBLIC_ADSTERRA_KEY_RECTANGLE?.trim() || "";

export const ADSTERRA_KEY_VERTICAL =
  process.env.NEXT_PUBLIC_ADSTERRA_KEY_VERTICAL?.trim() || "";

export function adsterraKeyFor(kind: AdsterraSlotKind): string {
  if (kind === "rectangle") return ADSTERRA_KEY_RECTANGLE;
  if (kind === "vertical") return ADSTERRA_KEY_VERTICAL;
  return ADSTERRA_KEY_BANNER;
}

export function adsterraSizeFor(kind: AdsterraSlotKind): {
  width: number;
  height: number;
} {
  if (kind === "rectangle") return { width: 300, height: 250 };
  if (kind === "vertical") return { width: 160, height: 600 };
  return { width: 728, height: 90 };
}

export function hasAdsterra(kind: AdsterraSlotKind): boolean {
  return adsterraKeyFor(kind).length > 8;
}
