import Link from "next/link";
import { Logo } from "@/components/ui/primitives";
import { NavAccount } from "@/components/landing/account-cta";
import { WRAP } from "@/components/landing/styles";
import { CONTACT, LEGAL_LINKS, PRODUCT, companyLine } from "@/lib/legal";
import { TRACKS } from "@/lib/tracks";

// Shared public chrome: the sticky header and the site footer, used by the landing page, the track pages and the
// legal pages. Section links are absolute (/#tiers) so they work from any page.

export { WRAP };

const NAV_LINKS: [string, string][] = [
  ["/#lab-step", "A task step"],
  ["/#how", "How it works"],
  ["/#tiers", "Programme"],
  ["/#faq", "Questions"],
];

const QUIET = "focus-ring rounded-md py-1 text-slate-600 no-underline transition-colors duration-150 hover:text-slate-900";

export function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-[#f5f6f9]/90 backdrop-blur">
      <div className={`${WRAP} flex h-16 items-center justify-between gap-3`}>
        <Logo large />
        <nav aria-label="Sections" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map(([href, label]) => (
            <Link key={href} href={href} className={`${QUIET} text-[14px] font-medium`}>{label}</Link>
          ))}
        </nav>
        <NavAccount />
      </div>
    </header>
  );
}

export function SiteFooter({ wrap = WRAP }: { /** The landing page is a little wider than the other public pages. */ wrap?: string }) {
  const links: [string, string][] = [
    ...TRACKS.map((t) => [`${t.code} ${t.name}`, `/tracks/${t.slug}`] as [string, string]),
    ["Sign in", "/login"],
    ["Create an account", "/signup"],
    ...LEGAL_LINKS,
  ];
  return (
    <footer className="border-t border-slate-200">
      <div className={`${wrap} flex flex-wrap items-start justify-between gap-x-12 gap-y-6 py-10`}>
        <div>
          <Logo />
          <p className="mt-2 max-w-[38ch] text-[13px] leading-[1.55] text-slate-600">
            Alert triage practice on written alerts, logs and tickets, checked automatically.
          </p>
        </div>
        <nav aria-label="Site" className="flex flex-wrap gap-x-6 gap-y-1 text-[14px]">
          {links.map(([l, h]) => (
            <Link key={h} href={h} className={`${QUIET} max-sm:py-2.5`}>{l}</Link>
          ))}
          {CONTACT.support && <a href={`mailto:${CONTACT.support}`} className={`${QUIET} max-sm:py-2.5`}>Contact</a>}
        </nav>
      </div>
      <p className={`${wrap} pb-8 text-[12px] leading-[1.55] text-slate-500`}>© 2026 {PRODUCT}. {companyLine()}</p>
    </footer>
  );
}
