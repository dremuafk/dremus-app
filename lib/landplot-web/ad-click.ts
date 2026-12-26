/** Open an ad landing page in a new focused tab. Never replace the mapper tab. */

const PATCH_FLAG = "data-lp-ad-open-patched";
const AD_TAB_NAME = "lp-ad-landing";
const OPEN_DEBOUNCE_MS = 1200;

let lastHref = "";
let lastOpenedAt = 0;
let lastWindow: Window | null = null;

function focusWindow(win: Window | null): Window | null {
  if (!win) return null;
  try {
    win.opener = null;
  } catch {
    /* cross-origin */
  }
  try {
    win.focus();
  } catch {
    /* popup blockers / browser policy */
  }
  return win;
}

function recentWindow(href: string): Window | null {
  if (!lastWindow || lastWindow.closed) return null;
  if (href !== lastHref) return null;
  if (Date.now() - lastOpenedAt > OPEN_DEBOUNCE_MS) return null;
  return lastWindow;
}

/** Open href in a new tab and move focus there. Returns false only if blocked. */
export function openAdInNewTab(href: string): boolean {
  if (!href || typeof window === "undefined") return false;
  const existing = recentWindow(href);
  if (existing) {
    focusWindow(existing);
    return true;
  }
  const opened = focusWindow(window.open(href, AD_TAB_NAME));
  if (opened) {
    lastHref = href;
    lastOpenedAt = Date.now();
    lastWindow = opened;
    return true;
  }
  try {
    const link = document.createElement("a");
    link.href = href;
    link.target = AD_TAB_NAME;
    link.rel = "noreferrer";
    link.setAttribute("data-lp-ad-open-helper", "1");
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    lastHref = href;
    lastOpenedAt = Date.now();
    lastWindow = null;
    return true;
  } catch {
    return false;
  }
}

function looksLikeAdNavigation(url: string | URL | undefined): boolean {
  if (url == null || url === "" || url === "about:blank") return false;
  try {
    const next = new URL(String(url), window.location.href);
    if (next.protocol !== "http:" && next.protocol !== "https:") return false;
    if (next.origin === window.location.origin) {
      return !next.pathname.includes("/apps/landplot-mapper/web");
    }
    return true;
  } catch {
    return false;
  }
}

/** Network ads often inject a fixed overlay into the mapper page. */
function injectedAdAnchor(anchor: HTMLAnchorElement): boolean {
  if (!looksLikeAdNavigation(anchor.href)) return false;
  let node: Element | null = anchor;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    const z = Number.parseInt(style.zIndex, 10);
    if (
      (style.position === "fixed" || style.position === "sticky") &&
      Number.isFinite(z) &&
      z >= 1000
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/** Force network-ad window.open calls onto a new focused tab. */
export function installAdOpenPatch(): () => void {
  if (typeof window === "undefined") return () => undefined;
  if (document.documentElement.getAttribute(PATCH_FLAG) === "1") {
    return () => undefined;
  }
  document.documentElement.setAttribute(PATCH_FLAG, "1");
  const original = window.open.bind(window);
  window.open = ((url?: string | URL, target?: string, features?: string) => {
    if (looksLikeAdNavigation(url) && (!target || target === "_self" || target === "_top" || target === "_parent")) {
      return focusWindow(original(url as string, AD_TAB_NAME, features));
    }
    if (!target || target === "_blank") {
      return focusWindow(original(url as string, target || "_blank", features));
    }
    return original(url as string, target, features);
  }) as typeof window.open;

  const onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a");
    if (!anchor || anchor.getAttribute("data-lp-ad-open-helper") === "1") return;
    const href = anchor.getAttribute("href") || "";
    if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;
    const fromAd = Boolean(
      anchor.closest(
        "[data-lp-ad-house], [data-lp-ad-slot], [data-lp-ad-adsterra], [data-lp-interstitial], [data-lp-interstitial-fill], ins.adsbygoogle",
      ),
    );
    if (!fromAd && !injectedAdAnchor(anchor)) return;
    event.preventDefault();
    event.stopPropagation();
    openAdInNewTab(anchor.href);
  };
  document.addEventListener("click", onClick, true);

  return () => {
    document.removeEventListener("click", onClick, true);
    window.open = original;
    document.documentElement.removeAttribute(PATCH_FLAG);
  };
}

export const HOUSE_AD_TAB = AD_TAB_NAME;
