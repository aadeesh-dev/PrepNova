import type { MetadataRoute } from "next";
import { APP_URL } from "@/lib/site-config";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = APP_URL.replace(/\/+$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard/", "/api/", "/_next/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
