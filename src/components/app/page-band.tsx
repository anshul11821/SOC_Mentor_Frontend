"use client";

import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import { useTilt } from "@/components/app/tilt-stage";
import s from "./page-band.module.css";

// The head of every inside page (docs/site-redesign/PAGES_DEPTH.md): the title, one line, the page's own figures and its
// one action on the cobalt band the desk uses, with ONE object standing in it that belongs to that page. The object is
// drawn from the learner's real data and hidden from readers: everything it shows is also said in words beside it.

export function PageBand({ title, children, facts, action, object }: { title: string; /** One or two plain lines. */ children?: ReactNode; facts?: ReactNode; action?: ReactNode; object?: ReactNode }) {
  const tilt = useTilt(6);
  return (
    <header {...tilt.on} data-page-band data-block className="stage @container relative overflow-hidden rounded-xl print:hidden">
      <div aria-hidden className="stage-grid pointer-events-none absolute inset-0" />
      <div className="relative flex items-stretch gap-10 px-5 py-6 sm:px-8 sm:py-7">
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="font-display m-0 text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] text-white sm:text-[34px]" style={{ textWrap: "balance" }}>{title}</h1>
          {children && <div className="mt-2.5 max-w-[68ch] text-[14px] leading-[1.6] text-[var(--stage-dim)] sm:text-[15px] [&_a]:text-white [&_a]:underline [&_a]:underline-offset-2 [&_p]:m-0" style={{ textWrap: "pretty" }}>{children}</div>}
          {(facts || action) && (
            <div className="mt-auto flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pt-6">
              {facts && <dl className="m-0 grid grid-cols-2 gap-x-10 gap-y-4 sm:flex sm:flex-wrap">{facts}</dl>}
              {action && <div className="flex shrink-0 flex-wrap gap-3 max-sm:w-full max-sm:[&>*]:w-full">{action}</div>}
            </div>
          )}
        </div>
        {object && (
          <div aria-hidden className={`${s.scene} hidden shrink-0 self-center @[1000px]:block`}>
            <motion.div className={s.turn} style={tilt.style}><div className={s.pose}>{object}</div></motion.div>
          </div>
        )}
      </div>
    </header>
  );
}

const INK = { plain: "text-white", green: "text-emerald-300", amber: "text-amber-300", rose: "text-rose-300" } as const;
/** One figure on the band: the number large in mono, its label under it, `of` its total. A word instead of a number is fine. */
export function BandFact({ label, value, of, tone = "plain" }: { label: ReactNode; value: ReactNode; of?: ReactNode; tone?: keyof typeof INK }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end">
      <dt className="mt-1.5 text-[13px] leading-[1.35] text-[var(--stage-muted)]">{label}</dt>
      <dd className={`m-0 font-mono text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${INK[tone]}`}>
        {value}{of !== undefined && <span className="text-[14px] font-normal tracking-normal text-[var(--stage-muted)]"> / {of}</span>}
      </dd>
    </div>
  );
}

/** The secondary button on the band (the primary is `btn-stage`). */
export const btnBand = "stage-press focus-ring-stage inline-flex h-12 items-center justify-center gap-2 rounded-md border border-[var(--stage-edge)] bg-[var(--stage-raise)] px-5 text-[15px] font-medium text-white no-underline hover:bg-[var(--stage-active)]";

export type Tone = "blank" | "cobalt" | "light" | "green" | "amber" | "rose";
type Box = { x: number; z?: number; y?: number; w: number; h: number; d?: number; tone?: Tone; i?: number; children?: ReactNode };

/** A solid block standing on the floor: `x` and `z` place its near left foot, `y` lifts it. `children` is drawn on its front. */
export function Block({ x, z = 0, y = 0, w, h, d = w, tone = "cobalt", i = 0, children }: Box) {
  return (
    <span className={s.block} data-tone={tone} style={{ "--x": `${x}px`, "--y": `${-y}px`, "--z": `${z}px`, "--w": `${w}px`, "--h": `${h}px`, "--d": `${d}px`, "--i": i } as CSSProperties}>
      <span className={s.side} /><span className={s.top} /><span className={s.face}>{children}</span>
    </span>
  );
}

/** A thin upright leaf (paper, card, certificate): `lean` tips it back, `turn` turns it. `children` is what is printed on it. */
export function Leaf({ x, z = 0, y = 0, w, h, tone = "light", i = 0, lean = 0, turn = 0, children }: Box & { lean?: number; turn?: number }) {
  return (
    <span className={s.leaf} data-tone={tone} style={{ "--x": `${x}px`, "--y": `${-y}px`, "--z": `${z}px`, "--w": `${w}px`, "--h": `${h}px`, "--lean": `${lean}deg`, "--turn": `${turn}deg`, "--i": i } as CSSProperties}>{children}</span>
  );
}
