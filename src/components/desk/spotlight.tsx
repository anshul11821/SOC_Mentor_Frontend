"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * The desk's one way of lighting a part of itself (GRC Mentor's guided tour, cut to what two callers need): a dim over
 * its parent with a hole around the target, and whatever card the caller puts in it. The dim is four panes round the
 * hole, so a click on the dimmed part goes nowhere and a click in the hole reaches the target. With no target the dim
 * is whole. A caller may name a card of its own the hole must stay clear of (`avoid`) and one element for a pointer mark
 * (`point`). Used by "Show me how" (over the step window) and the first-visit tour (over the desk). The tour is read,
 * not worked, so it asks for a `sealed` hole: lit, and no click gets through it.
 *
 * ponytail: the hole is re-measured on scroll, on resize and four times a second, not by observing the target. That
 * keeps it glued through layout shifts nobody announces (a tab changing, a row opening); move to a ResizeObserver per
 * target if the timer ever shows in a profile.
 */
const PAD = 6;
interface Box { top: number; left: number; width: number; height: number }
interface Rect { top: number; left: number; right: number; bottom: number }

/** `b` with `a` cut out of it: the largest of the four strips of `b` beside `a`. Null when nothing worth lighting is left. */
export function cutOut(b: Rect, a: Rect | null): Rect | null {
  if (!a || a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom) return b;
  const parts: Rect[] = [{ ...b, right: a.left }, { ...b, left: a.right }, { ...b, bottom: a.top }, { ...b, top: a.bottom }];
  const area = (r: Rect) => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
  const best = parts.reduce((x, y) => (area(y) > area(x) ? y : x));
  return best.right - best.left >= 24 && best.bottom - best.top >= 24 ? best : null;
}

export function Spotlight({ getEls, dep, name, sealed, avoid, point, className = "", children }: {
  /** The hole takes no click: what it lights is shown, not used. */ sealed?: boolean;
  /** What to light, read each time it is measured. Several are lit as one box. None: a plain dim. */ getEls: () => (HTMLElement | null | undefined)[];
  /** A card of the caller's that the hole must not run under: the hole is cut back to the part beside it. */ avoid?: () => HTMLElement | null | undefined;
  /** What the pointer mark points at: a field or a question, never an answer. None: no mark. */ point?: () => HTMLElement | null | undefined;
  /** A change here re-measures at once. */ dep: unknown;
  /** The data attribute that names this dim to scripts and other surfaces (`data-tour`, `data-guide-scrim`). */ name: string; className?: string; children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [tip, setTip] = useState<{ left: number; top: number; flip: boolean; above?: boolean } | null>(null);
  const get = useRef({ getEls, avoid, point });
  useLayoutEffect(() => { get.current = { getEls, avoid, point }; });

  useLayoutEffect(() => {
    const measure = () => {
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
      const next = host && lit && lit.right > lit.left && lit.bottom > lit.top
        ? { top: Math.round((lit.top - host.top) / z), left: Math.round((lit.left - host.left) / z), width: Math.round((lit.right - lit.left) / z), height: Math.round((lit.bottom - lit.top) / z) } : null;
      setBox((old) => (old && next && old.top === next.top && old.left === next.left && old.width === next.width && old.height === next.height ? old : old === next ? old : next));
      // The pointer: in the margin left of its target, at the first line. With no margin to stand in, above the first line,
      // pointing down at it, so its body is never on a word (a phone: the question runs the whole width). Under the
      // first line when there is no room above.
      const p = get.current.point?.();
      const pr = p && p.getClientRects().length > 0 ? p.getBoundingClientRect() : null;
      let t: { left: number; top: number; flip: boolean; above?: boolean } | null = null;
      if (host && pr) {
        const flip = pr.left - host.left >= 34 * z, above = !flip && pr.top - host.top >= 36 * z;
        const x = flip ? pr.left - 3 * z : pr.left + Math.min(pr.width / 2, 18 * z), y = flip ? pr.top + Math.min(pr.height / 2, 12 * z) : above ? pr.top - 2 * z : pr.top + Math.min(pr.height, 22 * z);
        const under = card && x > card.left - 8 * z && x < card.right + 8 * z && y > card.top - 30 * z && y < card.bottom + 8 * z;
        if (!under && x >= host.left && x <= host.right && y >= host.top && y <= host.bottom - 24 * z) t = { left: Math.round((x - host.left) / z), top: Math.round((y - host.top) / z), flip, above };
        // Its target is behind the card (a phone, the block's title under the sheet): it stands at the top of what is lit.
        else if (lit) t = { left: Math.round((lit.left + 20 * z - host.left) / z), top: Math.round((lit.top + 24 * z - host.top) / z), flip: false };
      }
      setTip((old) => (old && t && old.left === t.left && old.top === t.top && old.flip === t.flip && old.above === t.above ? old : old === t ? old : t));
    };
    measure();
    const id = setInterval(measure, 250);
    window.addEventListener("resize", measure);
    document.addEventListener("scroll", measure, true);
    return () => { clearInterval(id); window.removeEventListener("resize", measure); document.removeEventListener("scroll", measure, true); };
  }, [dep]);

  const pane = "pointer-events-auto absolute bg-[rgba(20,31,66,0.45)]";
  return (
    <div ref={root} {...{ [name]: "" }} className={`desk-fade pointer-events-none absolute inset-0 ${className}`}>
      {box ? (
        <>
          <div className={pane} style={{ top: 0, left: 0, right: 0, height: box.top }} />
          <div className={pane} style={{ top: box.top + box.height, left: 0, right: 0, bottom: 0 }} />
          <div className={pane} style={{ top: box.top, left: 0, width: box.left, height: box.height }} />
          <div className={pane} style={{ top: box.top, left: box.left + box.width, right: 0, height: box.height }} />
          <div data-spot-hole aria-hidden className={`absolute rounded-lg outline outline-2 outline-amber-500 ${sealed ? "pointer-events-auto" : ""}`} style={box} />
        </>
      ) : <div className={`${pane} inset-0`} />}
      {tip && (
        // The pointer mark: its tip is at (0, 0) of this box, and clicks pass through it.
        <div data-guide-pointer aria-hidden className="pointer-events-none absolute z-[5]" style={{ left: tip.left, top: tip.top }}>
          <span className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full bg-amber-400/60 motion-safe:animate-ping" />
          <svg width="30" height="30" viewBox="0 0 30 30" className="absolute drop-shadow-[0_2px_3px_rgba(20,31,66,0.45)]" style={tip.flip ? { right: -2, top: -3, transform: "scaleX(-1)" } : tip.above ? { left: -27, top: -27, transform: "rotate(180deg)" } : { left: -3, top: -3 }}>
            <path d="M3 3l6.2 20.5 4.1-7.6 8.2 8.6 3-2.9-8.3-8.5 7.6-3.6z" fill="#d97706" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </div>
      )}
      {children}
    </div>
  );
}
