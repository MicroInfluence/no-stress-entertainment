import type { MetadataRoute } from "next";
import { getDb, toPlainArray } from "@/lib/db";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${siteUrl}/discover`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.95,
    },
    {
      url: `${siteUrl}/about`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/legal`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  let eventRoutes: MetadataRoute.Sitemap = [];
  try {
    const db = getDb();
    const events = toPlainArray<{ slug: string; created_at?: string; event_date?: string }>(
      db
        .prepare("SELECT slug, created_at, event_date FROM events WHERE status = 'published' ORDER BY featured DESC, event_date ASC")
        .all()
    );

    eventRoutes = events.map((ev) => ({
      url: `${siteUrl}/events/${ev.slug}`,
      lastModified: ev.created_at ? new Date(ev.created_at) : now,
      changeFrequency: "daily",
      priority: 0.9,
    }));
  } catch (error) {
    console.error("Sitemap event query error:", error);
  }

  return [...staticRoutes, ...eventRoutes];
}
