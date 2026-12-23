import type { Metadata } from "next";
import { Hanken_Grotesk, JetBrains_Mono, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import { CookieNotice } from "@/components/cookie-notice";
import { VisitCount } from "@/components/visit-count";
import { SITE_URL } from "@/lib/legal";

const plexSans = Hanken_Grotesk({ variable: "--font-plex-sans", subsets: ["latin"] }); // variable names kept: globals.css and the certificate read them
const plexMono = JetBrains_Mono({ variable: "--font-plex-mono", subsets: ["latin"] });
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
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable} ${cormorant.variable} h-full`}>
      <body className="min-h-full">
        {children}
        <CookieNotice />
        <VisitCount />
      </body>
    </html>
  );
}
