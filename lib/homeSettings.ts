import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import {
  clampHeroExtras,
  clampHeroSeconds,
  clampHomeLimit,
  mapHomeSettings,
  type HomeSettings,
} from "./homeSettings-core";

export type {
  HeroSlide,
  HomeAppLike,
  HomeSettings,
} from "./homeSettings-core";
export {
  MIN_HERO_SLIDES,
  applyHomeAppsLimit,
  buildHeroSlides,
  clampHeroExtras,
  clampHeroSeconds,
  clampHomeLimit,
  defaultHomeSettings,
  mapHomeSettings,
} from "./homeSettings-core";

let homeSettingsInflight: Promise<HomeSettings> | null = null;
let homeSettingsCache: HomeSettings | null = null;

export async function loadHomeSettings(): Promise<HomeSettings> {
  if (homeSettingsCache) return homeSettingsCache;
  if (homeSettingsInflight) return homeSettingsInflight;

  homeSettingsInflight = (async () => {
    try {
      const snap = await getDoc(doc(db, "site_content", "home"));
      if (!snap.exists()) {
        const { defaultHomeSettings } = await import("./homeSettings-core");
        return { ...defaultHomeSettings };
      }
      return mapHomeSettings(snap.data() as Record<string, unknown>);
    } catch {
      const { defaultHomeSettings } = await import("./homeSettings-core");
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
      heroExtraScreenshotsPerApp: clampHeroExtras(
        settings.heroExtraScreenshotsPerApp,
      ),
      updatedAt: Timestamp.now(),
    },
    { merge: true },
  );
}
