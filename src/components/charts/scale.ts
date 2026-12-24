import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * The arithmetic the charts share: times to seconds, seconds to pixels, dots that would sit on each other moved apart,
 * and the dot nearest the pointer. Every chart is drawn in its own measured pixels, so a label is never scaled.
 */

/** "05:12" or "05:12:30" as seconds since midnight. */
export const secs = (t: string) => { const [h = 0, m = 0, s = 0] = t.split(":").map(Number); return h * 3600 + m * 60 + s; };
const two = (n: number) => String(n).padStart(2, "0");
/** Seconds since midnight (or since 1970, UTC) as the clock shows them. */
export const clockAt = (s: number, withSeconds = false) => (s === 86400 ? "24:00" : `${two(Math.floor((s % 86400) / 3600))}:${two(Math.floor((s % 3600) / 60))}${withSeconds ? `:${two(Math.floor(s % 60))}` : ""}`);

const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 14400, 21600, 43200, 86400];
/** The round times to rule between `from` and `to` when a label needs `room` pixels of a chart `w` pixels wide. */
export function ticks(from: number, to: number, w: number, room: number): { at: number[]; step: number } {
  const span = Math.max(1, to - from);
  const step = STEPS.find((s) => (s / span) * w >= (s < 60 ? room * 1.4 : room)) ?? 86400;
  const at: number[] = [];
  for (let t = Math.ceil(from / step) * step; t <= to; t += step) at.push(t);
  return { at, step };
}

/**
 * Sorted positions moved the least that leaves `gap` between neighbours, kept between `lo` and `hi`. A dot is moved by
 * a few pixels, never past another; the exact time is always in its words. The gap shrinks when they cannot all fit.
 */
export function spread(xs: number[], gap: number, lo: number, hi: number): number[] {
  const g = xs.length > 1 ? Math.min(gap, (hi - lo) / (xs.length - 1)) : 0;
  const groups: { sum: number; n: number }[] = []; // each is a run of touching dots, kept centred on where they belong
  const start = (r: { sum: number; n: number }) => Math.min(hi - g * (r.n - 1), Math.max(lo, r.sum / r.n - (g * (r.n - 1)) / 2));
  for (const x of xs) {
    groups.push({ sum: x, n: 1 });
    while (groups.length > 1) {
      const b = groups[groups.length - 1], a = groups[groups.length - 2];
      if (start(b) - (start(a) + g * (a.n - 1)) >= g - 1e-6) break;
      groups.splice(-2, 2, { sum: a.sum + b.sum, n: a.n + b.n });
    }
  }
  return groups.flatMap((r) => Array.from({ length: r.n }, (_, i) => start(r) + i * g));
}

/** Dots on one line that would touch are set on lanes under each other, each at its true time. The lane of every x, in order. */
export function lanes(xs: number[], gap: number): number[] {
  const last: number[] = [];
  return xs.map((x) => { let l = last.findIndex((p) => x - p >= gap); if (l < 0) l = last.length; last[l] = x; return l; });
}

/** The point nearest `[x, y]`, or -1 when none is within `max`: the pointer has to be closest to a dot, not on it. */
export function nearest(pts: { x: number; y: number }[], [x, y]: [number, number], max: number): number {
  let best = -1, d = max;
  pts.forEach((p, i) => { const q = Math.hypot(p.x - x, p.y - y); if (q <= d) { d = q; best = i; } });
  return best;
}
/** Where a pointer is in a chart's own pixels, whatever zoom the page is drawn at. */
export function pointIn(e: { clientX: number; clientY: number }, el: Element, w: number, h: number): [number, number] {
  const r = el.getBoundingClientRect();
  return [((e.clientX - r.left) / Math.max(1, r.width)) * w, ((e.clientY - r.top) / Math.max(1, r.height)) * h];
}

/** The element's width in the page's own pixels, kept current. The first value is only there until the first measure, before paint. */
export function useWidth<T extends HTMLElement>(first = 480): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(first);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { if (el.clientWidth) setW(el.clientWidth); }); // 0 = hidden: keep the last width
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

// ponytail: no test runner here, so a runnable check (as lib/api.ts): from web/, `node --experimental-strip-types -e "import('./src/components/charts/scale.ts').then((m) => m.demo())"`.
export function demo(): void {
  const eq = (a: unknown, b: unknown, what: string) => console.assert(JSON.stringify(a) === JSON.stringify(b), what, a);
  eq([secs("05:12"), secs("10:00:02"), clockAt(18720), clockAt(36002, true), clockAt(86400)], [18720, 36002, "05:12", "10:00:02", "24:00"], "clock");
  eq(ticks(0, secs("06:15"), 800, 72).at.map((t) => clockAt(t)), ["00:00", "01:00", "02:00", "03:00", "04:00", "05:00", "06:00"], "hours on a wide chart");
  eq(ticks(0, secs("06:15"), 300, 72).step, 7200, "every second hour on a narrow one");
  eq(ticks(5, 6, 300, 64).at.length > 0, true, "a one second chart still has a tick");
  eq(spread([10, 100], 10, 0, 200), [10, 100], "dots apart stay where they are");
  eq(spread([50, 50, 50], 10, 0, 200), [40, 50, 60], "the same time is fanned out");
  eq(spread([0, 1], 10, 0, 200), [0, 10], "never past the edge");
  const many = spread(Array.from({ length: 40 }, () => 199), 10, 0, 200);
  console.assert(many[0] > -0.001 && many[39] <= 200.001 && many.every((x, i) => !i || x > many[i - 1]), "forty at one time still fit, in order");
  eq(lanes([0, 5, 30, 33, 36], 14), [0, 1, 0, 1, 2], "lanes");
  eq([nearest([{ x: 0, y: 0 }, { x: 10, y: 0 }], [7, 0], 20), nearest([{ x: 0, y: 0 }], [70, 0], 20)], [1, -1], "nearest");
  console.info("charts demo: ran");
}
