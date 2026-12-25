export const CONSENT_KEY = "dremu-cookie-consent-v1";

export type CookieConsent = "accepted" | "rejected";

export function readCookieConsent(): CookieConsent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (raw === "accepted" || raw === "rejected") return raw;
  } catch {
    /* private mode */
  }
  return null;
}

export function writeCookieConsent(value: CookieConsent): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("dremu-consent"));
}

export function adsAllowed(): boolean {
  return readCookieConsent() === "accepted";
}
