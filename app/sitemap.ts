import type { MetadataRoute } from "next";
import { apps, appDetailPath } from "@/lib/apps";
import { guides } from "@/lib/guides";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

const PAGE_DATES: Record<string, string> = {
  "/": "2026-12-25",
  "/apps/": "2026-12-25",
  "/about/": "2026-12-08",
  "/contact/": "2026-12-08",
  "/privacy/": "2026-12-31",
  "/terms/": "2026-12-31",
  "/guides/": "2026-12-31",
  "/apps/landplot-mapper/web/": "2026-12-31",
};

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = Object.entries(PAGE_DATES).map(([path, date]) => ({
    url: `${SITE_URL}${path === "/" ? "/" : path}`,
    lastModified: new Date(date),
    changeFrequency: path === "/" || path.startsWith("/apps") ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/apps/" ? 0.9 : 0.7,
  }));

  const appPages: MetadataRoute.Sitemap = apps.map((app) => ({
    url: `${SITE_URL}${appDetailPath(app.id)}`,
    lastModified: new Date("2026-12-25"),
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const guidePages: MetadataRoute.Sitemap = guides.map((guide) => ({
    url: `${SITE_URL}/guides/${guide.slug}/`,
    lastModified: new Date("2026-12-31"),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  return [...pages, ...appPages, ...guidePages];
}
