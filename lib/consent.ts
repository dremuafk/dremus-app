/** Remembers that the visitor closed the ads notice. Ads still load either way. */
export const NOTICE_KEY = "dremu-ads-notice-v2";

export function readAdsNoticeDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(NOTICE_KEY) === "seen";
  } catch {
    return false;
  }
}

export function dismissAdsNotice(): void {
  try {
    window.localStorage.setItem(NOTICE_KEY, "seen");
  } catch {
    /* private mode */
  }
}

/** Ads run for every visitor who stays on the site. */
export function adsAllowed(): boolean {
  return true;
}
