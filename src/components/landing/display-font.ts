import { Saira } from "next/font/google";

// The display face, for headings only: Saira, as GRC Mentor (owner, 28 Dec 2026). Loaded here and put on a root (the
// landing page, the app shell), so the body font in app/layout.tsx is untouched.
export const display = Saira({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-display", display: "swap" });
