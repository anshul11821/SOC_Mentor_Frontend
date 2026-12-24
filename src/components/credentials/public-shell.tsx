import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/primitives";
import { display } from "@/components/landing/display-font";
import { LEGAL_LINKS } from "@/lib/legal";

/** The signed-out frame for /verify and /cv: the stage-coloured brand bar, a light sheet, and the legal links. */
export function PublicShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={`${display.variable} flex min-h-dvh flex-col bg-[var(--sheet)]`}>
      <header className="stage cert-noprint border-b border-[var(--stage-hair)] px-4 py-3 sm:px-6"><div className={`mx-auto ${wide ? "max-w-[860px]" : "max-w-2xl"}`}><Logo light /></div></header>
      <main className={`mx-auto w-full flex-1 px-4 py-8 sm:px-6 sm:py-12 ${wide ? "max-w-[calc(860px+3rem)]" : "max-w-[calc(42rem+3rem)]"}`}>{children}</main>
      <footer className="cert-noprint border-t border-slate-200 bg-white px-4 py-4 sm:px-6">
        <nav aria-label="Legal" className={`mx-auto flex flex-wrap items-center gap-x-5 text-[12px] text-slate-500 ${wide ? "max-w-[860px]" : "max-w-2xl"}`}>
          <span className="font-semibold text-slate-900">socmentor</span>
          {LEGAL_LINKS.map(([l, h]) => <Link key={h} href={h} className="focus-ring inline-flex min-h-11 items-center rounded-sm text-slate-600 hover:text-slate-900 sm:min-h-8">{l}</Link>)}
        </nav>
      </footer>
    </div>
  );
}

/** A public page that has nothing to show (not found, failed): the shape of the page, a title, a line and, if any, the one move. */
export function PublicPanel({ title, children, action, alert = false }: { title: string; children?: ReactNode; action?: ReactNode; alert?: boolean }) {
  return (
    <div data-block role={alert ? "alert" : undefined} className="flex flex-col gap-x-7 gap-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:p-8">
      <div aria-hidden className="w-full shrink-0 divide-y divide-slate-100 rounded-lg border border-dashed border-slate-300 sm:w-[200px]">
        {[0.9, 0.6, 0.35].map((o, i) => (
          <div key={o} className="flex items-center gap-3 px-3 py-2.5" style={{ opacity: o }}>
            <span className="h-2 w-6 rounded-[2px] bg-slate-300" />
            <span className="h-2 rounded-[2px] bg-slate-200" style={{ width: `${46 - i * 9}%` }} />
            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-slate-300" />
          </div>
        ))}
      </div>
      <div className="min-w-0">
        <h1 className="font-display text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-slate-900">{title}</h1>
        {children && <p className="mt-2 max-w-[60ch] text-[14px] leading-[1.55] text-slate-600">{children}</p>}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}

/** Printing shows only what sits inside .print-area, so the app shell and public chrome never reach the paper. */
export const PRINT_CSS = (page: string) => `
@media print {
  @page { ${page} }
  body * { visibility: hidden !important; }
  .print-area, .print-area * { visibility: visible !important; }
  .print-area { position: absolute !important; left: 0; top: 0; width: 100% !important; transform: none !important; box-shadow: none !important; border: 0 !important; }
  .cert-stage { height: auto !important; overflow: visible !important; }
  .cert-sheet { transform: none !important; }
}`;
