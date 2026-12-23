import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/legal";

/** Production lets search engines read the public pages and keeps them out of the signed-in ones. Every other
 *  deployment (a testing site, a local run) asks not to be indexed at all, so it never competes with the real site. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.NEXT_PUBLIC_APP_ENV !== "production") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app/", "/verify/", "/cv/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
