"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { PreparedFor } from "./prepared-for";

/**
 * A floating, non-modal window: dragged by its title bar, resized from its bottom-right corner, closed with × or
 * Escape. The step under it stays usable, so the learner can park an alert or a log beside the answer sheet.
 *
 * Dragging is done here because the app is scaled with CSS `zoom` (globals.css): pointer moves are in real pixels and
 * the window moves in zoomed ones, so they are divided by the zoom. A grip of the title bar always stays on screen.
 * Without a mouse: the move button takes the arrow keys.
 *
 * ponytail: resize is the browser's own (`resize: both`), so it has no keyboard handle; add one if a keyboard user
 * needs a bigger window. A new window cascades from the top left and wraps, and moves off the window or the control that opened it; beside an open step its opening width is capped so
 * it does not cover the step panel, and it opens below the evidence tabs and "Open in a window" so both stay in reach
 * (`beside`). On a phone there is no room for a cascade: every window opens the width of the screen, so its close
 * button is always on it. Positions are not remembered.
 */
const GRIP = 96;
const STEP = 24;

export function FloatWindow({ title, app, eyebrow, onClose, children, index = 0, front, onFront, width = 600, height = 480, side = "left", beside, cover }: { title: string; /** The application the window belongs to: its name and icon, as the dock shows them. None: the window is its own (the SIEM, Step help). */ app?: { label: string; icon: string }; eyebrow?: string; onClose: () => void; children: ReactNode; /** Its place in the stack, so new windows cascade. */ index?: number; /** Drawn over the other windows. */ front?: boolean; /** Touched or focused: asks to be on top. */ onFront?: () => void; /** Its opening width and height, capped at the screen. */ width?: number; /** "auto": as tall as what it holds, up to the screen. */ height?: number | "auto"; /** The edge it opens at: help opens on the right, clear of the evidence. */ side?: "left" | "right"; /** A step is open: on a wide screen the window opens over the evidence, clear of the step panel on the right; "centre": the step has no evidence, so its panel is 640px in the middle and the window keeps to the strip left of it. */ beside?: boolean | "centre"; /** A window that needs the room: it opens over what opened it. */ cover?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  // Under the application's name: what is open in it.
  const open = [app && app.label !== title ? title : "", eyebrow].filter(Boolean).join(", ");
  // Where the window has been moved to, in the page's own (zoomed) pixels; null until moved.
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  // Decided once, as it opens. The step panel is 440px at the right edge from 981px up; a step with no evidence has a
  // 640px panel, at the right edge up to 1279px and centred from 1280px (step-modal.tsx).
  const [phone] = useState(() => matchMedia("(max-width: 639px)").matches);
  const [clear] = useState(() => !!beside && matchMedia("(min-width: 981px)").matches);
  const [mid] = useState(() => matchMedia("(min-width: 1280px)").matches);
  // The cascade wraps before the narrowest window (280px) would cross the step panel: four across beside evidence,
  // three in the strip beside a step that has none.
  const lap = index % (!clear ? 8 : beside === "centre" ? 3 : 4);
  const x0 = phone ? 8 : 20 + lap * 32;
  // ponytail: a phone has no sideways room, so each window drops 28px (three deep) and the one beneath keeps its title bar showing.
  const y0 = phone ? 56 + (index % 3) * 28 : clear && beside !== "centre" ? 196 + lap * 28 : 76 + lap * 32;
  // Where it opens. Moved once, before it is seen, when it would land on what opened it (below); `w` narrows it to fit beside that.
  const [{ x, y, w: fit }, setAt] = useState<{ x: number; y: number; w?: number }>({ x: x0, y: y0 });
  // What opened it: the window the keyboard or the pointer was in as this one mounted, or else the control itself.
  // Measured now, in the render that opens it: "Open in a window" is gone from the page by the time this one is in it.
  const [avoid] = useState(() => {
    const o = typeof document === "undefined" ? null : document.activeElement?.closest("[data-desk-modal] *, .float-win *, [data-desk-dock] *");
    const win = o?.closest(".float-win");
    return o ? { rect: (win ?? o).getBoundingClientRect(), win: !!win } : null;
  });
  const room = beside !== "centre" ? `100vw / var(--app-zoom) - ${440 + x + 12}px` : mid ? `50vw / var(--app-zoom) - ${320 + x + 12}px` : `100vw / var(--app-zoom) - ${640 + x + 12}px`;
  const cap = clear ? `, max(280px, calc(${room}))` : "";

  // A new window never lands on the thing that opened it: the window it was opened from, or the control in the step.
  // It goes to the right (narrower if that is what fits), else below, else to the left. Never onto the step panel.
  // ponytail: when none has room (an 820px queue on a 1024px screen) a window opened from a window takes the bottom
  // right corner, which covers least; one opened from the step stays where the cascade put it.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || phone || !avoid || cover) return;
    // Its own box is read from the layout, not the screen: it is still scaled down by its opening transition here.
    const zoom = +getComputedStyle(el).getPropertyValue("--app-zoom") || 1;
    const box = (r: DOMRect) => ({ l: r.left / zoom, t: r.top / zoom, r: r.right / zoom, b: r.bottom / zoom });
    const w = el.offsetWidth, me = { l: el.offsetLeft, t: el.offsetTop, r: el.offsetLeft + w, b: el.offsetTop + el.offsetHeight }, a = box(avoid.rect);
    if (a.r <= me.l || a.l >= me.r || a.b <= me.t || a.t >= me.b) return; // clear of it already
    const panel = clear ? document.querySelector("[data-step-panel]")?.getBoundingClientRect() : null;
    const right = (panel?.width ? box(panel).l : window.innerWidth / zoom) - 12;
    const foot = window.innerHeight / zoom - 84;
    const gap = right - a.r - 12;
    const to = gap >= w ? { x: a.r + 12, y: me.t }
      : gap >= 360 ? { x: a.r + 12, y: me.t, w: gap }
        : a.b + 8 + lap * 28 + 200 <= foot ? { x: me.l, y: a.b + 8 + lap * 28 }
          : a.l - 12 - w >= 8 ? { x: a.l - 12 - w, y: me.t }
            : avoid.win ? { x: Math.max(8, right - w), y: Math.max(me.t, foot - 200) } : null;
    if (to) setAt(to);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, as it opens

  // Opened from the keyboard, the button that opened it is gone: the window takes the focus.
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);

  // Escape closes the top-most window: the last one in the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const all = document.querySelectorAll(".float-win");
      if (all[all.length - 1] === ref.current) { e.preventDefault(); onClose(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  /** Keeps a grip of the title bar on screen. */
  const place = (x: number, y: number) => {
    const el = ref.current;
    if (!el) return;
    const zoom = el.getBoundingClientRect().width / el.offsetWidth || 1;
    setPos({ x: Math.min(Math.max(x, GRIP - el.offsetWidth), window.innerWidth / zoom - GRIP), y: Math.min(Math.max(y, 0), window.innerHeight / zoom - 44) });
  };

  const startDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el || e.button !== 0) return;
    e.preventDefault();
    const zoom = el.getBoundingClientRect().width / el.offsetWidth || 1;
    const from = { px: e.clientX, py: e.clientY, x: el.offsetLeft, y: el.offsetTop };
    const header = e.currentTarget;
    header.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => place(from.x + (ev.clientX - from.px) / zoom, from.y + (ev.clientY - from.py) / zoom);
    const end = () => {
      header.removeEventListener("pointermove", move);
      header.removeEventListener("pointerup", end);
      header.removeEventListener("pointercancel", end);
    };
    header.addEventListener("pointermove", move);
    header.addEventListener("pointerup", end);
    header.addEventListener("pointercancel", end);
  };

  const nudge = (e: ReactKeyboardEvent) => {
    const d = ({ ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] } as Record<string, [number, number]>)[e.key];
    const el = ref.current;
    if (!d || !el) return;
    e.preventDefault();
    place(el.offsetLeft + d[0], el.offsetTop + d[1]);
  };

  return (
    <section
      ref={ref}
      role="dialog"
      aria-label={title}
      tabIndex={-1}
      onPointerDownCapture={onFront}
      onFocusCapture={onFront}
      style={{
        top: pos ? pos.y : y,
        left: pos ? pos.x : side === "right" && !clear && !phone && x === x0 ? `max(12px, calc(100vw / var(--app-zoom) - ${width + 24 + lap * 32}px))` : x,
        width: phone ? "calc(100vw / var(--app-zoom) - 16px)" : `min(${fit ?? width}px, calc(100vw / var(--app-zoom) - 24px)${cap})`,
        // It ends above the dock wherever it starts.
        height: height === "auto" ? undefined : `min(${height}px, calc(100dvh / var(--app-zoom) - ${y + 84}px))`,
        maxHeight: `calc(100dvh / var(--app-zoom) - ${y + 84}px)`,
        zIndex: front ? 2 : 1,
      }}
      className="float-win desk-pop pointer-events-auto absolute flex min-h-[160px] min-w-[280px] max-w-[calc(100vw/var(--app-zoom)-16px)] resize flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)] outline-none"
    >
      <header onPointerDown={startDrag} className="flex min-h-11 shrink-0 cursor-grab touch-none select-none items-center border-b border-slate-200 pr-1 active:cursor-grabbing">
        <span data-app-icon aria-hidden className="ml-2.5 grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[var(--stage-active)] text-white">
          {/* A window with no application of its own that is not Step help is the SIEM (lab-step.tsx). */}
          <Icon name={app?.icon ?? (title === "Step help" ? "help" : "search")} size={15} strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1 py-1.5 pl-2.5 pr-2">
          <h2 className="m-0 truncate text-[14px] font-semibold text-slate-900">{app?.label ?? title}</h2>
          {open && <p title={open} className="m-0 truncate text-[12px] leading-[1.35] text-slate-500 max-sm:line-clamp-2 max-sm:whitespace-normal">{open}</p>}
        </div>
        <button type="button" onPointerDown={(e) => e.stopPropagation()} onKeyDown={nudge} aria-label={`Move ${title}. Use the arrow keys.`} title="Drag the title bar, or focus this and use the arrow keys"
          className="focus-ring grid h-9 w-9 shrink-0 cursor-grab place-items-center rounded-md text-slate-500 hover:text-slate-900 max-sm:h-11 max-sm:w-11">
          <Icon name="move" size={14} />
        </button>
        <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={onClose} aria-label={`Close ${title}`}
          className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-700 transition-colors duration-150 hover:bg-slate-100 max-sm:h-11 max-sm:w-11">
          <Icon name="x" size={16} />
        </button>
      </header>
      <div className="desk-scroll min-h-0 flex-1 overflow-auto">{children}</div>
      <PreparedFor />
    </section>
  );
}
