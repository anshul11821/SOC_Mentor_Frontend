"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import ATTACK from "@/lib/attack-ref.json";
import { defang, toUtc } from "@/lib/desk-helpers";
import { CELLS } from "@/lib/desk-tools";
import { InView } from "./landing-nav";
import css from "./landing.module.css";

// "Inside the Working Desk": real fragments of the desk, drawn small. Nothing here is a screenshot and nothing is
// invented: the toolbar is lib/desk-tools' own cells, the two helpers are the desk's own functions running in the
// page, the techniques are lib/attack-ref.json, and the task rows and alerts are T5.1 (Lab 1.1), copied by hand from
// backend/_seed/soc_content.json on 21 Dec 2026. No answer, verdict or key appears in any cell.

/** The ten steps of T5.1: number, type (task-sheet.tsx KIND), points, key result, and the step's opening words. */
const ROWS: [number, string, number, number, string][] = [
  [1, "Fill in", 4, 1, "Read the handover note and pull out four standing facts before you open any alert."],
  [2, "Fill in", 10, 1, "Move 1 and 2 on ALR-2101. Work out the queue lag to the nearest minute and read the fields."],
  [3, "Tick all", 10, 1, "Move 3 on ALR-2101. Tick everything that belongs in the entity list."],
  [4, "Write", 20, 1, "Move 4 on ALR-2101. Write the hypothesis pair: one sentence that begins \"True if\" and one that begins \"False if\"."],
  [5, "Choose one", 8, 1, "Move 5 on ALR-2101. Which line of the handover is the prior that bears on this alert?"],
  [6, "Choose one", 6, 1, "Move 6 on ALR-2101. How long do you give it before you escalate or close?"],
  [7, "Verdict", 8, 2, "Now investigate ALR-2101 with the evidence below. Choose the verdict, say whether you would escalate, and tick every ATT&CK technique the alert describes or the events show."],
  [8, "Verdict", 9, 2, "Now ALR-2102. Run the ritual on your own, then give your first-impression verdict."],
  [9, "Verdict", 9, 2, "Now ALR-2103. Run the ritual on your own, then give your first-impression verdict."],
  [10, "Write", 16, 3, "Pick the one alert where the title and the fields disagreed most. In three sentences, say what the title suggested."],
];
const OPEN = 7;
/** The three alerts of the task's queue, as the alert blocks give them. */
const QUEUE: [string, string, string, string, string][] = [
  ["ALR-2101", "Possible Data Exfiltration", "High", "03:41:09Z", "CT-BKP-02"],
  ["ALR-2102", "Impossible Travel Sign-in", "Medium", "03:19:40Z", "cloud sign-in"],
  ["ALR-2103", "Scheduled Task Created", "Low", "03:22:40Z", "CT-OPS-017"],
];
const SEV: Record<string, string> = { High: "text-amber-300", Medium: "text-[#d6deeb]", Low: "text-[#8b98b0]" };
/** Step 7 reads the alert and handover (Queue) and the host's events (Logs): lib/desk-sources.json. */
const DOTS = ["queue", "logs"];
const STEPS = 100, INBOX = 10, MAX = STEPS + INBOX, PASS = Math.ceil(MAX * 0.8);

