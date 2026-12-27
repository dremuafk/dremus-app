/**
 * AdsJumbo Web SDK for the online LandPlot Mapper.
 * Docs: https://github.com/AdsJumbo/AdsJumbo.com
 * App ID from AdsJumbo → My Apps.
 */

export const ADSJUMBO_APP_ID =
  process.env.NEXT_PUBLIC_ADSJUMBO_APP_ID?.trim() || "cfy70iby1o6k";

export const ADSJUMBO_SCRIPT_SRC =
  process.env.NEXT_PUBLIC_ADSJUMBO_SCRIPT_SRC?.trim() ||
  "https://adsjumbo.com/adsjumbo-ads.js";

const SCRIPT_ATTR = "data-lp-adsjumbo";
const INTERSTITIAL_ID = "adsjumbo-interstitial";

export type AdsJumboBannerSize =
  | "728x90"
  | "468x60"
  | "320x50"
  | "300x250"
  | "160x600";

type AdsJumboApi = {
  version?: string;
  refresh?: () => void;
  showInterstitial?: (opts: {
    app: string;
    closeAfter?: number;
    onClose?: () => void;
  }) => void;
};

declare global {
  interface Window {
    AdsJumbo?: AdsJumboApi;
  }
}

export function hasAdsJumbo(): boolean {
  return ADSJUMBO_APP_ID.length > 6;
}

export function adsJumboSizeFor(
  slot: "banner" | "rectangle" | "vertical",
  width = typeof window === "undefined" ? 728 : window.innerWidth,
): AdsJumboBannerSize {
  if (slot === "rectangle") return "300x250";
  if (slot === "vertical") return "160x600";
  if (width >= 728) return "728x90";
  if (width >= 468) return "468x60";
  return "320x50";
}

export function loadAdsJumbo(): Promise<void> {
  if (typeof document === "undefined" || !hasAdsJumbo()) {
    return Promise.resolve();
  }
  if (window.AdsJumbo?.showInterstitial) return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>(
    `script[${SCRIPT_ATTR}="1"]`,
  );
  if (existing) {
    return new Promise((resolve) => {
      if (window.AdsJumbo?.showInterstitial) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => resolve(), { once: true });
    });
  }
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = ADSJUMBO_SCRIPT_SRC;
    script.async = true;
    script.setAttribute(SCRIPT_ATTR, "1");
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => resolve(), { once: true });
    document.head.appendChild(script);
  });
}

export function adsJumboInterstitialVisible(): boolean {
  if (typeof document === "undefined") return false;
  const box = document.getElementById(INTERSTITIAL_ID);
  if (!box || box.getAttribute("data-lp-adsjumbo-filled") !== "1") return false;
  return Boolean(box.querySelector("iframe"));
}

export function dismissAdsJumboInterstitial(): void {
  if (typeof document === "undefined") return;
  document.getElementById(INTERSTITIAL_ID)?.remove();
}

/** Show a fullscreen AdsJumbo ad. Resolves true only after the creative loads. */
export function showAdsJumboInterstitial(opts?: {
  closeAfter?: number;
  timeoutMs?: number;
}): Promise<boolean> {
  if (typeof document === "undefined" || !hasAdsJumbo()) {
    return Promise.resolve(false);
  }
  return loadAdsJumbo().then(
    () =>
      new Promise((resolve) => {
        const api = window.AdsJumbo;
        if (!api?.showInterstitial) {
          resolve(false);
          return;
        }
        dismissAdsJumboInterstitial();
        let settled = false;
        const finish = (filled: boolean) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          window.removeEventListener("message", onMessage);
          if (!filled) dismissAdsJumboInterstitial();
          resolve(filled);
        };
        const onMessage = (event: MessageEvent) => {
          if (event.origin !== "https://adsjumbo.com") return;
          const data = event.data as { adsjumbo?: number; event?: string } | null;
          if (!data?.adsjumbo) return;
          if (data.event === "loaded") {
            document
              .getElementById(INTERSTITIAL_ID)
              ?.setAttribute("data-lp-adsjumbo-filled", "1");
            finish(true);
          }
          if (data.event === "noad") finish(false);
        };
        window.addEventListener("message", onMessage);
        const timer = window.setTimeout(() => finish(false), opts?.timeoutMs ?? 4500);
        try {
          api.showInterstitial({
            app: ADSJUMBO_APP_ID,
            closeAfter: opts?.closeAfter ?? 4,
          });
        } catch {
          finish(false);
        }
      }),
  );
}
