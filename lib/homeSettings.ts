import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import type { SiteApp } from "./catalog";

export type HomeSettings = {
  /** How many visible apps to feature on the home page (0 = all). */
  homeAppsLimit: number;
  /** Build the top hero from every visible catalog app. */
  heroIncludeAllApps: boolean;
  /** Cap hero slides (0 = no cap). Used when heroIncludeAllApps is true. */
  heroMaxSlides: number;
  /** Seconds each hero slide stays on screen. */
  heroSecondsPerSlide: number;
  /**
   * Extra screenshot slides per app after the primary cover/icon slide.
   * 0 = one slide per app only.
   */
  heroExtraScreenshotsPerApp: number;
};

export const defaultHomeSettings: HomeSettings = {
  homeAppsLimit: 5,
  heroIncludeAllApps: true,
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

export async function loadHomeSettings(): Promise<HomeSettings> {
  try {
    const snap = await getDoc(doc(db, "site_content", "home"));
    if (!snap.exists()) return { ...defaultHomeSettings };
    return mapHomeSettings(snap.data() as Record<string, unknown>);
  } catch {
    return { ...defaultHomeSettings };
  }
}

export async function saveHomeSettings(settings: HomeSettings): Promise<void> {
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

/** Build hero slides from the visible catalog (order = sortOrder). */
export function buildHeroSlides(apps: SiteApp[], settings: HomeSettings): HeroSlide[] {
  const visible = apps.filter((app) => app.visible !== false);
  if (!visible.length) return [];

  const slides: HeroSlide[] = [];
  for (let i = 0; i < visible.length; i++) {
    const app = visible[i];
    const icon = app.icon || app.cover || app.screenshots?.[0] || "";
    const primary =
      app.cover || app.screenshots?.[0] || app.gallery?.[0] || app.icon || "";
    if (!primary && !icon) continue;

    slides.push({
      id: `${app.id}-main`,
      image: primary || icon,
      icon: icon || primary,
      gradient: accentGradient(app.accent, i),
      position: i % 2 === 0 ? "center" : "top",
      appName: app.name,
    });

    const extras = settings.heroExtraScreenshotsPerApp;
    if (extras > 0) {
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

  if (!settings.heroIncludeAllApps && slides.length) {
    return slides.slice(0, Math.max(1, settings.homeAppsLimit || slides.length));
  }

  if (settings.heroMaxSlides > 0) {
    return slides.slice(0, settings.heroMaxSlides);
  }

  return slides;
}

export function applyHomeAppsLimit(apps: SiteApp[], limit: number): SiteApp[] {
  const visible = apps.filter((app) => app.visible !== false);
  if (!limit || limit <= 0) return visible;
  return visible.slice(0, limit);
}
