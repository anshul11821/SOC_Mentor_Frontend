import Link from "next/link";
import { display } from "@/components/landing/display-font";
import { HeroCard, HeroField } from "@/components/landing/hero-card";
import landing from "@/components/landing/landing.module.css";
import { Logo } from "@/components/ui/primitives";
import { CookieNotice } from "@/components/cookie-notice";
import { LEGAL_LINKS } from "@/lib/legal";

// Inputs here are 16px (iOS zooms the page on anything smaller) and 44px high on a phone, whatever the shared form
// controls say elsewhere: set once on the frame so every auth screen gets it.
const CONTROLS =
  "[&_input:not([type=checkbox])]:!text-[16px] [&_select]:!text-[16px] max-sm:[&_input:not([type=checkbox])]:!h-11 max-sm:[&_select]:!h-11 max-sm:[&_button[type=submit]]:!h-11";

/** The frame around sign-in and sign-up: the form on a white card on the tinted page ground, the public wordmark (it
 *  links to the landing page) above it and the legal links below. On a wide screen the one dark object sits beside
 *  it: the landing page's open alert in depth (components/landing/hero-card.tsx, reused whole), on the app's
 *  deep-cobalt stage, not the landing's near-black. The landing files are not edited: its colours are re-pointed
 *  here (the `--ld-*` variables, the console's ground and rules), and the WebGL field is laid on with `screen`
 *  blending, so its dark cards take the stage's colour and only their light parts show. The field loads only on a
 *  desktop with a pointer and motion allowed; a phone gets no panel and no canvas. */
const STAGE_VARS = { "--ld-bg": "var(--stage)", "--ld-console": "#19264f", "--ld-hair": "var(--stage-hair)", "--ld-muted": "var(--stage-muted)", "--ld-text": "var(--stage-text)" } as React.CSSProperties;
const CONSOLE_ON_STAGE = "[&_figure]:!border-[var(--stage-edge)] [&_figure]:!bg-[var(--stage-raise)] [&_figure]:!text-[var(--stage-text)] [&_figure]:!shadow-[0_32px_60px_-30px_rgba(8,14,40,0.65)] [&_figure_*]:!border-[var(--stage-hair)] [&_dt]:!text-[var(--stage-muted)] [&_figcaption]:!text-[var(--stage-muted)]";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`app-frame ${display.variable} grid min-h-screen bg-[var(--sheet)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] ${CONTROLS}`}>
      <div className="flex min-w-0 flex-col">
        <CookieNotice inline />
        <header className="flex h-16 shrink-0 items-center px-5 sm:px-8">
          <Logo large />
        </header>
        <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center px-4 py-6 sm:px-0 lg:py-10">
          <div className="rounded-xl border border-[var(--frame-hair)] bg-white px-5 py-7 shadow-[0_24px_48px_-32px_rgba(20,31,66,0.35)] sm:px-8 sm:py-9">{children}</div>
        </main>
        <footer className="px-5 py-5 sm:px-8">
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-slate-600">
            {LEGAL_LINKS.map(([l, h]) => (
              <Link key={h} href={h} className="focus-ring rounded-md py-2 no-underline hover:text-slate-900">{l}</Link>
            ))}
          </nav>
        </footer>
      </div>
      <aside aria-label="A task step from the programme" style={STAGE_VARS} className={`${landing.root} stage hidden lg:block`}>
        <div className="stage sticky top-0 h-screen overflow-hidden">
          <div aria-hidden className="absolute inset-0 opacity-70 mix-blend-screen"><HeroField /></div>
          <div className="relative flex h-full flex-col justify-center px-10 xl:px-16">
            <div className={`w-full max-w-[520px] ${CONSOLE_ON_STAGE}`}>
              <p className="font-display mb-9 max-w-[18ch] text-[34px] font-semibold leading-[1.08] tracking-[-0.025em] text-white" style={{ textWrap: "balance" }}>
                A data-loss alert on a backup server at 03:41. Is it real?
              </p>
              <HeroCard />
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
