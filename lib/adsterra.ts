import { asset } from "@/lib/paths";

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

export function hasAdsterraSocialBar(): boolean {
  return ADSTERRA_SOCIAL_BAR_KEY.length > 8;
}

/** Load the Social Bar / interstitial script. Pass reload to request it again on export. */
export function loadAdsterraSocialBar(opts?: { reload?: boolean }): void {
  if (typeof document === "undefined") return;
  if (!hasAdsterraSocialBar()) return;
  const existing = document.querySelector(`script[${SOCIAL_BAR_ATTR}="1"]`);
  if (existing && !opts?.reload) return;
  document
    .querySelectorAll(`script[${SOCIAL_BAR_ATTR}="1"]`)
    .forEach((node) => node.remove());
  const script = document.createElement("script");
  script.setAttribute(SOCIAL_BAR_ATTR, "1");
  script.setAttribute("data-cfasync", "false");
  script.src = ADSTERRA_SOCIAL_BAR_SRC;
  document.body.appendChild(script);
}

function visibleBox(el: Element): DOMRect | null {
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return null;
  if (Number.parseFloat(style.opacity || "1") < 0.05) return null;
  const box = el.getBoundingClientRect();
  if (box.width < 8 || box.height < 8) return null;
  return box;
}

/** Highest overlay stacking among an element and its ancestors. */
function overlayStack(el: Element): { layered: boolean; z: number } {
  let node: Element | null = el;
  let layered = false;
  let maxZ = 0;
  while (node && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") {
      return { layered: false, z: 0 };
    }
    if (style.position === "fixed" || style.position === "sticky") {
      layered = true;
    }
    const z = Number.parseInt(style.zIndex, 10);
    if (Number.isFinite(z) && z > maxZ) maxZ = z;
    node = node.parentElement;
  }
  return { layered, z: maxZ };
}

const EXPORT_SUPPRESSED_ATTR = "data-lp-export-suppressed";

function isNetworkOverlayFrame(el: HTMLIFrameElement): boolean {
  if (el.closest("[data-lp-interstitial]")) return false;
  if (el.closest("#adsjumbo-interstitial")) return false;
  if (
    el.closest(
      "[data-lp-ad-slot], [data-lp-ad-adsterra], [data-lp-ad-adsjumbo], .adsjumbo-ad",
    )
  ) {
    return false;
  }
  if (el.getAttribute(EXPORT_SUPPRESSED_ATTR) === "1") return false;
  const box = visibleBox(el);
  if (!box) return false;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // Monetag vignette uses a full-page iframe. Adsterra Social Bar also
  // injects a full-page iframe, even when the visible creative is a card.
  const coversPage = box.width >= vw * 0.7 && box.height >= vh * 0.55;
  if (!coversPage) return false;
  const stack = overlayStack(el);
  if (!stack.layered && stack.z < 10000) return false;
  return true;
}

/** Full-page network iframes currently covering the mapper. */
export function fullscreenNetworkFrames(): HTMLIFrameElement[] {
  if (typeof document === "undefined") return [];
  return [...document.querySelectorAll("iframe")].filter(isNetworkOverlayFrame);
}

/** True when a network interstitial / vignette is covering the page. */
export function networkInterstitialVisible(): boolean {
  if (typeof document === "undefined") return false;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw < 8 || vh < 8) return false;
  const jumbo = document.getElementById("adsjumbo-interstitial");
  if (
    jumbo?.getAttribute("data-lp-adsjumbo-filled") === "1" &&
    jumbo.querySelector("iframe")
  ) {
    return true;
  }
  return fullscreenNetworkFrames().length > 0;
}

/**
 * Social Bar uses a max z-index full-page iframe. Hide those leftovers
 * during export so the loading screen and house ad can sit on top.
 */
export function suppressFullscreenNetworkFrames(
  frames: Iterable<HTMLIFrameElement> = fullscreenNetworkFrames(),
): void {
  for (const frame of frames) {
    frame.setAttribute(EXPORT_SUPPRESSED_ATTR, "1");
    frame.style.setProperty("visibility", "hidden", "important");
    frame.style.setProperty("pointer-events", "none", "important");
  }
}

/**
 * Drop leftover full-page network iframes so a later vignette cannot reuse a
 * hidden frame and sit on top of the house fallback after the user closes it.
 */
export function dismissFullscreenNetworkFrames(
  frames: Iterable<HTMLIFrameElement> = fullscreenNetworkFrames(),
): void {
  for (const frame of frames) {
    frame.remove();
  }
}

const EXPORT_LOWERED_ATTR = "data-lp-export-lowered";

/** Keep the export close button above a max z-index vignette iframe. */
export function lowerFullscreenNetworkFrames(
  frames: Iterable<HTMLIFrameElement> = fullscreenNetworkFrames(),
): void {
  for (const frame of frames) {
    if (frame.getAttribute(EXPORT_LOWERED_ATTR) === "1") continue;
    frame.setAttribute(EXPORT_LOWERED_ATTR, "1");
    frame.style.setProperty("z-index", "2147483645", "important");
  }
}

export function restoreFullscreenNetworkFrames(): void {
  if (typeof document === "undefined") return;
  document
    .querySelectorAll(`iframe[${EXPORT_SUPPRESSED_ATTR}="1"]`)
    .forEach((node) => {
      const frame = node as HTMLIFrameElement;
      frame.removeAttribute(EXPORT_SUPPRESSED_ATTR);
      frame.style.removeProperty("visibility");
      frame.style.removeProperty("pointer-events");
    });
  document
    .querySelectorAll(`iframe[${EXPORT_LOWERED_ATTR}="1"]`)
    .forEach((node) => {
      const frame = node as HTMLIFrameElement;
      frame.removeAttribute(EXPORT_LOWERED_ATTR);
      frame.style.removeProperty("z-index");
    });
}

/** @deprecated Use networkInterstitialVisible. */
export function adsterraFullscreenVisible(): boolean {
  return networkInterstitialVisible();
}

export function adsterraKeyFor(kind: AdsterraSlotKind): string {
  if (kind === "rectangle") return ADSTERRA_KEY_RECTANGLE;
  if (kind === "vertical") return ADSTERRA_KEY_VERTICAL;
  return ADSTERRA_KEY_BANNER;
}

export function adsterraScriptUrl(key: string): string {
  return ADSTERRA_SCRIPT_PATTERN.replace("{key}", key);
}

/**
 * Same-origin page that runs the Adsterra banner tag.
 * A blank iframe has no site URL, so Adsterra can show nothing or pay nothing.
 */
export function adsterraBannerPageUrl(kind: AdsterraSlotKind): string {
  const key = adsterraKeyFor(kind);
  const { width, height } = adsterraSizeFor(kind);
  const params = new URLSearchParams({
    key,
    w: String(width),
    h: String(height),
    src: adsterraScriptUrl(key),
  });
  return `${asset("/ads/adsterra-banner.html")}?${params.toString()}`;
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
