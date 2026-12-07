import type { MetadataRoute } from "next";
import { languages } from "../lib/config";
import { href } from "../lib/web";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.APP_URL;
  if (
    process.env.APP_MODE !== "live" ||
    process.env.ALLOW_INDEXING !== "1" ||
    !base
  )
    return [];
  return [
    "/",
    "/trips",
    "/passenger",
    "/parcel",
    "/calculator",
    "/contacts",
    "/privacy",
  ].flatMap((path) =>
    languages.map((lang) => ({ url: new URL(href(path, lang), base).href })),
  );
}
