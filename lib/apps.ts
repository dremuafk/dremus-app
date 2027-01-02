import { mapperOnlineHref } from "./mapper-online";
import { asset, basePath } from "./paths";

export type AppPlatform = "windows" | "android" | "web";

export type AppPromoVideo = {
  title: string;
  url: string;
};

export type AppExtraLink = {
  label: string;
  url: string;
};

export interface AppItem {
  id: string;
  name: string;
  tagline: string;
  description: string;
  version: string;
  category: string;
  platforms: AppPlatform[];
  windowsDownloadUrl?: string;
  playStoreUrl?: string;
  /** In-browser / online tool path or absolute URL (e.g. LandPlot web). */
  webAppUrl?: string;
  accent: string;
  icon?: string;
  cover?: string;
  screenshots?: string[];
  gallery?: string[];
  features?: string[];
  /** Extra detail-page notes shown under the description. */
  notes?: string[];
  /** YouTube / Vimeo / direct MP4 promotional videos. */
  promoVideos?: AppPromoVideo[];
  /** Extra buttons / resource links on the detail page. */
  extraLinks?: AppExtraLink[];
  /** Bump when static story copy should override older Firestore drafts. */
  storyRevision?: number;
}

/** Public detail URL for an app. Built-in apps keep a static page; later admin apps use the view route. */
export function appDetailPath(id: string): string {
  const encoded = encodeURIComponent(id);
  if (apps.some((app) => app.id === id)) {
    return `/apps/${encoded}/`;
  }
  return `/apps/view/?id=${encoded}`;
}

export const CONTACT_EMAIL = "murtessaafework@gmail.com";
export const SUPPORT_EMAIL = "smartcvsolution@gmail.com";
export const CONTACT_PHONE = "+251 92 033 0498";
export const CONTACT_TELEGRAM = "@dremu";
export const CONTACT_TELEGRAM_URL = "https://t.me/dremu";

export const siteBasePath = basePath;

export const apps: AppItem[] = [
  {
    id: "landplot-mapper",
    name: "LandPlot Mapper",
    tagline: "Save land plots, measure area, and share a map report.",
    description:
      "Record a land plot on your phone or PC. Enter coordinates, draw on the map, or import Excel, CSV, KML, or KMZ. Save notes and pictures, measure area and perimeter, and export a shareable map report. Includes Ethiopia coordinate systems used in the field. This is a field notebook for plots — not a survey-grade instrument.",
    version: "1.0.10",
    category: "Maps & Navigation",
    platforms: ["windows", "android", "web"],
    /** Private installer — Cloud Function issues a short-lived download URL. */
    windowsDownloadUrl: "private",
    playStoreUrl:
      "https://play.google.com/store/apps/details?id=com.landplotmapper.landplot_mapper",
    webAppUrl: mapperOnlineHref(),
    accent: "#3d7ea6",
    icon: asset("/apps/landplot-mapper/icon-transparent.webp"),
    cover: asset("/apps/landplot-mapper/promo-landscape.webp"),
    screenshots: [
      asset("/apps/landplot-mapper/screenshot-home.webp"),
      asset("/apps/landplot-mapper/screenshot-draw.webp"),
      asset("/apps/landplot-mapper/screenshot-coordinates.webp"),
      asset("/apps/landplot-mapper/screenshot-import.webp"),
      asset("/apps/landplot-mapper/screenshot-report.webp"),
      asset("/apps/landplot-mapper/screenshot-saved.webp"),
    ],
    features: [
      "Enter coordinates or draw plots on the map",
      "Import Excel, CSV, KML, or KMZ files",
      "Area and perimeter calculations",
      "Notes, pictures, and PDF map reports",
      "Windows desktop, Android, and use online in the browser",
      "iPhone: open the web app in Safari and Add to Home Screen",
    ],
  },
  {
    id: "smart-cv",
    name: "Smart CV",
    tagline: "Create professional resumes & CVs offline. Pro templates & instant PDF export.",
    description:
      "A professional resume builder designed to help you land your dream job. Build, edit, and export a polished PDF resume directly on your phone in minutes. Works 100% offline — your data stays on your device. Choose modern templates, fill guided sections, manage multiple profiles, and write cover letters.",
    version: "Play Store",
    category: "Productivity",
    platforms: ["android"],
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.smartcv.resumeapp",
    accent: "#4a90c8",
    icon: asset("/apps/smart-cv/icon-transparent.webp"),
    screenshots: [
      asset("/apps/smart-cv/screenshot-2.webp"),
      asset("/apps/smart-cv/screenshot-3.webp"),
      asset("/apps/smart-cv/screenshot-4.webp"),
      asset("/apps/smart-cv/screenshot-5.webp"),
      asset("/apps/smart-cv/screenshot-6.webp"),
    ],
    features: [
      "Modern resume templates with live preview",
      "Guided sections for experience, education, skills",
      "Multiple resume profiles for different jobs",
      "Instant PDF export — works offline",
      "Cover letters tied to your profile",
    ],
  },
  {
    id: "building-boq",
    name: "Building & BOQ",
    tagline:
      "A plugin for ETABS, Revit, and more — quantities from the model you already use.",
    description:
      "Building & BOQ is not a standalone app. It is a plugin that plugs into the tools you already work in — starting with ETABS and Revit, with more hosts planned — so estimators and site teams can pull materials and generate a Bill of Quantities without redrawing the building elsewhere. Still in progress; we will open access when the first host plugins are ready.",
    version: "In progress",
    category: "Construction & Estimating",
    platforms: ["windows"],
    accent: "#C56A2D",
    storyRevision: 2,
    icon: asset("/apps/building-boq/icon.webp"),
    cover: asset("/apps/building-boq/cover.webp"),
    screenshots: [
      asset("/apps/building-boq/screenshot-plan.webp"),
      asset("/apps/building-boq/screenshot-3d.webp"),
      asset("/apps/building-boq/screenshot-boq.webp"),
      asset("/apps/building-boq/screenshot-materials.webp"),
    ],
    features: [
      "Plugin for ETABS (not a separate standalone suite)",
      "Plugin for Autodesk Revit",
      "More host apps planned after the first releases",
      "Materials and component mapping from your model",
      "Auto-generated Bill of Quantities (BOQ)",
      "Built for estimators and site teams who stay in their host software",
    ],
    notes: [
      "This is a host plugin (ETABS, Revit, and more) — not a standalone Windows installer.",
      "Listed early so you can preview the direction. Tell us if you are waiting for it; counts stay private to our team.",
    ],
  },
];
