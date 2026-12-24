"use client";

import { useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { clockAt, nearest, pointIn, spread, ticks, useWidth } from "./scale";

/**
 * The queue on a clock: time across, rule level up, one dot an alert. It shows the busy hours, the high levels and what
 * the alert in view is tied to. A dot is filled once its alert is decided. Blue is the alert in view and the ones that
 * share its user or address, and nothing else: no colour, shape or word here is a verdict or an answer.
 */
export interface StripDot { ref: string; /** Seconds since 1970, UTC. */ at: number; level: number; title: string; done: boolean }

const PLOT = 100, GUTTER = 26, HIGH = PLOT + 20;
const y = (level: number) => 8 + ((15 - Math.min(15, Math.max(1, level))) / 14) * (PLOT - 16);
/** Folded or not is kept from one capstone day, or one queue, to the next, until the page is loaded again. */
const memory = { open: true };
const LISTED = 6;

export function QueueStrip({ dots, cur, link, sitting, onPick, onOpen }: {
  dots: StripDot[]; cur: string;
  /** What the alert in view shares with others, and every alert that shares it, itself included. */
  link: { what: string; refs: string[] } | null;
  /** A sitting has decided and undecided alerts; a review does not. */ sitting: boolean;
  onPick: (ref: string) => void; /** A narrow desk, where the alert is not beside its list. */ onOpen: (ref: string) => void;
}) {
  const [open, setOpen] = useState(memory.open);
  const [hover, setHover] = useState<string | null>(null);
  const [box, w] = useWidth<HTMLDivElement>(800);
  const svg = useRef<SVGSVGElement>(null);
  const sorted = useMemo(() => [...dots].sort((a, b) => a.at - b.at), [dots]);
  const from = Math.floor(sorted[0].at / 3600) * 3600, to = Math.max(from + 3600, Math.ceil(sorted[sorted.length - 1].at / 3600) * 3600);
  const days = new Set(sorted.map((d) => Math.floor(d.at / 86400))).size > 1;
  const lo = GUTTER + 8, hi = w - 8;
  const x = (t: number) => lo + ((t - from) / (to - from)) * (hi - lo);
  const rule = ticks(from, to, hi - lo, 56), gap = w < 600 ? 8 : 12; // closer on a phone, where 12 would move a dot by hours
  // Alerts of one level that fired together are set side by side, so each can be pointed at. The words give the true time.
  const pts = useMemo(() => {
    const out = new Map<string, { x: number; y: number }>();
    for (const level of new Set(sorted.map((d) => d.level))) {
      const same = sorted.filter((d) => d.level === level);
      const xs = spread(same.map((d) => lo + ((d.at - from) / (to - from)) * (hi - lo)), gap, lo, hi);
      same.forEach((d, i) => out.set(d.ref, { x: xs[i], y: y(level) }));
    }
    return out;
  }, [sorted, from, to, lo, hi, gap]);
  const line = sorted.map((d) => pts.get(d.ref)!);
  const at = Math.max(0, sorted.findIndex((d) => d.ref === cur));
  const joined = link && link.refs.length > 1 ? sorted.filter((d) => link.refs.includes(d.ref)) : [];
  const now = sorted[at], tip = hover && hover !== cur ? sorted.find((d) => d.ref === hover) : undefined, tipAt = tip && pts.get(tip.ref)!;
  const when = (d: StripDot) => `${days ? `${dayOf(d.at)} ` : ""}${clockAt(d.at)}`;
  const find = (e: React.PointerEvent | React.MouseEvent, el: Element) => sorted[nearest(line, pointIn(e, el, w, HIGH), 28)]?.ref;
  const pick = (ref: string) => { setHover(null); onPick(ref); svg.current?.querySelector<SVGGElement>(`[data-dot="${ref}"]`)?.focus({ preventScroll: true }); };

  return (
    <section data-q-strip aria-label="Timeline of the alerts" className="shrink-0 border-b border-[var(--frame-hair)] bg-white px-3 @[1040px]:px-5">
      <div className="flex min-h-9 flex-wrap items-center gap-x-4 text-[12px] text-slate-600 max-md:min-h-11">
        <button type="button" data-q-strip-fold aria-expanded={open} onClick={() => { memory.open = !open; setOpen(!open); }} className="focus-ring inline-flex h-8 items-center gap-1.5 rounded px-1 text-[13px] font-semibold text-[#0d1526] max-md:h-11">
          <Icon name="chevronRight" size={13} className={`text-[#586688] transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />Timeline
        </button>
        {open && (
          <>
            <span className="hidden @[1040px]:inline">Each dot is an alert, by time (UTC) and rule level. Blue is the alert in view and the alerts tied to it. It is never a verdict.</span>
            {sitting && <span className="ml-auto inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5"><svg aria-hidden width="10" height="10"><circle cx="5" cy="5" r="4" fill="#fff" stroke="#586688" strokeWidth="1.5" /></svg>To decide</span>
              <span className="inline-flex items-center gap-1.5"><svg aria-hidden width="10" height="10"><circle cx="5" cy="5" r="4.5" fill="#586688" /></svg>Decided</span>
            </span>}
          </>
        )}
      </div>
      <div ref={box} className={open ? "relative" : "h-0 overflow-hidden"}>
        {open && (
          <>
            <svg ref={svg} width="100%" height={HIGH} role="group" aria-label={`${sorted.length} alerts by time and rule level. The arrow keys move from one to the next.`} className="block cursor-pointer touch-manipulation overflow-visible font-mono text-[12px] tabular-nums"
              onPointerMove={(e) => { if (e.pointerType === "mouse") setHover(find(e, e.currentTarget) ?? null); }} onPointerLeave={() => setHover(null)}
              onClick={(e) => { const ref = (e.detail === 0 && (e.target as Element).closest("[data-dot]")?.getAttribute("data-dot")) || find(e, e.currentTarget); if (ref) pick(ref); }}
              onKeyDown={(e) => {
                const n = e.key === "ArrowRight" || e.key === "ArrowDown" ? at + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? sorted.length - 1 : e.key === "Enter" || e.key === " " ? at : -1;
                if (!sorted[n]) return;
                e.preventDefault(); pick(sorted[n].ref);
              }}>
              <g aria-hidden>
                {[4, 8, 12].map((v) => <g key={v}><line x1={GUTTER} x2={w} y1={y(v)} y2={y(v)} stroke="#dae1eb" /><text x={GUTTER - 7} y={y(v) + 4} textAnchor="end" fill="#586688">{v}</text></g>)}
                {rule.at.map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={PLOT - 3} y2={PLOT + 1} stroke="#aab7d6" /><text x={x(t)} y={HIGH - 5} textAnchor={x(t) > w - 24 ? "end" : "middle"} fill="#586688">{days && t % 86400 === 0 ? dayOf(t) : clockAt(t)}</text></g>)}
                <polyline fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeLinejoin="round" points={joined.map((d) => { const p = pts.get(d.ref)!; return `${p.x},${p.y}`; }).join(" ")} />
              </g>
              {sorted.map((d, i) => {
                const p = line[i], here = d.ref === cur, tied = here || joined.includes(d), ink = tied ? "var(--accent)" : "#586688";
                return (
                  <g key={d.ref} data-dot={d.ref} role="button" aria-pressed={here} tabIndex={here ? 0 : -1} className="group outline-none"
                    aria-label={`${d.ref}, ${when(d)} UTC, level ${d.level}, ${d.title}${sitting ? (d.done ? ", decided" : ", to decide") : ""}`}>
                    <circle cx={p.x} cy={p.y} r="7" fill="#fff" />
                    <circle cx={p.x} cy={p.y} r={tied ? 5.25 : 4.5} fill={d.done ? ink : "#fff"} stroke={ink} strokeWidth={tied ? 2 : 1.5} />
                    {(here || d.ref === hover) && <circle cx={p.x} cy={p.y} r="9" fill="none" stroke={here ? "var(--accent)" : "#aab7d6"} strokeWidth="2" className={here ? "group-focus-visible:[stroke-width:3.5px]" : ""} />}
                  </g>
                );
              })}
            </svg>
            {tip && tipAt && (
              <p aria-hidden className="pointer-events-none absolute z-20 m-0 w-[240px] rounded-md bg-[var(--stage)] px-2.5 py-1.5 text-[12px] leading-[1.4] text-[color:var(--stage-text)] shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)]"
                style={{ left: Math.max(0, Math.min(w - 240, tipAt.x - 120)), ...(tipAt.y < PLOT / 2 ? { top: tipAt.y + 13 } : { bottom: `calc(100% - ${tipAt.y - 13}px)` }) }}>
                <span className="font-mono tabular-nums text-white">{tip.ref} {when(tip)}</span>, level {tip.level}<span className="line-clamp-2">{tip.title}</span>
              </p>
            )}
          </>
        )}
      </div>
      {open && (
        <div className="flex items-start gap-3 pb-2 pt-1">
          {/* Two lines are kept, so moving down the list never moves the list. */}
          <p data-q-strip-words aria-live="polite" className="m-0 line-clamp-3 min-h-[36px] min-w-0 flex-1 text-[12.5px] leading-[1.45] text-slate-700 [overflow-wrap:anywhere] @[1040px]:line-clamp-2">
            <span className="font-mono font-semibold text-sky-800">{now.ref}</span>{" "}
            {joined.length > 1 && link ? <>
              shares the {link.what.split(":")[0]} <span className="font-mono font-medium text-[#0d1526]">{link.what.split(":").slice(1).join(":")}</span> with {joined.length - 1} other {joined.length === 2 ? "alert" : "alerts"}. In order: {joined.slice(0, LISTED).map((d, i) => <span key={d.ref}>{i > 0 && ", then "}<span className={`whitespace-nowrap font-mono tabular-nums ${d.ref === cur ? "font-semibold text-sky-800" : "text-[#0d1526]"}`}>{when(d)} {d.ref}</span></span>)}{joined.length > LISTED ? `, and ${joined.length - LISTED} more` : ""}.
            </> : <>at <span className="font-mono tabular-nums">{when(now)}</span>, level {now.level}. No other alert in this queue names the same user or address.</>}
          </p>
          <button type="button" data-q-strip-open onClick={() => onOpen(cur)} className="desk-btn desk-btn-secondary focus-ring shrink-0 @[1040px]:hidden">Open {now.ref}</button>
        </div>
      )}
    </section>
  );
}

const dayOf = (t: number) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
