import { asset, basePath } from "./paths";

export type AppPlatform = "windows" | "android";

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
}

/** Public detail URL for an app (works with static GitHub Pages export). */
export function appDetailPath(id: string): string {
  return `/apps/view/?id=${encodeURIComponent(id)}`;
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
    version: "1.0.0",
    category: "Maps & Navigation",
    platforms: ["windows", "android"],
    windowsDownloadUrl: asset("/downloads/LandPlotMapper-Setup-1.0.0.exe"),
    playStoreUrl:
      "https://play.google.com/store/apps/details?id=com.landplotmapper.landplot_mapper",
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
      "Windows desktop + Android",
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
    tagline: "Draw the structure, set materials, and generate a bill of quantities.",
    description:
      "A Windows desktop studio for building projects: set up grids and levels, draw plan components (walls, beams, columns, slabs), assign materials, inspect a 3D view, and generate a Bill of Quantities from the model. Built for estimators and site teams who need a clear path from drawing to quantities. This listing is in progress — download opens when the first release is ready.",
    version: "In progress",
    category: "Construction & Estimating",
    platforms: ["windows"],
    accent: "#C56A2D",
    icon: asset("/apps/building-boq/icon.webp"),
    cover: asset("/apps/building-boq/cover.webp"),
    screenshots: [
      asset("/apps/building-boq/screenshot-plan.webp"),
      asset("/apps/building-boq/screenshot-3d.webp"),
      asset("/apps/building-boq/screenshot-boq.webp"),
      asset("/apps/building-boq/screenshot-materials.webp"),
    ],
    features: [
      "Grid and axis setup for building plans",
      "Draw walls, beams, columns, and slabs",
      "Materials and component libraries",
      "3D viewport of the structural model",
      "Auto-generated Bill of Quantities (BOQ)",
      "Save and reopen project files on Windows",
    ],
    notes: [
      "Currently listed as in progress so visitors can preview what is coming. Windows download will unlock when the installer is published.",
    ],
  },
];
