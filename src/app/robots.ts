import type { MetadataRoute } from "next";

const siteUrl = "https://studytube-studytube.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard/",
        "/api/",
        "/watch/",
        "/playlist/",
        "/playlists/",
        "/focus/",
        "/reset-password/"
      ]
    },
    sitemap: siteUrl + "/sitemap.xml"
  };
}