/** A number that counts up once, the first time it is seen. The server renders the real figure. */
function Count({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (now: number) => {
        const k = Math.min(1, (now - t0) / 700);
        el.textContent = String(Math.round(to * (1 - (1 - k) ** 3)));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref} className="tabular-nums">{to}</span>;
}

function Cell({ title, note, className = "", light = false, children }: { title: string; note: string; className?: string; light?: boolean; children: ReactNode }) {
  return (
    <article className={`${css.cell} ${light ? css.cellLight : ""} ${className}`}>
      <h3 className={`text-[16px] font-semibold tracking-[-0.01em] ${light ? "text-slate-900" : "text-white"}`}>{title}</h3>
      <p className={`mt-1 text-[13px] leading-[1.5] ${light ? "text-slate-600" : "text-[#8b98b0]"}`}>{note}</p>
      <div className="mt-4">{children}</div>
    </article>
  );
}

const FIELD = "h-11 w-full rounded-md border border-[#2a3a5c] bg-[#070c18] px-3 font-mono text-[16px] text-white outline-none transition-colors duration-150 focus-visible:border-[#6c8fea] md:text-[14px]";
const OUT = "mt-2 min-h-11 rounded-md bg-[#070c18] px-3 py-2.5 font-mono text-[14px] leading-[1.5] text-emerald-300 [overflow-wrap:anywhere]";
const LABEL = "mb-1 block text-[12px] text-[#8b98b0]";
const chip = "inline-flex h-6 items-center rounded-md border border-slate-200 px-2 text-[12px] text-slate-700 whitespace-nowrap";

const wallRows = [0, 1, 2].map((r) => ATTACK.filter((_, n) => n % 3 === r));

export function DeskBento({ wrap, h2 }: { wrap: string; h2: string }) {
  const [link, setLink] = useState("https://backup-vendor.example/status 198.51.100.44");
  const [time, setTime] = useState("03:41:09");
  const [offset, setOffset] = useState("+02:00");
  const queue = CELLS.find((c) => c.k === "queue")!;

  return (
    <section id="desk" className={`${css.band} scroll-mt-16`}>
      <div className={`${wrap} relative py-14 md:py-20`}>
        <h2 className={`${h2} !text-white`}>Inside the Working Desk</h2>
        <p className="mt-4 max-w-[62ch] text-[17px] leading-[1.6] text-[#a9b4c8]">
          Every task is worked on one desk. These are pieces of it, drawn small from the product itself. The two helpers are the desk&apos;s own
          and run here: type in them.
        </p>

        <InView className="mt-10 grid gap-4 lg:grid-cols-12">
          <Cell light className="lg:col-span-7 lg:row-span-2" title="The task sheet" note="T5.1, Open three alerts with the ninety-second ritual. Steps are answered in order, one row open at a time.">
            <ol className="border-t border-slate-200">
              {ROWS.map(([n, kind, pts, kr, text]) => (
                <li key={n} className={`grid grid-cols-[28px_minmax(0,1fr)] items-start gap-x-3 gap-y-2 border-b border-slate-200 py-2.5 pl-3 sm:grid-cols-[28px_minmax(0,1fr)_auto] ${n === OPEN ? "bg-sky-50 shadow-[inset_2px_0_0_#2644a8]" : ""}`}>
                  <span className="pt-px font-mono text-[13px] tabular-nums text-slate-500">{n}</span>
                  <span className={`text-[14px] leading-[1.5] ${n === OPEN ? "font-medium text-slate-900" : "line-clamp-1 text-slate-700"}`}>{text}</span>
                  <span className="col-start-2 flex items-center gap-1.5 pr-3 sm:col-start-3">
                    <span className={chip}>{kind}</span>
                    <span className={`${chip} font-mono ${n === OPEN ? "border-sky-300 text-sky-800" : ""}`}>KR{kr}</span>
                    <span className="w-[52px] text-right font-mono text-[12px] tabular-nums text-slate-600">{pts} pts</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-[13px] text-slate-600">The task&apos;s ten steps and their 100 points, shortened to a line each. The open row is the step the scroll above walked through.</p>
          </Cell>

          <Cell className="lg:col-span-5" title="Alert queue" note={queue.tools[0].desc + "."}>
            <ul className="font-mono text-[13px]">
              {QUEUE.map(([id, title, sev, at, host]) => (
                <li key={id} className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-baseline gap-x-3 border-t border-[#1e2a44] py-2.5">
                  <span className="text-white">{id}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-sans text-[14px] text-[#d6deeb]">{title}</span>
                    <span className="block text-[12px] text-[#8b98b0]">{host}, {at}</span>
                  </span>
                  <span className={SEV[sev]}>{sev}</span>
                </li>
              ))}
            </ul>
          </Cell>

          <Cell className="lg:col-span-5" title="Defang helper" note="Make a link safe to paste into a ticket. This is the desk's real helper: type or paste.">
            <label>
              <span className={LABEL}>A link or an address</span>
              <input value={link} onChange={(e) => setLink(e.target.value)} spellCheck={false} autoComplete="off" className={FIELD} />
            </label>
            <p aria-live="polite" className={OUT}>{defang(link) || <span className="text-[#8b98b0]">The safe form appears here.</span>}</p>
          </Cell>

          <Cell className="lg:col-span-12" title="The toolbar" note="Nine cells, in the order an alert is worked. An amber dot marks the cells the step in hand reads from.">
            <div className="flex flex-wrap items-start gap-x-8 gap-y-5">
              <ul className="grid grid-cols-3 rounded-lg max-sm:w-full sm:flex sm:max-w-full sm:overflow-x-auto border border-[#2a3a5c] bg-[#070c18] p-1">
                {CELLS.map((c) => (
                  <li key={c.k} className={`relative grid shrink-0 justify-items-center sm:w-[76px] gap-1 rounded-md px-1 py-2.5 text-[12px] ${c.k === "queue" ? "bg-[#1a2540] text-white" : "text-[#a9b4c8]"}`}>
                    <Icon name={c.icon as Parameters<typeof Icon>[0]["name"]} size={18} strokeWidth={1.7} />
                    <span className="whitespace-nowrap">{c.label}</span>
                    {DOTS.includes(c.k) && <span aria-label="the step in hand reads from here" role="img" className="absolute left-[calc(50%+7px)] top-[7px] h-[7px] w-[7px] rounded-full bg-amber-400 ring-2 ring-[#070c18]" />}
                  </li>
                ))}
              </ul>
              <dl className="min-w-[240px] flex-1 text-[13px]">
                <dt className="font-medium text-white">{queue.label}: <span className="font-normal text-[#a9b4c8]">{queue.sub.charAt(0).toLowerCase() + queue.sub.slice(1)}</span></dt>
                {queue.tools.map((t) => (
                  <dd key={t.name} className="mt-1.5 text-[#8b98b0]"><span className="text-[#d6deeb]">{t.name}.</span> {t.desc}.</dd>
                ))}
              </dl>
            </div>
          </Cell>

          <Cell className="lg:col-span-4" title="Time helper" note="Convert a local time to UTC. Also the desk's real helper.">
            <div className="grid grid-cols-2 gap-2">
              <label><span className={LABEL}>Time</span><input value={time} onChange={(e) => setTime(e.target.value)} inputMode="numeric" autoComplete="off" className={FIELD} /></label>
              <label><span className={LABEL}>Offset</span><input value={offset} onChange={(e) => setOffset(e.target.value)} autoComplete="off" className={FIELD} /></label>
            </div>
            <p aria-live="polite" className={OUT}>
              {toUtc(time, offset) ?? <span className="text-[#8b98b0]">Type a 24-hour time and the offset printed beside it, such as +02:00.</span>}
            </p>
          </Cell>

          <Cell className="lg:col-span-5" title="ATT&CK reference" note="What a technique ID means, before you choose one.">
            <div className={css.wall}>
              {wallRows.map((row, r) => (
                <div key={r} className={css.drift} style={{ animationDuration: `${70 + r * 14}s`, animationDirection: r === 1 ? "reverse" : undefined }}>
                  {[0, 1].map((copy) => (
                    <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0 gap-2 pr-2">
                      {row.map((t) => (
                        <li key={t.id} className="whitespace-nowrap rounded-md border border-[#2a3a5c] px-2.5 py-1.5 text-[13px] text-[#d6deeb]"><span className="font-mono text-[#9db6f3]">{t.id}</span> {t.name}</li>
                      ))}
                    </ul>
                  ))}
                </div>
              ))}
            </div>
            <p className="mt-3 font-mono text-[13px] text-[#8b98b0]"><span className="text-white"><Count to={ATTACK.length} /></span> techniques in the reference</p>
          </Cell>

          <Cell className="lg:col-span-3" title="The score" note="Every task, the same sum.">
            <p className="font-mono text-[40px] font-medium leading-none text-white"><Count to={MAX} /><span className="ml-2 text-[13px] text-[#8b98b0]">points</span></p>
            <div aria-hidden className="relative mt-5 flex h-2.5 gap-0.5">
              <span className={`${css.grow} rounded-l-sm bg-[#446cdf]`} style={{ width: `${(STEPS / MAX) * 100}%` }} />
              <span className={`${css.grow} flex-1 rounded-r-sm bg-[#9db6f3]`} />
              <span className="absolute -bottom-1.5 -top-1.5 w-0.5 bg-amber-300" style={{ left: `${(PASS / MAX) * 100}%` }} />
            </div>
            <dl className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-y-1.5 font-mono text-[13px] text-[#a9b4c8]">
              <dt>Steps</dt><dd className="text-white">{STEPS}</dd>
              <dt>Inbox reply</dt><dd className="text-white">{INBOX}</dd>
              <dt className="text-amber-300">Pass at</dt><dd className="text-amber-300">{PASS}</dd>
            </dl>
          </Cell>
        </InView>
      </div>
    </section>
  );
}
