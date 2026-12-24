"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { DASH_NAV } from "@/components/app/nav";
import { Icon } from "@/components/ui/icon";
import { LIST } from "@/components/app/page-bits";
import { BandFact, Block, btnBand, Leaf, PageBand } from "@/components/app/page-band";
import { SideToc } from "@/components/app/side-toc";
import { Md } from "@/components/md";
import { FAQ, MENU_HELP, SECTIONS, type Faq } from "@/lib/guide";
import { TOTAL_CHAPTERS, TOTAL_STEPS, TRACKS } from "@/lib/tracks";

const MENU = [...DASH_NAV, { id: "settings", label: "Settings", icon: "settings" as const, href: "/app/settings" }].filter((n) => MENU_HELP[n.id]);

/** The questions by what they are about, matched on their first words. One that matches nothing goes in the last group, so none is ever lost. */
const TOPICS: [string, string[]][] = [
  ["Marking", ["Can I change an answer", "I scored enough", "My written answer", "I typed the right", "Does anyone review"]],
  ["Working through the tasks", ["I failed a task", "Do I have to do", "Are the alerts and logs"]],
  ["Certificate, CV and jobs", ["Will I lose", "Can I put this on my CV", "Can I say I have used", "Does SOC Mentor prepare", "Are the jobs"]],
  ["Your account", []],
];
const topicOf = (f: Faq) => TOPICS.find(([, starts]) => starts.some((s) => f.q.startsWith(s)))?.[0] ?? TOPICS[TOPICS.length - 1][0];

/** `text` with every match of the search marked. */
function mark(text: string, q: string): ReactNode {
  if (!q) return text;
  const parts: ReactNode[] = [];
  const low = text.toLowerCase();
  let from = 0;
  for (let i = low.indexOf(q); i >= 0; i = low.indexOf(q, from)) {
    parts.push(text.slice(from, i), <mark key={i} className="rounded-[2px] bg-amber-200 text-slate-900">{text.slice(i, i + q.length)}</mark>);
    from = i + q.length;
  }
  return parts.length ? [...parts, text.slice(from)] : text;
}

/** The band's object: the guide lying open, its sections on the left page and the seven step kinds on the right. */
function Book() {
  const kinds = [...(SECTIONS.find((s) => s.id === "steps")?.md ?? "").matchAll(/^\| \*\*(.+?)\*\*/gm)].map((m) => m[1]);
  const page = (title: string, lines: string[]) => (
    <span className="block h-full overflow-hidden px-2.5 pt-3">
      <span className="font-display block text-[13px] font-semibold leading-none">{title}</span>
      <span className="mt-2 block space-y-[2px]">
        {lines.map((l, i) => <span key={l} className="flex gap-1.5 whitespace-nowrap text-[11px] leading-[13px]"><span className="w-2.5 font-mono opacity-60">{i + 1}</span>{l}</span>)}
      </span>
    </span>
  );
  return (
    <>
      <Block x={14} z={-6} w={304} h={10} d={150} tone="cobalt" i={0} />
      <Leaf x={20} y={10} z={-6} w={160} h={166} turn={50} tone="cobalt" i={1} />
      <Leaf x={150} y={10} z={-66} w={160} h={166} turn={2} tone="cobalt" i={1} />
      <Leaf x={26} y={13} z={0} w={152} h={160} turn={50} i={3}>{page("Contents", SECTIONS.map((s) => s.title.replace(" (optional)", "")))}</Leaf>
      <Leaf x={152} y={13} z={-58} w={152} h={160} turn={2} i={5}>{page("Kinds of step", kinds)}</Leaf>
    </>
  );
}

