import type { MetadataRoute } from "next";
import { apps, appDetailPath } from "@/lib/apps";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const pages: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/apps/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/about/`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/contact/`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/apps/landplot-mapper/web/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  const appPages: MetadataRoute.Sitemap = apps.map((app) => ({
    url: `${SITE_URL}${appDetailPath(app.id)}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  return [...pages, ...appPages];
}
