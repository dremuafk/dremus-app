/** Full-screen ad before a file export or report PDF, matching the phone interstitial. */

const GAP_MS = 2 * 60 * 1000;

type Host = (done: () => void) => void;

let host: Host | null = null;
let lastShown = 0;
let open = false;

export function bindWebInterstitial(next: Host | null) {
  host = next;
}

export function showWebInterstitial(opts?: {
  /** Export and report-file taps show the ad even inside the usual gap. */
  force?: boolean;
}): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (open) return Promise.resolve();
  if (!opts?.force && Date.now() - lastShown < GAP_MS) return Promise.resolve();
  if (!host) return Promise.resolve();
  open = true;
  lastShown = Date.now();
  return new Promise((resolve) => {
    host?.(() => {
      open = false;
      resolve();
    });
  });
}
