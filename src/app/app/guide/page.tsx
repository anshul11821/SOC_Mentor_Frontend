"use client";

import { useState } from "react";
import Link from "next/link";
import { DASH_NAV } from "@/components/app/nav";
import { Icon } from "@/components/ui/icon";
import { btnSecondary, inputCls } from "@/components/ui/forms";
import { PageHead, Stat } from "@/components/app/page-bits";
import { SideToc } from "@/components/app/side-toc";
import { Md } from "@/components/md";
import { FAQ, MENU_HELP, SECTIONS } from "@/lib/guide";
import { TOTAL_CHAPTERS, TOTAL_STEPS, TRACKS } from "@/lib/tracks";

const MENU = [...DASH_NAV, { id: "settings", label: "Settings", icon: "settings" as const, href: "/app/settings" }].filter((n) => MENU_HELP[n.id]);

function Sec({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-6 border-t border-slate-200 pt-7">
      <h2 id={id} className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** How the app works. The content is lib/guide.ts; this page lays it out with a hero, a contents list and a filter. */
export default function GuidePage() {
  const [q, setQ] = useState("");
  // ponytail: a plain substring filter over the section text, not a search index. Fine for one page of prose.
  const has = (...texts: string[]) => !q.trim() || texts.some((t) => t.toLowerCase().includes(q.trim().toLowerCase()));
  const sections = SECTIONS.filter((s) => has(s.title, s.md));
  const menu = MENU.filter((n) => has(n.label, MENU_HELP[n.id]));
  const faq = FAQ.filter((f) => has(f.q, f.a));
  const nothing = !sections.length && !menu.length && !faq.length;
  const toc: [string, string][] = [...sections.map((s) => [s.id, s.title] as [string, string]), ...(menu.length ? [["menu", "The menu"] as [string, string]] : []), ...(faq.length ? [["faq", "Questions"] as [string, string]] : [])];

  return (
    <div className="page-shell !pb-36">
      <PageHead title="How SOC Mentor works" aside={<Link href="/app/desk" className={btnSecondary}>Go to the Working Desk</Link>}>
        How the app works and how your tasks are marked. Come back whenever something is unclear.
      </PageHead>

      {/* The programme in its own figures (lib/tracks.ts), so the page opens on what the guide is about. */}
      <div data-block className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
        {([["Tiers", TRACKS.length], ["Chapters", TOTAL_CHAPTERS], ["Task steps", TOTAL_STEPS], ["Weeks", TRACKS.reduce((n, t) => n + t.weeks, 0)]] as const).map(([label, n]) => (
          <div key={label} className="bg-white px-5 py-4">
            <Stat label={label} value={<span className="tabular-nums">{n}</span>} />
          </div>
        ))}
      </div>

      <div className="mt-8 flex items-start gap-12">
        <div className="min-w-0 max-w-[72ch] flex-1 space-y-8">
          <div className="space-y-3">
            <label className="relative block">
              <span className="sr-only">Search the guide</span>
              <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the guide, for example: submit" className={`${inputCls} pl-9`} />
            </label>
            <nav aria-label="Guide contents, short screens" className="flex flex-wrap gap-x-4 text-[13px] lg:hidden">
              {toc.map(([id, title]) => <a key={id} href={`#${id}`} className="focus-ring rounded-sm py-1.5 font-medium text-sky-700 no-underline hover:underline">{title}</a>)}
            </nav>
            {nothing && <p className="text-[14px] text-slate-600" role="status">Nothing in the guide matches &ldquo;{q.trim()}&rdquo;.</p>}
          </div>

          {sections.map((s) => (
            <Sec key={s.id} id={s.id} title={s.title}>
              <div className="text-[15px] leading-[1.7] text-slate-700"><Md md={s.md} /></div>
            </Sec>
          ))}

          {menu.length > 0 && (
            <Sec id="menu" title="The menu">
              <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {menu.map((n) => (
                  <li key={n.id}>
                    <Link href={n.href} className="focus-ring flex items-start gap-3 px-4 py-3 no-underline hover:bg-slate-50">
                      <Icon name={n.icon} size={16} className="mt-[3px] shrink-0 text-slate-500" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-medium text-slate-900">{n.label}</span>
                        <span className="block text-[13px] leading-[1.55] text-slate-600">{MENU_HELP[n.id]}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Sec>
          )}

          {faq.length > 0 && (
            <Sec id="faq" title="Questions">
              <div className="divide-y divide-slate-200 border-y border-slate-200">
                {faq.map((f) => (
                  // Open while searching, so the matched text is on screen.
                  <details key={f.q + (q.trim() ? "-open" : "")} open={!!q.trim()} className="group">
                    <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[14px] font-medium text-slate-900 [&::-webkit-details-marker]:hidden">
                      {f.q}
                      <Icon name="chevronDown" size={16} className="shrink-0 text-slate-500 transition-transform duration-150 group-open:rotate-180" />
                    </summary>
                    <p className="pb-4 text-[15px] leading-[1.7] text-slate-700" style={{ textWrap: "pretty" }}>{f.a}</p>
                  </details>
                ))}
              </div>
            </Sec>
          )}
        </div>

        <SideToc items={toc.map(([id, title]) => ({ id, title }))} />
      </div>
    </div>
  );
}
