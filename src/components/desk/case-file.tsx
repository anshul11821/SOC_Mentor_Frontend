"use client";

import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import { Icon } from "@/components/icon";
import { useTilt } from "@/components/app/tilt-stage";
import type { TaskTone } from "@/lib/desk-look";
import s from "./desk-depth.module.css";

// The desk's one dark object (docs/site-redesign/DESK_DEPTH.md): a cobalt band at the head of a task or a week, with a
// case file standing in it. The file is a picture of real things: a sheet for each piece of work the task hands in, or
// for each task of the week. It says nothing the words beside it do not, so readers skip it.

/** The band. `file` is the picture at its right, shown where the sheet is wide enough to hold it beside the words. */
export function StageBand({ children, file, className = "" }: { children: ReactNode; file?: ReactNode; className?: string }) {
  const tilt = useTilt(6);
  return (
    <div {...tilt.on} data-stage-band className={`stage relative overflow-hidden ${className}`}>
      <div aria-hidden className="stage-grid pointer-events-none absolute inset-0" />
      <div className="relative flex items-center gap-8">
        <div className="min-w-0 flex-1">{children}</div>
        {file && (
          <div aria-hidden className={`${s.scene} hidden shrink-0 self-end @[1000px]:block`}>
            <motion.div className={s.file} style={tilt.style}>{file}</motion.div>
          </div>
        )}
      </div>
    </div>
  );
}

const FACT_INK = { plain: "text-white", amber: "text-amber-300", green: "text-emerald-300" } as const;
/** One fact on the band: the label over its value, run on in a line on a phone so the work starts on its first screen. */
export function Fact({ label, icon, children, tone = "plain" }: { label: string; icon: string; children: ReactNode; tone?: keyof typeof FACT_INK }) {
  return (
    <div className="flex min-w-0 items-baseline gap-x-1.5 @[620px]:block">
      <dt className="shrink-0 text-[12px] leading-[1.4] text-[var(--stage-muted)]"><Icon name={icon} size={13} className="mr-1.5 hidden align-[-2px] @[620px]:inline-block" />{label}</dt>
      <dd className={`m-0 min-w-0 text-[13px] font-medium leading-[1.45] tabular-nums @[620px]:text-[14px] ${FACT_INK[tone]}`}>{children}</dd>
    </div>
  );
}

const PAPER_INK: Record<TaskTone, string> = { mute: "text-[#33457f]", steel: "text-[#1b2c66]", green: "text-emerald-700", rose: "text-rose-700" };
/** Four sheets is what the folder holds and still reads; a fuller week says the rest in its table. */
const HOLDS = 4;

/** The file itself: its sheets, the label on the folder and, once sealed, the stamp. */
export function CaseFile({ label, sheets, stamp, now }: { label: string; sheets: { code: string; tone: TaskTone }[]; stamp?: { text: string; passed: boolean }; /** The task was sealed just now: the stamp comes down. */ now?: boolean }) {
  const shown = sheets.slice(0, HOLDS);
  return (
    <div className={s.pose}>
      <span className={s.back} />
      {shown.map((x, i) => (
        <span key={x.code} className={s.sheet} data-state={x.tone} style={{ "--i": i, "--n": shown.length, "--lean": `${(i - (shown.length - 1) / 2) * 2.5}deg` } as CSSProperties}>
          <span className={`flex items-center gap-1 px-2 pt-1 font-mono text-[11px] font-semibold leading-none ${PAPER_INK[x.tone]}`}>
            {x.code}{x.tone === "green" && <Icon name="check" size={10} strokeWidth={3.5} />}
          </span>
        </span>
      ))}
      <span className={s.front}>
        <span className="font-display absolute left-3 top-2.5 text-[22px] font-semibold leading-none tracking-[-0.02em]">{label}</span>
        {stamp && <span className={`${s.stamp} ${stamp.passed ? "text-emerald-700" : "text-rose-700"}`} data-now={now || undefined}>{stamp.text}</span>}
      </span>
    </div>
  );
}

/** One tile a step. A tile turns over when its step is answered: a tick when it was met, a dash when marks were lost. */
export function StepTiles({ steps, results, here }: { steps: number; results: Record<string, { passed: boolean } | undefined>; here: number | null }) {
  const ns = Array.from({ length: steps }, (_, i) => i + 1);
  const done = ns.filter((n) => results[n]).length;
  return (
    <div role="img" aria-label={`${done} of ${steps} steps answered`} className={s.tiles}>
      {ns.map((n) => {
        const r = results[n];
        return (
          <span key={n} className={s.tile} data-turned={r ? true : undefined} data-here={!r && n === here ? true : undefined}>
            <span className={`${s.face} ${s.num} font-mono text-[12px] font-medium tabular-nums`}>{n}</span>
            <span className={`${s.face} ${s.mark} ${!r || r.passed ? "bg-emerald-600" : "bg-amber-600"}`}><Icon name={!r || r.passed ? "check" : "minus"} size={13} strokeWidth={3} /></span>
          </span>
        );
      })}
    </div>
  );
}
