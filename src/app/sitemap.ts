import type { MetadataRoute } from "next";

const SITE_URL = "https://advers.com.ng";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: Array<[string, number]> = [
    ["", 1],
    ["/visibility-journey", 0.9],
    ["/about", 0.7],
    ["/contact", 0.7],
    ["/signup", 0.6],
    ["/legal", 0.3],
    ["/legal/terms", 0.3],
    ["/legal/privacy", 0.3],
  ];
  return pages.map(([path, priority]) => ({
    url: `${SITE_URL}${path}`,
    lastModified: new Date(),
    priority,
  }));
}
