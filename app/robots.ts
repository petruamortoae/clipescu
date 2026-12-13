import type { MetadataRoute } from "next";
import { siteUrl } from "./site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    // Private areas, API routes and one-time join links stay out of search results.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/panou", "/recompense", "/companie", "/grup", "/join/", "/juriu"] },
    sitemap: siteUrl + "/sitemap.xml",
    host: siteUrl,
  };
}