/** What 110 points are made of and where the pass mark falls: the marking section's first rule, drawn. */
function PointsBar() {
  return (
    <div role="img" aria-label="A task's 110 points: 100 from the steps and 10 from the Inbox reply. The pass mark is 88." className="mb-6 max-w-[760px] pt-7">
      <div className="relative flex h-9 gap-[3px] text-[13px] font-medium">
        <span className="grid place-items-center rounded-l-md bg-sky-700 text-white" style={{ flex: 100 }}>Steps, 100 points</span>
        <span className="grid place-items-center rounded-r-md bg-sky-300 text-sky-900" style={{ flex: 10 }}>10</span>
        <span className="absolute -bottom-1.5 -top-7 flex gap-2 text-emerald-700" style={{ left: "80%" }}><span className="w-[3px] rounded-full bg-emerald-500" />Pass at 88</span>
      </div>
      <p className="mt-2 text-right text-[13px] text-slate-600">Inbox reply, 10 points</p>
    </div>
  );
}

function Sec({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-slate-200 pt-6">
      <h2 id={id} className="scroll-mt-6 text-[20px] font-semibold tracking-[-0.015em] text-slate-900">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** The guide's prose in two text columns where there is room, a table across both. The reader (`Md`) lays its blocks out as a grid, which does not break over columns. A numbered list stays whole; everything is spaced from below only, so both columns start level. */
const PROSE =
  "text-[15px] leading-[1.6] text-slate-700 [&>div]:block [&>div>*]:mb-3 [&_ul]:block [&_ol]:block [&_ol]:break-inside-avoid [&_li]:mb-2.5 [&_li]:break-inside-avoid [&_p]:break-inside-avoid " +
  "xl:[&>div]:columns-2 xl:[&>div]:gap-x-12 [&>div>div]:mb-5 [&>div>div]:border-slate-200 [&>div>div]:bg-white [&>div>div]:[column-span:all] " +
  "[&_table]:text-[14px] [&_td]:!px-4 [&_td]:!py-2.5 [&_td]:leading-[1.5] [&_td:first-child]:whitespace-nowrap [&_th]:!px-4 [&_th]:!py-2";

/** How the app works. The content is lib/guide.ts; this page puts the search and the questions first, then the sections. */
export default function GuidePage() {
  const [typed, setTyped] = useState("");
  // Other pages link to a section (`#marking`). On a fresh load the browser looks for it before the sign-in check lets this page in.
  useEffect(() => { document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, []);
  // ponytail: a plain substring filter over the section text, not a search index. Fine for one page of prose.
  const q = typed.trim().toLowerCase();
  const has = (...texts: string[]) => !q || texts.some((t) => t.toLowerCase().includes(q));
  const sections = SECTIONS.filter((s) => has(s.title, s.md));
  const menu = MENU.filter((n) => has(n.label, MENU_HELP[n.id]));
  const faq = FAQ.filter((f) => has(f.q, f.a));
  const found = sections.length + menu.length + faq.length;
  const toc = [...(faq.length ? [{ id: "faq", title: "Questions" }] : []), ...sections.map((s) => ({ id: s.id, title: s.title })), ...(menu.length ? [{ id: "menu", title: "The menu" }] : [])];
  const topics = TOPICS.map(([t]) => [t, faq.filter((f) => topicOf(f) === t)] as const).filter(([, list]) => list.length);
  const half = topics.length > 2 ? 2 : 1;

  return (
    <div className="page-shell !pb-36">
      <PageBand title="How SOC Mentor works"
        action={<Link href="/app/desk" className={btnBand}>Go to the Working Desk</Link>}
        object={<Book />}
        facts={<>
          <BandFact label="tiers" value={TRACKS.length} />
          <BandFact label="chapters" value={TOTAL_CHAPTERS} />
          <BandFact label="task steps" value={TOTAL_STEPS} />
          <BandFact label="weeks" value={TRACKS.reduce((n, t) => n + t.weeks, 0)} />
        </>}>
        <p>How the app works and how your tasks are marked. Come back whenever something is unclear.</p>
        <label className="relative mt-4 block max-w-[560px]">
          <span className="sr-only">Search the guide</span>
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[color:var(--stage-muted)]" />
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Search, for example: submit"
            className="h-12 w-full rounded-md border border-[var(--stage-edge)] bg-[var(--stage-well)] pl-11 pr-3 text-[16px] text-white outline-none transition-[border-color,box-shadow] duration-150 [color-scheme:dark] placeholder:text-[color:var(--stage-muted)] focus:border-sky-400 focus:ring-2 focus:ring-sky-400/40" />
        </label>
      </PageBand>

      <p role="status" className={q ? "mt-5 text-[15px] text-slate-700" : "sr-only"}>
        {q && (found
          ? <>{[[faq.length, "question"], [sections.length, "section"], [menu.length, "menu item"]].filter(([n]) => n).map(([n, w]) => `${n} ${w}${n === 1 ? "" : "s"}`).join(", ")} with &ldquo;{typed.trim()}&rdquo;</>
          : <>Nothing in the guide matches &ldquo;{typed.trim()}&rdquo;. Try one word, such as score or certificate.</>)}
      </p>

      <div className="mt-6 flex items-start gap-10 xl:gap-14">
        <SideToc items={toc} />
        <div className="min-w-0 flex-1 space-y-10">
          <nav aria-label="Guide contents, short screens" className="flex flex-wrap gap-x-5 text-[15px] lg:hidden">
            {toc.map((t) => <a key={t.id} href={`#${t.id}`} className="focus-ring inline-flex min-h-11 items-center rounded-sm font-medium text-sky-700 no-underline hover:underline">{t.title}</a>)}
          </nav>

          {faq.length > 0 && (
            <section aria-labelledby="faq">
              <h2 id="faq" className="scroll-mt-6 text-[20px] font-semibold tracking-[-0.015em] text-slate-900">Questions</h2>
              <div className="mt-4 grid items-start gap-x-8 gap-y-6 xl:grid-cols-2">
                {[topics.slice(0, half), topics.slice(half)].map((col, i) => col.length > 0 && (
                  <div key={i} className="space-y-6">
                    {col.map(([topic, list]) => (
                      <div key={topic}>
                        <h3 className="mb-2 text-[14px] font-medium text-slate-600">{topic}</h3>
                        <div className={LIST}>
                          {list.map((f) => (
                            // Open while searching, so the matched text is on screen.
                            <details key={f.q + (q ? "-open" : "")} open={!!q} className="group">
                              <summary className="focus-ring flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-4 py-2.5 text-[15px] font-medium leading-snug text-slate-900 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-offset-[-2px] [&::-webkit-details-marker]:hidden">
                                <span>{mark(f.q, q)}</span>
                                <Icon name="chevronDown" size={18} className="shrink-0 text-slate-500 transition-transform duration-150 group-open:rotate-180" />
                              </summary>
                              <p className="max-w-[72ch] px-4 pb-4 text-[15px] leading-[1.6] text-slate-700" style={{ textWrap: "pretty" }}>{mark(f.a, q)}</p>
                            </details>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          {sections.map((s) => (
            <Sec key={s.id} id={s.id} title={s.title}>
              {s.id === "marking" && <PointsBar />}
              <div className={PROSE}><Md md={s.md} words={q ? (t) => mark(t, q) : undefined} /></div>
            </Sec>
          ))}

          {menu.length > 0 && (
            <Sec id="menu" title="The menu">
              {/* Borders, not a 1px grid gap: at the desktop zoom a gap under one device pixel drops out. */}
              <ul className="m-0 grid overflow-hidden rounded-xl border border-slate-200 bg-white p-0 xl:grid-cols-2">
                {menu.map((n) => (
                  <li key={n.id} className="border-t border-slate-200 first:border-t-0 xl:odd:border-r xl:[&:nth-child(2)]:border-t-0 xl:last:odd:col-span-2 xl:last:odd:border-r-0">
                    <Link href={n.href} className="row-link focus-ring flex h-full items-start gap-3.5 px-4 py-3.5 no-underline hover:bg-slate-50 focus-visible:outline-offset-[-2px]">
                      <Icon name={n.icon} size={20} className="mt-px shrink-0 text-sky-700" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium text-slate-900">{mark(n.label, q)}</span>
                        <span className="mt-0.5 block max-w-[72ch] text-[14px] leading-[1.5] text-slate-600">{mark(MENU_HELP[n.id], q)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Sec>
          )}
        </div>
      </div>
    </div>
  );
}
