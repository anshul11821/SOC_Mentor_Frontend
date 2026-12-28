"use client";

import { Fragment, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { GEntry, GPart } from "@/lib/glossary";
import { useDesk } from "./desk-context";

/** The app is drawn with CSS `zoom` (globals.css): a measured pixel is divided by it before it becomes a style. */
const appZoom = () => Number(getComputedStyle(document.documentElement).zoom) || 1;

/**
 * A SOC term with its definition (GRC Mentor's GlossTip): hover or keyboard focus shows it, a tap toggles it, Escape
 * or a tap elsewhere closes it. A span, not a button, so it can sit inside any text.
 */
function GlossTip({ entry, children }: { entry: GEntry; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<{ left: number; top?: number; bottom?: number; w: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = useId();

  const show = () => {
    clearTimeout(timer.current);
    const r = ref.current?.getBoundingClientRect();
    if (r) {
      const z = appZoom(), vw = window.innerWidth / z, vh = window.innerHeight / z;
      const w = Math.min(320, vw - 24);
      const left = Math.max(12, Math.min(r.left / z, vw - w - 12));
      setBox(r.bottom / z > vh * 0.6 ? { left, bottom: vh - r.top / z + 6, w } : { left, top: r.bottom / z + 6, w });
    }
    setOpen(true);
  };
  const hide = (ms = 0) => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(false), ms); };

  useEffect(() => {
    if (!open) return;
    // Capture, and marked handled: this Escape closes the definition and not the window or the step under it.
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); setOpen(false); ref.current?.focus(); } };
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!ref.current?.contains(t) && !pop.current?.contains(t)) setOpen(false); };
    document.addEventListener("keydown", key, true);
    document.addEventListener("pointerdown", away);
    return () => { document.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", away); };
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const toggle = () => (open ? setOpen(false) : show());
  return (
    <>
      <span
        ref={ref}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        data-gloss={entry.id}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") { clearTimeout(timer.current); timer.current = setTimeout(show, 150); } }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") hide(150); }}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) show(); }}
        onBlur={(e) => { if (!pop.current?.contains(e.relatedTarget as Node)) hide(100); }}
        onClick={(e) => { e.stopPropagation(); e.preventDefault(); toggle(); }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); toggle(); } }}
        className="focus-ring cursor-help rounded-[2px] underline decoration-slate-400 decoration-dotted underline-offset-[3px] hover:decoration-sky-700"
      >
        {children}
      </span>
      {open && box && createPortal(
        <div
          ref={pop}
          id={id}
          role="tooltip"
          onPointerEnter={() => clearTimeout(timer.current)}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") hide(150); }}
          style={{ position: "fixed", left: box.left, top: box.top, bottom: box.bottom, width: box.w, zIndex: 10000 }}
          className="desk-fade rounded-lg border border-slate-200 bg-white p-3 text-left font-sans text-[13px] font-normal normal-case leading-[1.5] tracking-normal text-slate-900 shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)]"
        >
          <p className="font-semibold">{entry.name}</p>
          <p className="mt-1 text-slate-700">{entry.def}</p>
          <p className="mt-1.5 text-[12px] text-slate-500">All terms: Runbooks › Glossary</p>
        </div>,
        document.body,
      )}
    </>
  );
}

/** Plain text with its SOC terms made hoverable. With no glossary loaded it is the text and nothing else. */
export function GlossText({ text }: { text: string }) {
  const { gloss } = useDesk();
  const parts = useMemo(() => gloss(text), [gloss, text]);
  return <Glossed parts={parts} />;
}

/** Text already cut into runs and terms, each term with its definition. */
export function Glossed({ parts }: { parts: GPart[] }) {
  return <>{parts.map((p, i) => (p.entry ? <GlossTip key={i} entry={p.entry}>{p.text}</GlossTip> : <Fragment key={i}>{p.text}</Fragment>))}</>;
}

/** Learn › Glossary: every term, searchable. */
export function GlossaryPage() {
  const { glossary } = useDesk();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const all = useMemo(() => [...glossary].sort((a, b) => a.name.localeCompare(b.name)), [glossary]);
  const shown = all.filter((e) => !needle || [e.name, e.def, ...(e.forms ?? [])].some((s) => s.toLowerCase().includes(needle)));
  return (
    <div className="bg-white p-4">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a term, for example IOC or beacon" aria-label="Search the glossary" autoComplete="off"
        className="desk-input focus-ring h-10 w-full rounded-md border border-slate-300 px-3 text-[14px] max-sm:h-11" />
      <p className="my-3 text-[12px] text-slate-500" aria-live="polite">{shown.length} of {all.length} terms. In our own words, not quoted from a standard.</p>
      {shown.length > 0 ? (
        <dl className="m-0 divide-y divide-slate-200 border-y border-slate-200">
          {shown.map((e) => (
            <div key={e.id} className="py-2.5">
              <dt className="text-[14px] font-semibold text-slate-900">{e.name}</dt>
              <dd className="m-0 mt-0.5 text-[14px] leading-[1.55] text-slate-700">{e.def}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-[14px] text-slate-600">Nothing matches &ldquo;{q}&rdquo;. Try a shorter word.</p>
      )}
    </div>
  );
}
