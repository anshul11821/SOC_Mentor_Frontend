import Link from "next/link";
import { Nav, SiteFooter } from "@/components/landing/chrome";
import { WRAP } from "@/components/landing/styles";
import { LAST_UPDATED, LEGAL_LINKS, TBC } from "@/lib/legal";

// One shell for /privacy, /terms and /cookies: the public chrome, a narrow reading column, and a contents list built
// from the sections each page passes in.

export type LegalSection = { id: string; title: string; body: React.ReactNode };

const FULL: Record<string, string> = { Privacy: "Privacy Policy", Terms: "Terms of Service", Cookies: "Cookie Policy" };

export function LegalPage({ path, title, intro, sections }: { path: string; title: string; intro: React.ReactNode; sections: LegalSection[] }) {
  return (
    <div className="min-h-screen bg-[#f5f6f9]">
      <Nav />
      <main className={`${WRAP} pb-20 pt-10 md:grid md:grid-cols-[220px_minmax(0,1fr)] md:gap-16 md:pt-14`}>
        <aside className="hidden md:block">
          <div className="sticky top-24 space-y-8">
            <nav aria-label="Legal pages">
              <ul className="space-y-1">
                {LEGAL_LINKS.map(([l, h]) => (
                  <li key={h}>
                    <Link
                      href={h}
                      aria-current={h === path ? "page" : undefined}
                      className={`focus-ring block rounded-md border-l-2 px-3 py-1.5 text-[14px] no-underline ${h === path ? "border-sky-700 font-semibold text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}
                    >
                      {FULL[l] ?? l}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label="On this page">
              <div className="px-3 text-[12px] text-slate-500">On this page</div>
              <ol className="mt-2 space-y-1">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="focus-ring block rounded-md px-3 py-1 text-[13px] leading-snug text-slate-600 no-underline hover:text-slate-900">
                      {i + 1}. {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </aside>

        <article className="min-w-0 max-w-[72ch]">
          <header className="border-b border-slate-200 pb-6">
            <h1 className="text-[clamp(34px,5vw,48px)] font-bold leading-[1.05] tracking-[-0.03em] text-slate-900">{title}</h1>
            <p className="mt-3 text-[13px] text-slate-600">Last updated {LAST_UPDATED}</p>
            <div className="mt-4 text-[16px] leading-[1.65] text-slate-600">{intro}</div>
          </header>
          {/* Phones: the other legal pages as a row of chips, since the side rail is hidden. */}
          <nav aria-label="Other legal pages" className="md:hidden mt-4 flex flex-wrap gap-2">
            {LEGAL_LINKS.filter(([, h]) => h !== path).map(([l, h]) => (
              <Link key={h} href={h} className="focus-ring inline-flex h-11 items-center rounded-md border border-slate-300 bg-white px-3 text-[14px] font-medium text-slate-900 no-underline">
                {FULL[l] ?? l}
              </Link>
            ))}
          </nav>
          <div>
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 pt-10">
                <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-slate-900">
                  <span className="mr-2.5 font-mono text-[14px] font-medium text-slate-500">{i + 1}</span>
                  {s.title}
                </h2>
                <div className="mt-3 space-y-3 text-[15px] leading-[1.7] text-slate-700 [&_a]:font-medium [&_a]:text-sky-700 [&_a]:underline [&_a]:underline-offset-2 [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-slate-900 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                  {s.body}
                </div>
              </section>
            ))}
          </div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

/** A value from lib/legal.ts: shown as is, or highlighted when it is still the placeholder. */
export function Fill({ v }: { v: string | null }) {
  return v ? <>{v}</> : <mark className="rounded-sm bg-amber-100 px-1 text-amber-900">{TBC}</mark>;
}

/** An email address from lib/legal.ts as a mailto link, or the highlighted placeholder while it is not set. */
export function Mail({ to }: { to: string | null }) {
  return to ? <a href={`mailto:${to}`}>{to}</a> : <Fill v={null} />;
}

/** A small table. On a phone each row stacks into a block (first cell as its heading), so nothing scrolls sideways. */
export function LegalTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <table className="w-full border-collapse text-left text-[14px] leading-[1.5]">
        <thead className="max-sm:hidden">
          <tr className="border-b border-slate-200 text-[12px] text-slate-500">
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={`align-top max-sm:block max-sm:px-4 max-sm:py-3 ${i ? "border-t border-slate-200" : ""}`}>
              {r.map((c, j) => (
                <td key={j} className={`px-4 py-2.5 max-sm:block max-sm:p-0 ${j === 0 ? "font-medium text-slate-900" : "text-slate-600 max-sm:mt-1"}`}>
                  {/* Phones lose the header row, so each later cell carries its column name. */}
                  {j > 1 && <span className="sm:hidden font-semibold text-slate-500">{head[j]}: </span>}
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
