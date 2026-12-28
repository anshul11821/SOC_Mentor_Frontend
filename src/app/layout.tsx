import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import { CookieNotice } from "@/components/cookie-notice";
import { VisitCount } from "@/components/visit-count";
import { ThemeSync } from "@/components/app/theme";
import { THEME_SCRIPT } from "@/lib/theme";
import { SITE_URL } from "@/lib/legal";

// The same faces as GRC Mentor (owner, 28 Dec 2026): Plex Sans to read, Plex Mono for evidence, ids and figures.
const plexSans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500", "600"] });
// Display serif for the certificate.
const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  // Where the link-preview image (opengraph-image.tsx beside this file) is addressed from. Set for production only,
  // from NEXT_PUBLIC_SITE_URL; elsewhere Next works out the address itself.
  metadataBase: process.env.NEXT_PUBLIC_APP_ENV === "production" && process.env.NEXT_PUBLIC_SITE_URL ? new URL(SITE_URL) : undefined,
  title: "SOC Mentor: learn alert triage by doing it",
  description: "Read a chapter, then work its task: alerts, logs and tickets from a simulated security operations centre, checked the moment you answer.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable} ${cormorant.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* Dark theme before the first paint, on /app only (lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {children}
        <ThemeSync />
        <CookieNotice />
        <VisitCount />
      </body>
    </html>
  );
}
