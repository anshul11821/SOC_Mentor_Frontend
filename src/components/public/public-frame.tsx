import { SiteFooter } from "@/components/landing/chrome";
import { display } from "@/components/landing/display-font";
import { LandingNav } from "@/components/landing/landing-nav";
import css from "@/components/landing/landing.module.css";
import { WRAP } from "@/components/landing/styles";

/**
 * The frame the track pages and the legal pages share: the landing page's dark bar, its display face (the
 * `font-display` utility needs the variable on the root) and its footer. Everything it imports is read-only.
 */
export function PublicFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} ${css.root} min-h-screen bg-[#f5f6f9]`}>
      <LandingNav wrap={WRAP} />
      {children}
      <SiteFooter />
      {/* Clears the cookie notice (fixed, bottom left) so the footer line is readable at the end of the scroll. */}
      <div aria-hidden className="h-24" />
    </div>
  );
}
