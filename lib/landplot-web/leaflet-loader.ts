/** Shared Leaflet import so home/report maps don't each pay a cold start. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let leafletPromise: Promise<any> | null = null;

export function loadLeaflet() {
  if (!leafletPromise) {
    leafletPromise = import("leaflet").then((m) => m.default ?? m);
  }
  return leafletPromise;
}

/** Kick off the import early (call from app mount). */
export function preloadLeaflet() {
  void loadLeaflet();
}
