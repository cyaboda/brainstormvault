import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/asterone", "/asterone/"] }], sitemap: "https://itsmebrainstorm.com/sitemap.xml", host: "https://itsmebrainstorm.com" };
}
