"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { animate } from "framer-motion";

/**
 * The desk's one way of lighting a part of itself (GRC Mentor's guided tour, cut to what two callers need): a dim over
 * its parent with a hole around the target, and whatever card the caller puts in it. The dim is one sheet with the hole
 * cut in it. The dim is only looked at: it takes no click, so the evidence and everything else stay usable while a card
 * is up. With no target the dim is whole. A caller may name a card of its own the hole must stay clear of (`avoid`) and one element for a pointer mark
 * (`point`). Used by "Show me how" (over the step window) and the first-visit tour (over the desk).
 *
 * There is one light and one pointer, and they travel: when `move` changes the hole glides and reshapes to the new target
 * and the pointer goes to its own, then presses once. A scroll or a resize is followed at once, with no glide.
 *
 * ponytail: the hole is re-measured on scroll, on resize and four times a second, not by observing the target. That
 * keeps it glued through layout shifts nobody announces (a tab changing, a row opening); move to a ResizeObserver per
 * target if the timer ever shows in a profile.
 */
const PAD = 6;
/** One change of card, all of it: the light, the card and the pointer (ms). */
export const GLIDE = 300;

export interface Glider {
  /** `ms` 0: it is there at once. `kick`: added on the way and gone at the end (a card's swing). `from`: what to change in what is on screen before setting off. */
  to: (v: number[], ms: number, o?: { kick?: number[]; from?: (now: number[]) => number[] }) => void;
  moving: () => boolean; stop: () => void;
}
/**
 * Draws a set of numbers on their way to where they belong. What is drawn is always the target plus what is left of the
 * distance, so a target that moves under it (a scroll) is followed with no lag, and a new move sets off from what is on
 * screen: pressing Next quickly never queues, jumps or starts over. With reduced motion everything is there at once.
 * The curve is gentler at the start than the desk's own: the eye has to be able to follow it across the screen.
 */
export function glider(draw: (now: number[], to: number[], still: boolean) => void): Glider {
  let to: number[] = [], now: number[] | null = null, from: number[] = [], gap: number[] | null = null, kick: number[] = [], p = 1;
  let run: { stop: () => void } | null = null;
  const at = () => { now = gap ? to.map((x, i) => x + gap![i] * (1 - p) + (kick[i] ?? 0) * Math.sin(Math.PI * p)) : from; draw(now, to, false); };
  const rest = () => { run?.stop(); run = null; now = to; draw(to, to, true); };
  return {
    to(v, ms, o) {
      const same = !!now && v.every((x, i) => x === to[i]);
      to = v;
      if (same && !o && !run) return;
      if ((!now && !o?.from) || matchMedia("(prefers-reduced-motion: reduce)").matches) return rest();
      if (!ms || (same && !o)) return run ? at() : rest();
      // Not set off yet (the same change, measured again now that the card has its place): only the target is new.
      if (run && !gap && !o) return at();
      from = o?.from?.(now ?? v) ?? now ?? v; kick = o?.kick ?? []; gap = null; p = 0;
      run?.stop();
      run = animate(0, 1, { duration: ms / 1000, ease: [0.32, 0.72, 0, 1], onUpdate: (x) => { gap ??= from.map((f, i) => f - to[i]); p = x; at(); }, onComplete: rest });
      at();
    },
    moving: () => !!run,
    stop: () => { run?.stop(); run = null; },
  };
}
/** The dim with a rounded hole in it. */
const cut = (t: number, l: number, w: number, h: number) => {
  const r = Math.max(0, Math.min(8, w / 2, h / 2)), a = `A${r} ${r} 0 0 1 `;
  return `path(evenodd, "M-9 -9H9999V9999H-9ZM${l + r} ${t}H${l + w - r}${a}${l + w} ${t + r}V${t + h - r}${a}${l + w - r} ${t + h}H${l + r}${a}${l} ${t + h - r}V${t + r}${a}${l + r} ${t}Z")`;
};
interface Rect { top: number; left: number; right: number; bottom: number }

