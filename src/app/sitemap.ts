import type { MetadataRoute } from "next";
import { LEGAL_LINKS, SITE_URL } from "@/lib/legal";
import { TRACKS } from "@/lib/tracks";

/** The public pages. Sign-in, the app, certificate links and shared CVs are left out (see robots.ts). */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", ...TRACKS.map((t) => `/tracks/${t.slug}`), "/signup", ...LEGAL_LINKS.map(([, href]) => href)].map((path) => ({
    url: `${SITE_URL}${path}`,
    priority: path === "" ? 1 : 0.5,
  }));
}
