/**
 * Client mediation for LandPlot Mapper web ads.
 *
 * These networks do not expose a live bid price to the page, so each spot
 * runs a fill auction: networks take turns, a filled network keeps the spot,
 * and a miss passes it to the next network. Recent fills raise a network's
 * chance to get the first look. Vertical side rails try AdSense and Adsterra
 * before AdsJumbo.
 */

export type BannerNetwork = "adsense" | "adsterra" | "adsjumbo";
export type FullscreenNetwork = "monetag" | "adsjumbo" | "adsterra";

type Stats = { fills: number; misses: number };

const BANNER_WEIGHT: Record<BannerNetwork, number> = {
  adsense: 1.2,
  adsterra: 1,
  adsjumbo: 1.05,
};

const FULLSCREEN_WEIGHT: Record<FullscreenNetwork, number> = {
  monetag: 1.1,
  adsjumbo: 1.05,
  adsterra: 1,
};

const STORE_KEY = "lp-ad-mediation-v1";

function readStats(): Record<string, Stats> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Stats>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStats(stats: Record<string, Stats>): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORE_KEY, JSON.stringify(stats));
  } catch {
    /* private mode */
  }
}

function score(weight: number, stats: Stats | undefined): number {
  const fills = stats?.fills ?? 0;
  const misses = stats?.misses ?? 0;
  const fillRate = (fills + 1) / (fills + misses + 2);
  return weight * (0.55 + fillRate) * (0.88 + Math.random() * 0.24);
}

function orderByScore<T extends string>(
  available: T[],
  weight: Record<T, number>,
  prefix: string,
): T[] {
  const stats = readStats();
  return [...available].sort(
    (a, b) =>
      score(weight[b], stats[`${prefix}:${b}`]) -
      score(weight[a], stats[`${prefix}:${a}`]),
  );
}

export function bannerMediationOrder(
  slot: string,
  available: BannerNetwork[],
): BannerNetwork[] {
  // Home, new plot, and saved side rails: other networks fill first.
  // AdsJumbo only takes the rail after those networks miss.
  if (slot === "vertical") {
    const preferred = available.filter((network) => network !== "adsjumbo");
    const ordered: BannerNetwork[] = orderByScore(
      preferred,
      BANNER_WEIGHT,
      `banner:${slot}`,
    );
    if (available.includes("adsjumbo")) ordered.push("adsjumbo");
    return ordered;
  }
  return orderByScore(available, BANNER_WEIGHT, `banner:${slot}`);
}

export function fullscreenMediationOrder(
  available: FullscreenNetwork[],
): FullscreenNetwork[] {
  return orderByScore(available, FULLSCREEN_WEIGHT, "fullscreen");
}

export function recordMediationResult(
  kind: "banner" | "fullscreen",
  network: string,
  filled: boolean,
  slot = "",
): void {
  const stats = readStats();
  const key =
    kind === "banner" ? `banner:${slot}:${network}` : `fullscreen:${network}`;
  const current = stats[key] ?? { fills: 0, misses: 0 };
  stats[key] = filled
    ? { fills: current.fills + 1, misses: current.misses }
    : { fills: current.fills, misses: current.misses + 1 };
  writeStats(stats);
}
