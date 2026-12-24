"use client";

import { useState } from "react";
import type { BarsChart, EvidenceChartData, TimelineChart } from "@/lib/soc";
import { clockAt, lanes, nearest, pointIn, secs, ticks, useWidth } from "./scale";

/**
 * A second view of facts that are already in a step's evidence (docs/upgrade/SPEC.md, contract 3), drawn on the dark
 * console surface. A timeline puts periods (bars) and moments (dots) on one clock; bars compare counts. It counts and
 * judges nothing: no total, no duration, no colour that means "bad". Every fact on it is also in words: a bar's label
 * and times stand over it, a dot's are read out on the line under the chart, and the raw rows are one switch away.
 */
export function EvidenceChart({ chart, label }: { chart: EvidenceChartData; /** What the evidence is called, for a screen reader. */ label?: string }) {
  return (
    <div role="group" data-chart={chart.kind} aria-label={`${label ?? "Evidence"}, as a chart`} className="font-sans text-[color:var(--stage-text)]">
      {chart.kind === "bars" ? <Bars c={chart} /> : <Timeline c={chart} />}
    </div>
  );
}

const dim = "text-[color:var(--stage-muted)]";
const num = (n: number) => n.toLocaleString("en-GB");

function Bars({ c }: { c: BarsChart }) {
  const max = Math.max(...c.bars.map((b) => b.value), 0) || 1;
  return (
    <>
      <ul className="m-0 grid list-none gap-2 p-0">
        {c.bars.map((b, i) => (
          <li key={i} className="grid grid-cols-[minmax(64px,34%)_minmax(0,1fr)] items-center gap-x-3 text-[13px] leading-[1.4]">
            <span className="[overflow-wrap:anywhere]">{b.label}</span>
            <span className="flex min-w-0 items-center gap-2 border-l border-[var(--stage-edge)]">
              <span aria-hidden className="h-3.5 min-w-px rounded-r bg-sky-300" style={{ width: `calc((100% - 72px) * ${Math.max(0, b.value) / max})` }} />
              <span className="font-mono tabular-nums text-white">{num(b.value)}</span>
            </span>
          </li>
        ))}
      </ul>
      {c.unit && <p className={`m-0 mt-2.5 text-[12px] ${dim}`}>Each bar is a number of {c.unit}.</p>}
    </>
  );
}

const LANE = 22, R = 6.5;
type Hot = { k: "row" | "mark"; i: number } | null;

