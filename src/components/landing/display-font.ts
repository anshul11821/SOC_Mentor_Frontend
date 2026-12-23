import { Archivo } from "next/font/google";

// The landing page's display face: Archivo with its width axis, set a little wide for headings. Loaded here and put
// on the landing page's own root, so the app's body font (app/layout.tsx) is untouched.
export const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-display", display: "swap" });
