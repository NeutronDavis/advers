import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/portal", "/booster", "/api", "/accept-invite", "/legal/accept"],
    },
    sitemap: "https://advers.com.ng/sitemap.xml",
  };
}
