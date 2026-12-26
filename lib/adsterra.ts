/**
 * Adsterra display banners plus the Social Bar unit.
 * Social Bar rotates In-Page Push, Interstitial, icons, and widgets.
 * Keys come from Adsterra → Websites → Get code.
 */

export type AdsterraSlotKind = "banner" | "rectangle" | "vertical";

/**
 * Script URL pattern from Adsterra Get code, e.g.
 * https://bauval.org/22/{key}
 * Override with NEXT_PUBLIC_ADSTERRA_SCRIPT_PATTERN if their CDN changes.
 */
export const ADSTERRA_SCRIPT_PATTERN =
  process.env.NEXT_PUBLIC_ADSTERRA_SCRIPT_PATTERN?.trim() ||
  "https://bauval.org/22/{key}";

export const ADSTERRA_KEY_BANNER =
  process.env.NEXT_PUBLIC_ADSTERRA_KEY_BANNER?.trim() ||
  "73a988e2091d10a21fbbb1ef294f1b4e";

export const ADSTERRA_KEY_RECTANGLE =
  process.env.NEXT_PUBLIC_ADSTERRA_KEY_RECTANGLE?.trim() ||
  "58a90fecac55e18ad347a55888799243";

export const ADSTERRA_KEY_VERTICAL =
  process.env.NEXT_PUBLIC_ADSTERRA_KEY_VERTICAL?.trim() ||
  "76c18c69d1c44f04aa99f450ce9356d5";

/** Social Bar / Interstitial unit created for dremuafk.github.io (ID 33111878). */
export const ADSTERRA_SOCIAL_BAR_KEY =
  process.env.NEXT_PUBLIC_ADSTERRA_KEY_SOCIAL_BAR?.trim() ||
  "e0ccfeea0a2df67eda6ffcb08e091057";

export const ADSTERRA_SOCIAL_BAR_SRC =
  process.env.NEXT_PUBLIC_ADSTERRA_SOCIAL_BAR_SRC?.trim() ||
  `https://bauval.org/14/${ADSTERRA_SOCIAL_BAR_KEY}`;

const SOCIAL_BAR_ATTR = "data-lp-adsterra-social";

/** Load the Social Bar script once, on the mapper export interstitial. */
export function loadAdsterraSocialBar(): void {
  if (typeof document === "undefined") return;
  if (!ADSTERRA_SOCIAL_BAR_KEY) return;
  if (document.querySelector(`script[${SOCIAL_BAR_ATTR}="1"]`)) return;
  const script = document.createElement("script");
  script.setAttribute(SOCIAL_BAR_ATTR, "1");
  script.setAttribute("data-cfasync", "false");
  script.src = ADSTERRA_SOCIAL_BAR_SRC;
  document.body.appendChild(script);
}

export function adsterraKeyFor(kind: AdsterraSlotKind): string {
  if (kind === "rectangle") return ADSTERRA_KEY_RECTANGLE;
  if (kind === "vertical") return ADSTERRA_KEY_VERTICAL;
  return ADSTERRA_KEY_BANNER;
}

export function adsterraScriptUrl(key: string): string {
  return ADSTERRA_SCRIPT_PATTERN.replace("{key}", key);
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