/** `b` with `a` cut out of it: the largest of the four strips of `b` beside `a`. Null when nothing worth lighting is left. */
export function cutOut(b: Rect, a: Rect | null): Rect | null {
  if (!a || a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom) return b;
  const parts: Rect[] = [{ ...b, right: a.left }, { ...b, left: a.right }, { ...b, bottom: a.top }, { ...b, top: a.bottom }];
  const area = (r: Rect) => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
  const best = parts.reduce((x, y) => (area(y) > area(x) ? y : x));
  return best.right - best.left >= 24 && best.bottom - best.top >= 24 ? best : null;
}

export function Spotlight({ getEls, dep, move = dep, breathe = false, name, avoid, point, className = "", children }: {
  /** What to light, read each time it is measured. Several are lit as one box. None: a plain dim. */ getEls: () => (HTMLElement | null | undefined)[];
  /** A card of the caller's that the hole must not run under: the hole is cut back to the part beside it. */ avoid?: () => HTMLElement | null | undefined;
  /** What the pointer mark points at: a field or a question, never an answer. None: no mark. */ point?: () => HTMLElement | null | undefined;
  /** A change here re-measures at once. */ dep: string | number;
  /** A change here is a new card or a new target: the light and the pointer travel to it. */ move?: string | number;
  /** The card waits for a click on what is lit: the light breathes, three times. */ breathe?: boolean;
  /** The data attribute that names this dim to scripts and other surfaces (`data-tour`, `data-guide-scrim`). */ name: string; className?: string; children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), mark = useRef<HTMLDivElement>(null);
  const run = useRef<{ light: Glider; tip: Glider; measure: (ms: number) => void } | null>(null);
  const get = useRef({ getEls, avoid, point });
  useLayoutEffect(() => { get.current = { getEls, avoid, point }; });

  useLayoutEffect(() => {
    // The light: top, left, width, height, and how much of it there is. The pointer: left, top, its turn, and the same.
    const light = glider(([t, l, w, h, on]) => {
      dim.current!.style.clipPath = cut(t, l, w, h);
      Object.assign(ring.current!.style, { top: `${t}px`, left: `${l}px`, width: `${w}px`, height: `${h}px`, opacity: String(on) });
    });
    const tip = glider(([x, y, turn, on]) => Object.assign(mark.current!.style, { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, opacity: String(on) }));
    let box = [0, 0, 0, 0, 0], arrow = [0, 0, 0, 0];
    const measure = (ms: number) => {
      const host = root.current?.getBoundingClientRect();
      // The page is drawn with CSS zoom (globals.css): measured pixels are divided by it before they become a style.
      const z = Number(getComputedStyle(document.documentElement).zoom) || 1;
      const card = get.current.avoid?.()?.getBoundingClientRect();
      const gap = (r: DOMRect, by: number): Rect => ({ top: r.top - by, left: r.left - by, right: r.right + by, bottom: r.bottom + by });
      const rs = get.current.getEls().filter((e): e is HTMLElement => !!e && e.getClientRects().length > 0).map((e) => e.getBoundingClientRect());
      // The union of the targets, cut to the dim's own bounds and clear of the caller's card.
      const lit = host && rs.length ? cutOut({
        top: Math.max(host.top, Math.min(...rs.map((r) => r.top)) - PAD), left: Math.max(host.left, Math.min(...rs.map((r) => r.left)) - PAD),
        bottom: Math.min(host.bottom, Math.max(...rs.map((r) => r.bottom)) + PAD), right: Math.min(host.right, Math.max(...rs.map((r) => r.right)) + PAD),
      }, card ? gap(card, 8) : null) : null;
      // With nothing lit the hole closes where it was; the next one opens from the middle of its target.
      const [t0, l0, w0, h0, was] = box, has = !!host && !!lit && lit.right > lit.left && lit.bottom > lit.top;
      box = has ? [Math.round((lit.top - host.top) / z), Math.round((lit.left - host.left) / z), Math.round((lit.right - lit.left) / z), Math.round((lit.bottom - lit.top) / z), 1]
        : [Math.round(t0 + h0 / 2), Math.round(l0 + w0 / 2), 0, 0, 0];
      ring.current!.toggleAttribute("data-spot-hole", has);
      const [t1, l1, w1, h1] = box;
      light.to(box, ms, ms && has && !was ? { from: () => [t1 + h1 / 2, l1 + w1 / 2, 0, 0, 0] } : undefined);
      // The pointer: in the margin left of its target, at the first line. With no margin to stand in, above the first line,
      // pointing down at it, so its body is never on a word (a phone: the question runs the whole width). Under the
      // first line when there is no room above.
      const p = get.current.point?.();
      const pr = p && p.getClientRects().length > 0 ? p.getBoundingClientRect() : null;
      let t: number[] | null = null;
      if (host && pr) {
        const flip = pr.left - host.left >= 34 * z, above = !flip && pr.top - host.top >= 36 * z;
        const x = flip ? pr.left - 3 * z : pr.left + Math.min(pr.width / 2, 18 * z), y = flip ? pr.top + Math.min(pr.height / 2, 12 * z) : above ? pr.top - 2 * z : pr.top + Math.min(pr.height, 22 * z);
        const under = card && x > card.left - 8 * z && x < card.right + 8 * z && y > card.top - 30 * z && y < card.bottom + 8 * z;
        if (!under && x >= host.left && x <= host.right && y >= host.top && y <= host.bottom - 24 * z) t = [Math.round((x - host.left) / z), Math.round((y - host.top) / z), flip ? 90 : above ? 180 : 0, 1];
        // Its target is behind the card (a phone, the block's title under the sheet): it stands at the top of what is lit.
        else if (lit) t = [Math.round((lit.left + 20 * z - host.left) / z), Math.round((lit.top + 24 * z - host.top) / z), 0, 1];
      }
      // With nothing to point at it fades where it stands. From nothing it comes in along the way it points.
      const seen = !!arrow[3], [ax, ay, turn] = t ?? arrow;
      arrow = t ?? [arrow[0], arrow[1], arrow[2], 0];
      mark.current!.toggleAttribute("data-guide-pointer", !!t);
      tip.to(arrow, ms, ms && t && !seen ? { from: () => [ax + (turn ? -28 : 28), ay + (turn === 180 ? -28 : 28), turn, 0] } : undefined);
    };
    run.current = { light, tip, measure };
    const id = setInterval(() => measure(GLIDE), 250), stay = () => measure(0);
    window.addEventListener("resize", stay);
    document.addEventListener("scroll", stay, true);
    return () => { clearInterval(id); light.stop(); tip.stop(); window.removeEventListener("resize", stay); document.removeEventListener("scroll", stay, true); };
  }, []);
  useLayoutEffect(() => run.current?.measure(GLIDE), [move]);
  useLayoutEffect(() => run.current?.measure(0), [dep]);

  return (
    <div ref={root} {...{ [name]: "" }} className={`${avoid ? "" : "desk-fade"} pointer-events-none absolute inset-0 ${className}`}>
      {/* No pointer events of its own: the root has none. With a card that makes its own entrance (`avoid`) only the dim fades in. */}
      <div ref={dim} data-spot-dim aria-hidden className="desk-fade absolute inset-0 bg-[rgba(20,31,66,0.45)]" />
      <div ref={ring} aria-hidden className="absolute rounded-lg outline outline-2 outline-amber-500">
        {breathe && <span key={move} className="guide-breathe absolute -inset-0.5 rounded-[10px] outline outline-[6px] outline-amber-500/45" />}
      </div>
      {/* The pointer mark: its tip is at (0, 0) of this box, it turns about its tip, and clicks pass through it. */}
      <div ref={mark} aria-hidden className="pointer-events-none absolute left-0 top-0 z-[5] h-0 w-0">
        <span key={`r${move}`} className="guide-ripple absolute -left-3.5 -top-3.5 h-7 w-7 rounded-full bg-amber-400/70" />
        <svg key={`p${move}`} width="30" height="30" viewBox="0 0 30 30" className="guide-press absolute -left-[3px] -top-[3px] drop-shadow-[0_2px_3px_rgba(20,31,66,0.45)]">
          <path d="M3 3l6.2 20.5 4.1-7.6 8.2 8.6 3-2.9-8.3-8.5 7.6-3.6z" fill="#d97706" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </div>
      {children}
    </div>
  );
}
