import type { ReactNode } from "react";
import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { btnPrimary, btnSecondary } from "@/components/ui/forms";

/** The page title: Archivo, a little wide (the `font-display` utility), one colour. One per page. */
export const PAGE_TITLE = "font-display text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-slate-900";

/** A list of rows in one bordered surface, hairlines between. Put `RowLink`s (or any `li`) inside a `ul` or `ol` with this. */
export const LIST = "divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white";

/**
 * The title block every signed-in page opens with: the title, one plain line, and the page's action on the right.
 * `icon` is accepted and not drawn: a coloured tile beside every title was decoration.
 */
export function PageHead({ title, children, aside }: { icon?: IconName; title: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className={PAGE_TITLE}>{title}</h1>
        {children && <p className="mt-1.5 max-w-[72ch] text-[14px] leading-[1.55] text-slate-600" style={{ textWrap: "pretty" }}>{children}</p>}
      </div>
      {aside && <div className="shrink-0 max-sm:w-full max-sm:[&>*]:w-full">{aside}</div>}
    </header>
  );
}

/** A section's heading row: the title and, on the right, a link or a count. Sections are set apart by space, not boxes. */
export function SectionHead({ id, title, children }: { id?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 id={id} className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>
      {children && <div className="text-[13px] text-slate-600">{children}</div>}
    </div>
  );
}

const STATUS = {
  mute: ["bg-slate-400", "text-slate-600"],
  steel: ["bg-sky-600", "text-sky-800"],
  green: ["bg-emerald-500", "text-emerald-800"],
  amber: ["bg-amber-500", "text-amber-800"],
  rose: ["bg-rose-500", "text-rose-700"],
} as const;

/** A state in words with its dot: mute not started, steel in progress, green passed, amber not passed. Never a pill. */
export function Status({ tone, children, className = "" }: { tone: keyof typeof STATUS; children: ReactNode; className?: string }) {
  const [dot, text] = STATUS[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium tabular-nums ${text} ${className}`}>
      <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

/** A load that failed with nothing to show. Says what happened and offers the one next move. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-rose-200 bg-white p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
      <div role="alert" className="border-l-2 border-rose-500 pl-3.5">
        <p className="text-[14px] font-semibold text-slate-900">This page did not load.</p>
        <p className="mt-0.5 max-w-[64ch] text-[13px] leading-[1.55] text-slate-600">{message} Your work is safe on the server.</p>
      </div>
      <button type="button" onClick={onRetry} className={`${btnSecondary} mt-4 shrink-0 max-sm:w-full sm:mt-0`}>Try again</button>
    </div>
  );
}

/**
 * Nothing here yet: the shape of what will be here (three empty rows), what fills it, and the one move that does.
 * `quiet` draws the action as a secondary button, for a page that already has its primary. `icon` is accepted and not drawn.
 */
export function EmptyState({ title, children, href = "/app/desk", cta = "Open the Working Desk", quiet = false }: { icon?: IconName; title: string; children?: ReactNode; href?: string; cta?: string; quiet?: boolean }) {
  return (
    <div data-block className="flex flex-col gap-x-7 gap-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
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
        <p className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{title}</p>
        {children && <p className="mt-1 max-w-[60ch] text-[13px] leading-[1.55] text-slate-600">{children}</p>}
        <Link href={href} className={`${quiet ? btnSecondary : btnPrimary} mt-4 max-sm:w-full`}>{cta}</Link>
      </div>
    </div>
  );
}

/**
 * A row that opens something: an id in mono, a title, one line under it, its state on the right. The whole row is
 * the link. Hover tints the ground and brings in the chevron (`row-link` in globals.css); on touch the chevron is always there.
 */
export function RowLink({ href, code, title, sub, meta, children }: { href: string; code?: string; title: ReactNode; sub?: ReactNode; /** A third line: chips or a small meter that describe the thing. */ meta?: ReactNode; children?: ReactNode }) {
  return (
    <li>
      <Link href={href} data-block className="row-link focus-ring flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 no-underline focus-visible:outline-offset-[-2px]">
        {code && <span className="w-11 shrink-0 rounded-md border border-slate-200 bg-slate-50 py-0.5 text-center font-mono text-[12px] font-medium text-slate-700">{code}</span>}
        <span className="min-w-0 flex-1 basis-56">
          <span className="row-title block [overflow-wrap:anywhere] sm:truncate text-[14px] font-medium text-slate-900 transition-colors duration-150">{title}</span>
          {sub && <span className="block truncate text-[13px] text-slate-600">{sub}</span>}
          {meta && <span className="mt-1.5 block">{meta}</span>}
        </span>
        {children && <span className={code ? "max-sm:pl-[60px]" : ""}>{children}</span>}
        <Icon name="chevronRight" size={16} className="row-go shrink-0 text-slate-400 max-sm:ml-auto" />
      </Link>
    </li>
  );
}

/** One figure with its label: the number in mono, large only where the number is the point. `of` is the total it is out of. */
export function Stat({ label, value, of, big = false }: { label: ReactNode; value: ReactNode; of?: ReactNode; big?: boolean }) {
  return (
    <div>
      <p className="flex items-baseline gap-2">
        <span className={`font-mono font-semibold leading-none tabular-nums text-slate-900 ${big ? "text-[44px] tracking-[-0.04em]" : "text-[22px] tracking-[-0.03em]"}`}>{value}</span>
        {of !== undefined && <span className={`font-mono tabular-nums text-slate-500 ${big ? "text-[15px]" : "text-[13px]"}`}>/ {of}</span>}
      </p>
      <p className="mt-1.5 text-[13px] text-slate-600">{label}</p>
    </div>
  );
}

/**
 * Marks output the platform worked out. Dotted violet outline, transparent fill, no band, no signature and no
 * timestamp: a signed human decision looks different on purpose (GRC FORM_LANGUAGE.md). SOC has no human decisions.
 */
export function MachineTag({ children = "Worked out by the platform · checked against the answer key" }: { children?: ReactNode }) {
  return <span className="inline-flex items-center rounded-md border border-dashed border-violet-300 px-2 py-0.5 text-[12px] text-violet-700">{children}</span>;
}

export { CountUp } from "./count-up";

/** How a reading page opens: a title and one line. `eyebrow` is accepted and not drawn (no label above a heading). */
export function Hero({ title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <header className="border-b border-slate-200 pb-6">
      <h1 className={PAGE_TITLE}>{title}</h1>
      {children && <p className="mt-1.5 max-w-[72ch] text-[15px] leading-[1.7] text-slate-600" style={{ textWrap: "pretty" }}>{children}</p>}
    </header>
  );
}
