import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return process.env.APP_MODE === "live" && process.env.ALLOW_INDEXING === "1"
    ? {
        rules: {
          userAgent: "*",
          allow: "/",
          disallow: ["/api/", "/driver", "/demo", "/bot", "/miniapp", "/track"],
        },
        sitemap: process.env.APP_URL
          ? new URL("/sitemap.xml", process.env.APP_URL).href
          : undefined,
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
