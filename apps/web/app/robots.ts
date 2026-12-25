import type { MetadataRoute } from "next";
import { siteUrl } from "@gdg/core/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/app", "/dashboard", "/continue", "/api/", "/login", "/design"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
