import Link from "next/link";
import { WRAP } from "@/components/landing/styles";
import type { LegalSection } from "@/components/landing/legal-page";
import { PublicFrame } from "@/components/public/public-frame";
import { LAST_UPDATED, LEGAL_LINKS } from "@/lib/legal";

// The layout for /privacy, /terms and /cookies (the text of each is in its own page file and is not touched here): a
// dark band under the landing bar with the title and the three documents as tabs, then a contents rail and the reading
// column. The body markup is the old LegalPage's, class for class.

const FULL: Record<string, string> = { Privacy: "Privacy Policy", Terms: "Terms of Service", Cookies: "Cookie Policy" };

function Toc({ sections }: { sections: LegalSection[] }) {
  return (
    <ol className="space-y-1">
      {sections.map((s, i) => (
        <li key={s.id}>
          <a href={`#${s.id}`} className="focus-ring block rounded-md px-3 py-2 text-[13px] leading-snug text-slate-600 no-underline hover:text-slate-900 md:py-1">
            <span className="mr-1.5 font-mono text-slate-500">{i + 1}.</span>{s.title}
          </a>
        </li>
      ))}
    </ol>
  );
}

export function LegalShell({ path, title, intro, sections }: { path: string; title: string; intro: React.ReactNode; sections: LegalSection[] }) {
  return (
    <PublicFrame>
      <main>
        <section className="bg-[#070c18]">
          <div className={`${WRAP} pb-8 pt-10 md:pb-10 md:pt-14`}>
            <h1 className="font-display text-[clamp(34px,5vw,48px)] font-semibold leading-[1.05] tracking-[-0.025em] text-white">{title}</h1>
            <p className="mt-3 font-mono text-[13px] text-[#a9b4c8]">Last updated {LAST_UPDATED}</p>
            <div className="mt-4 max-w-[72ch] text-[16px] leading-[1.65] text-[#a9b4c8] [&_a]:text-sky-300 [&_a]:underline">{intro}</div>
            <nav aria-label="Legal pages" className="-ml-3 mt-6 flex flex-wrap gap-1 md:mt-8">
              {LEGAL_LINKS.map(([l, h]) => (
                <Link
                  key={h}
                  href={h}
                  aria-current={h === path ? "page" : undefined}
                  className={`focus-ring-stage inline-flex h-11 items-center rounded-md px-3 text-[14px] font-medium no-underline transition-colors duration-150 md:h-9 ${h === path ? "bg-[#16213b] text-white" : "text-[#a9b4c8] hover:text-white"}`}
                >
                  {FULL[l] ?? l}
                </Link>
              ))}
            </nav>
          </div>
        </section>

        <div className={`${WRAP} pb-20 pt-8 md:grid md:grid-cols-[220px_minmax(0,78ch)] md:gap-14 md:pt-10`}>
          <aside>
            <nav aria-label="On this page" className="md:sticky md:top-24">
              {/* Wide: the list on the page. Phones: the same list folded, so the page does not open on 14 links. */}
              <details className="rounded-xl border border-slate-200 bg-white md:hidden">
                <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-[14px] font-medium text-slate-900 [&::-webkit-details-marker]:hidden">
                  On this page
                  <span aria-hidden className="font-mono text-[12px] text-slate-500">{sections.length}</span>
                </summary>
                <div className="px-1 pb-2"><Toc sections={sections} /></div>
              </details>
              <div className="max-md:hidden">
                <div className="px-3 text-[12px] text-slate-500">On this page</div>
                <div className="mt-2"><Toc sections={sections} /></div>
              </div>
            </nav>
          </aside>

          <article className="min-w-0 max-md:mt-2">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 border-t border-slate-200 pb-2 pt-8 first:border-t-0 first:pt-0 max-md:first:pt-6">
                <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-slate-900">
                  <span className="mr-2.5 font-mono text-[14px] font-medium text-slate-500">{i + 1}</span>
                  {s.title}
                </h2>
                <div className="mt-3 space-y-3 text-[15px] leading-[1.7] text-slate-700 [&_a]:font-medium [&_a]:text-sky-700 [&_a]:underline [&_a]:underline-offset-2 [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-slate-900 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                  {s.body}
                </div>
              </section>
            ))}
          </article>
        </div>
      </main>
    </PublicFrame>
  );
}
