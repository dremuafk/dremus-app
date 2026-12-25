import type { MetadataRoute } from "next";
import { apps, appDetailPath } from "@/lib/apps";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

const PAGE_DATES: Record<string, string> = {
  "/": "2026-12-25",
  "/apps/": "2026-12-25",
  "/about/": "2026-12-08",
  "/contact/": "2026-12-08",
  "/privacy/": "2026-12-25",
  "/terms/": "2026-12-25",
  "/apps/landplot-mapper/web/": "2026-12-25",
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

  return [...pages, ...appPages];
}