function Timeline({ c }: { c: TimelineChart }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  // What the pointer is on wins while it is there; then what was last chosen or holds the keyboard.
  const [hover, setHover] = useState<Hot>(null);
  const [held, setHeld] = useState<Hot>(null);
  const hot = hover ?? held;
  const from = secs(c.from), to = Math.max(from + 1, secs(c.to));
  const pad = R + 3; // a dot at either end is drawn whole
  const x = (t: number) => pad + ((Math.min(to, Math.max(from, t)) - from) / (to - from)) * (w - 2 * pad);
  const rule = ticks(from, to, w - 2 * pad, 72);
  const rows = c.rows ?? [];
  const marks = [...(c.marks?.items ?? [])].sort((a, b) => secs(a.at) - secs(b.at));
  const lane = lanes(marks.map((m) => x(secs(m.at))), R * 2 + 3);
  const pts = marks.map((m, i) => ({ x: x(secs(m.at)), y: LANE / 2 + lane[i] * LANE }));
  const high = Math.max(1, ...lane.map((l) => l + 1)) * LANE;
  const unit = c.unit ? ` ${c.unit}` : "";
  const solid = c.marks?.solidMeans ?? c.solidMeans, hollow = c.marks?.hollowMeans ?? c.hollowMeans;
  const said = (m: (typeof marks)[number]) => [m.label, m.note, m.hollow ? hollow : solid].filter(Boolean).join(", ");
  const same = (h: Hot, k: "row" | "mark", i: number) => h?.k === k && h.i === i;
  const row = hot?.k === "row" ? rows[hot.i] : undefined, mark = hot?.k === "mark" ? marks[hot.i] : undefined;
  const find = (e: React.PointerEvent | React.MouseEvent, svg: Element, max: number) => nearest(pts, pointIn(e, svg, w, high), max);
  const focusDot = (svg: Element, i: number) => svg.querySelectorAll<SVGGElement>("[data-mark]")[i]?.focus({ preventScroll: true });
  const over = "relative w-fit max-w-full bg-[var(--stage)] pr-2"; // words keep the ground clear of the rules behind them

  return (
    <div onPointerLeave={() => setHover(null)}>
      <div ref={ref} className="relative">
        {/* The clock behind every row, and the period or the moment in hand carried across all of them. */}
        <svg aria-hidden width="100%" height="100%" className="absolute inset-0 overflow-visible">
          {rule.at.map((t) => <line key={t} x1={x(t)} x2={x(t)} y1="0" y2="100%" stroke="var(--stage-hair)" />)}
          {row && <rect x={x(secs(row.from))} width={Math.max(2, x(secs(row.to)) - x(secs(row.from)))} y="0" height="100%" fill="#9db6f3" fillOpacity="0.12" />}
          {mark && <line x1={x(secs(mark.at))} x2={x(secs(mark.at))} y1="0" y2="100%" stroke="var(--stage-text)" strokeOpacity="0.7" />}
        </svg>
        {rows.length > 0 && (
          <ul className="relative m-0 grid list-none gap-1.5 p-0">
            {rows.map((r, i) => {
              const a = x(secs(r.from)), b = x(secs(r.to));
              return (
                <li key={i}>
                  <button type="button" data-row aria-pressed={same(held, "row", i)} onClick={() => setHeld(same(held, "row", i) ? null : { k: "row", i })} onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover({ k: "row", i }); }}
                    className="focus-ring-stage block w-full cursor-pointer rounded py-1 text-left">
                    <span className={`${over} flex flex-wrap items-baseline gap-x-2 text-[13px] leading-[1.45]`}>
                      <span className="font-medium text-white">{r.label}</span>
                      {r.note && <span>{r.note}</span>}
                      <span className={`font-mono text-[12px] tabular-nums ${dim}`}>{r.from} to {r.to}</span>
                    </span>
                    <svg aria-hidden width="100%" height="14" className="mt-1 block overflow-visible"><rect x={a} y="1" width={Math.max(3, b - a)} height="12" rx="3" fill={same(hot, "row", i) ? "#c6d5f9" : "#9db6f3"} /></svg>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {marks.length > 0 && (
          <div className={`relative ${rows.length ? "mt-3" : ""}`}>
            <p className={`${over} m-0 mb-1 text-[13px] font-medium leading-[1.45] text-white`}>{c.marks!.label}</p>
            <svg width="100%" height={high} role="group" aria-label={`${c.marks!.label}, ${marks.length}. The arrow keys move from one to the next.`} className="block touch-manipulation overflow-visible"
              onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const i = find(e, e.currentTarget, 30); setHover(i < 0 ? null : { k: "mark", i }); }}
              onClick={(e) => { const i = find(e, e.currentTarget, 40); if (i >= 0) focusDot(e.currentTarget, i); }}
              onKeyDown={(e) => {
                const at = held?.k === "mark" ? held.i : 0;
                const n = e.key === "ArrowRight" || e.key === "ArrowDown" ? at + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? marks.length - 1 : -1;
                if (!marks[n]) return;
                e.preventDefault(); setHover(null); focusDot(e.currentTarget, n);
              }}>
              {marks.map((m, i) => (
                <g key={i} data-mark role="img" aria-label={`${m.at}${unit}, ${said(m)}`} tabIndex={i === (held?.k === "mark" ? held.i : 0) ? 0 : -1} onFocus={() => setHeld({ k: "mark", i })} className="group cursor-pointer outline-none">
                  {/* The dark ring keeps two neighbours apart; the light one is the dot in hand. */}
                  <circle cx={pts[i].x} cy={pts[i].y} r={R + 2} fill="var(--stage)" />
                  <circle cx={pts[i].x} cy={pts[i].y} r={m.hollow ? R - 1 : R} fill={m.hollow ? "var(--stage)" : "#ffffff"} stroke="#ffffff" strokeWidth={m.hollow ? 2 : 0} />
                  <circle cx={pts[i].x} cy={pts[i].y} r={R + 3.5} fill="none" stroke="#9db6f3" strokeWidth="2" className={same(hot, "mark", i) ? "" : "opacity-0 group-focus-visible:opacity-100"} />
                </g>
              ))}
            </svg>
            {(solid || hollow) && (
              <p className={`${over} m-0 mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[12px] leading-[1.5] ${dim}`}>
                {solid && <span className="inline-flex items-center gap-1.5"><svg aria-hidden width="10" height="10" className="shrink-0"><circle cx="5" cy="5" r="4.5" fill="#ffffff" /></svg>Filled: {solid}</span>}
                {hollow && <span className="inline-flex items-center gap-1.5"><svg aria-hidden width="10" height="10" className="shrink-0"><circle cx="5" cy="5" r="3.75" fill="none" stroke="#ffffff" strokeWidth="1.5" /></svg>Hollow: {hollow}</span>}
              </p>
            )}
          </div>
        )}
        <svg aria-hidden width="100%" height="20" className={`relative mt-1.5 block overflow-visible font-mono text-[12px] tabular-nums ${dim}`}>
          {rule.at.map((t) => <text key={t} x={x(t)} y="15" textAnchor={x(t) < 24 ? "start" : x(t) > w - 24 ? "end" : "middle"} fill="currentColor">{clockAt(t, rule.step < 60)}</text>)}
        </svg>
      </div>
      {/* Two lines are kept for the words, so reading one dot after another never moves the page. */}
      <p data-chart-read className={`m-0 mt-2 min-h-[40px] border-t border-[var(--stage-hair)] pt-2 text-[13px] leading-[1.45] [overflow-wrap:anywhere] ${hot ? "text-white" : dim}`}>
        {mark ? <><span className="font-mono tabular-nums">{mark.at}</span>{unit}: {said(mark)}</>
          : row ? <>{row.label}: <span className="font-mono tabular-nums">{row.from}</span> to <span className="font-mono tabular-nums">{row.to}</span>{unit}{row.note ? `, ${row.note}` : ""}</>
          : <>{c.unit ? `Times are ${c.unit}. ` : ""}Choose a {[rows.length && "bar", marks.length && "dot"].filter(Boolean).join(" or a ")} to line it up with the rest.</>}
      </p>
    </div>
  );
}
