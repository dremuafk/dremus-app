import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import type { SiteApp } from "./catalog";

export type HomeSettings = {
  /** How many visible apps to feature on the home page (0 = all). */
  homeAppsLimit: number;
  /**
   * @deprecated Hero always follows the home featured apps list.
   * Kept for older Firestore docs.
   */
  heroIncludeAllApps: boolean;
  /** Cap hero slides after building (0 = no cap). */
  heroMaxSlides: number;
  /** Seconds each hero slide stays on screen. */
  heroSecondsPerSlide: number;
  /**
   * Extra screenshot slides per app after the primary cover/icon slide.
   * 0 = one slide per app only.
   */
  heroExtraScreenshotsPerApp: number;
};

/** Top hero always shows at least this many slides (apps rotate to fill). */
export const MIN_HERO_SLIDES = 5;

export const defaultHomeSettings: HomeSettings = {
  homeAppsLimit: 5,
  heroIncludeAllApps: false,
  heroMaxSlides: 0,
  heroSecondsPerSlide: 5,
  heroExtraScreenshotsPerApp: 0,
};

export function clampHomeLimit(value: unknown, fallback = 5): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(50, Math.round(n)));
}

export function clampHeroSeconds(value: unknown, fallback = 5): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(2, Math.min(30, Math.round(n)));
}

export function clampHeroExtras(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(6, Math.round(n)));
}

function mapHomeSettings(data: Record<string, unknown> | undefined): HomeSettings {
  if (!data) return { ...defaultHomeSettings };
  return {
    homeAppsLimit: clampHomeLimit(data.homeAppsLimit, defaultHomeSettings.homeAppsLimit),
    heroIncludeAllApps: data.heroIncludeAllApps !== false,
    heroMaxSlides: clampHomeLimit(data.heroMaxSlides, defaultHomeSettings.heroMaxSlides),
    heroSecondsPerSlide: clampHeroSeconds(
      data.heroSecondsPerSlide,
      defaultHomeSettings.heroSecondsPerSlide,
    ),
    heroExtraScreenshotsPerApp: clampHeroExtras(
      data.heroExtraScreenshotsPerApp,
      defaultHomeSettings.heroExtraScreenshotsPerApp,
    ),
  };
}

let homeSettingsInflight: Promise<HomeSettings> | null = null;
let homeSettingsCache: HomeSettings | null = null;

export async function loadHomeSettings(): Promise<HomeSettings> {
  if (homeSettingsCache) return homeSettingsCache;
  if (homeSettingsInflight) return homeSettingsInflight;

  homeSettingsInflight = (async () => {
    try {
      const snap = await getDoc(doc(db, "site_content", "home"));
      if (!snap.exists()) return { ...defaultHomeSettings };
      return mapHomeSettings(snap.data() as Record<string, unknown>);
    } catch {
      return { ...defaultHomeSettings };
    }
  })()
    .then((settings) => {
      homeSettingsCache = settings;
      return settings;
    })
    .finally(() => {
      homeSettingsInflight = null;
    });

  return homeSettingsInflight;
}

export async function saveHomeSettings(settings: HomeSettings): Promise<void> {
  homeSettingsCache = null;
  await setDoc(
    doc(db, "site_content", "home"),
    {
      homeAppsLimit: clampHomeLimit(settings.homeAppsLimit),
      heroIncludeAllApps: settings.heroIncludeAllApps !== false,
      heroMaxSlides: clampHomeLimit(settings.heroMaxSlides, 0),
      heroSecondsPerSlide: clampHeroSeconds(settings.heroSecondsPerSlide),
      heroExtraScreenshotsPerApp: clampHeroExtras(settings.heroExtraScreenshotsPerApp),
      updatedAt: Timestamp.now(),
    },
    { merge: true },
  );
}

export type HeroSlide = {
  id: string;
  image: string;
  icon: string;
  gradient: string;
  position: string;
  appName: string;
};

function accentGradient(accent: string, index: number): string {
  const angles = [145, 160, 135, 150, 155, 140];
  const angle = angles[index % angles.length];
  const base = accent || "#3d7ea6";
  return `linear-gradient(${angle}deg, #0b1220 0%, #0f1a2a 38%, #1a2d45 68%, ${base} 120%)`;
}

function slideFromApp(app: SiteApp, index: number, suffix = "main"): HeroSlide | null {
  const icon = app.icon || app.cover || app.screenshots?.[0] || "";
  const primary =
    app.cover || app.screenshots?.[0] || app.gallery?.[0] || app.icon || "";
  if (!primary && !icon) return null;
  return {
    id: `${app.id}-${suffix}`,
    image: primary || icon,
    icon: icon || primary,
    gradient: accentGradient(app.accent, index),
    position: index % 2 === 0 ? "center" : "top",
    appName: app.name,
  };
}

/**
 * Hero slides follow the same apps shown on the home featured list.
 * If that set is smaller than MIN_HERO_SLIDES, apps rotate/repeat to fill 5 slots.
 */
export function buildHeroSlides(apps: SiteApp[], settings: HomeSettings): HeroSlide[] {
  const featured = applyHomeAppsLimit(apps, settings.homeAppsLimit);
  if (!featured.length) return [];

  const slides: HeroSlide[] = [];
  for (let i = 0; i < featured.length; i++) {
    const main = slideFromApp(featured[i], i, "main");
    if (main) slides.push(main);

    const extras = settings.heroExtraScreenshotsPerApp;
    if (extras > 0) {
      const app = featured[i];
      const primary =
        app.cover || app.screenshots?.[0] || app.gallery?.[0] || app.icon || "";
      const icon = app.icon || primary;
      const shots = [...(app.screenshots || []), ...(app.gallery || [])].filter(
        (url) => url && url !== primary,
      );
      for (let s = 0; s < Math.min(extras, shots.length); s++) {
        slides.push({
          id: `${app.id}-shot-${s}`,
          image: shots[s],
          icon: icon || shots[s],
          gradient: accentGradient(app.accent, i + s + 1),
          position: "center",
          appName: app.name,
        });
      }
    }
  }

  if (!slides.length) return [];

  // Fewer than 5 home apps → rotate those slides until there are 5.
  if (slides.length < MIN_HERO_SLIDES) {
    const padded: HeroSlide[] = [];
    for (let i = 0; i < MIN_HERO_SLIDES; i++) {
      const source = slides[i % slides.length];
      padded.push({
        ...source,
        id: `${source.id}-rot-${i}`,
      });
    }
    return padded;
  }

  if (settings.heroMaxSlides > 0) {
    return slides.slice(0, Math.max(MIN_HERO_SLIDES, settings.heroMaxSlides));
  }

  return slides;
}

export function applyHomeAppsLimit(apps: SiteApp[], limit: number): SiteApp[] {
  const visible = apps.filter((app) => app.visible !== false);
  if (!limit || limit <= 0) return visible;
  return visible.slice(0, limit);
}
