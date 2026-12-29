import type { MetadataRoute } from "next";
import { sections } from "./catalog";
import { currentCatalog } from "../lib/public";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = await currentCatalog();
  const now = new Date();
  return [
    { url: "https://itsmebrainstorm.com", lastModified: now, changeFrequency: "weekly", priority: 1 },
    ...sections.map((section) => ({ url: `https://itsmebrainstorm.com/${section.toLowerCase()}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...catalog.releases.map((release) => ({ url: `https://itsmebrainstorm.com/music/${release.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.8 })),
  ];
}
