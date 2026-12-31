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

/** Keep house-ad taps on a new tab. Network ads keep their own clicks. */
export function installAdOpenPatch(): () => void {
  if (typeof window === "undefined") return () => undefined;
  if (document.documentElement.getAttribute(PATCH_FLAG) === "1") {
    return () => undefined;
  }
  document.documentElement.setAttribute(PATCH_FLAG, "1");

  const onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a");
    if (!anchor || anchor.getAttribute("data-lp-ad-open-helper") === "1") return;
    const href = anchor.getAttribute("href") || "";
    if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;
    // Network ads must keep their own click. Intercepting those taps stops
    // the network from counting the click, so the visit never earns.
    const fromHouse = Boolean(anchor.closest("[data-lp-ad-house]"));
    if (!fromHouse) return;
    event.preventDefault();
    event.stopPropagation();
    openAdInNewTab(anchor.href);
  };
  document.addEventListener("click", onClick, true);

  return () => {
    document.removeEventListener("click", onClick, true);
    document.documentElement.removeAttribute(PATCH_FLAG);
  };
}

export const HOUSE_AD_TAB = AD_TAB_NAME;
