/** Shared Leaflet import so home/report maps don't each pay a cold start. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let leafletPromise: Promise<any> | null = null;
let preconnectDone = false;

/** DNS + TLS handshake for Google raster tiles before the map mounts. */
function ensureTilePreconnect() {
  if (typeof document === "undefined" || preconnectDone) return;
  preconnectDone = true;
  const hosts = [
    "https://mt0.google.com",
    "https://mt1.google.com",
    "https://mt2.google.com",
    "https://mt3.google.com",
  ];
  for (const href of hosts) {
    if (document.querySelector(`link[data-landplot-preconnect="${href}"]`)) {
      continue;
    }
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = href;
    link.crossOrigin = "";
    link.dataset.landplotPreconnect = href;
    document.head.appendChild(link);
  }
}

export function loadLeaflet() {
  ensureTilePreconnect();
  if (!leafletPromise) {
    leafletPromise = import("leaflet").then((m) => m.default ?? m);
  }
  return leafletPromise;
}

/** Kick off Leaflet JS + tile DNS early (call from route loader / app mount). */
export function preloadLeaflet() {
  ensureTilePreconnect();
  void loadLeaflet();
}
