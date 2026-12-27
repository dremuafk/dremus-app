/**
 * Monetag (PropellerAds publisher brand).
 *
 * Monetag does NOT sell classic IAB boxes (728×90 / 300×250 / 160×600).
 * Their formats are: Multitag, OnClick/Popunder, Push, In-Page Push,
 * Vignette Banner, SmartLink.
 *
 * We only support Vignette (overlay with a Close button) — never popunder/push.
 * Paste the numeric zone id from Monetag → Zones → Get tag.
 *
 * Official tag is inserted near the end of the page. The mapper requests
 * the vignette on export / save-file / report PDF so the visit impression
 * is still available at that moment.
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

/**
 * Optional Monetag display zone for mapper rails / banners.
 * Monetag has no 160×600 / 728×90 / 300×250 boxes. Vignette and In-Page Push
 * cannot fill a side rail, so rails only request Monetag when a display zone
 * is configured.
 */
export const MONETAG_DISPLAY_ZONE =
  process.env.NEXT_PUBLIC_MONETAG_DISPLAY_ZONE?.trim() || "";

export const MONETAG_DISPLAY_SRC =
  process.env.NEXT_PUBLIC_MONETAG_DISPLAY_SRC?.trim() || "";

export function hasMonetagDisplay(): boolean {
  return /^\d{4,}$/.test(MONETAG_DISPLAY_ZONE) && MONETAG_DISPLAY_SRC.length > 8;
}

const MONETAG_ATTR = "data-lp-monetag";

/** Load Monetag Vignette. Pass reload to insert the tag again if it is already on the page. */
export function loadMonetagVignette(opts?: { reload?: boolean }): void {
  if (typeof document === "undefined") return;
  if (!hasMonetagVignette()) return;
  const existing = document.querySelector(`script[${MONETAG_ATTR}]`);
  if (existing && !opts?.reload) return;
  document
    .querySelectorAll(`script[${MONETAG_ATTR}]`)
    .forEach((node) => node.remove());
  const script = document.createElement("script");
  // Official Monetag snippet uses the bare vignette URL and data-zone.
  script.src = MONETAG_SCRIPT_SRC;
  script.async = true;
  script.setAttribute("data-zone", MONETAG_VIGNETTE_ZONE);
  script.setAttribute(MONETAG_ATTR, "1");
  script.dataset.zone = MONETAG_VIGNETTE_ZONE;
  script.dataset.lpMonetag = "1";
  (document.body || document.documentElement).appendChild(script);
}
