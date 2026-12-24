"use client";

import { useCallback, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { DropdownPanel, useDismiss } from "@/components/ui/motion";
import { coreOf } from "@/lib/desk";
import { getRecord } from "@/lib/record";
import { useCachedQuery } from "@/lib/use-query";

/**
 * How far through the programme the learner is: the share of task steps passed, from the record the backend derives.
 * Click for the 25/50/75/100 milestones and what is left.
 */
export function ProgramProgress() {
  const { data } = useCachedQuery("record", getRecord);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, useCallback(() => setOpen(false), []));

  if (!data) return null;
  const core = coreOf(data.chapters);
  const total = core.reduce((n, c) => n + c.lab.steps, 0);
  const done = core.reduce((n, c) => n + c.lab.done, 0);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const next = [25, 50, 75, 100].find((q) => q > pct);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${pct}% of the programme, ${done} of ${total} task steps done. Show progress details`}
        data-bar-progress
        className={`stage-press focus-ring flex h-11 items-center gap-2.5 rounded-lg px-3 max-md:w-11 max-md:justify-center max-md:px-0 md:h-9 md:border md:border-[var(--frame-hair)] lg:h-12 ${open ? "bg-[var(--frame-active)]" : "hover:bg-[var(--frame-hover)] md:bg-white md:hover:border-[#9fb4ea] md:hover:bg-white"}`}
      >
        {/* The pill: a ring that fills with the share of steps answered (its track shows at 0%), the figure, and the count behind it. */}
        <svg aria-hidden viewBox="0 0 20 20" className="h-[22px] w-[22px] shrink-0 -rotate-90 lg:h-7 lg:w-7">
          <circle cx="10" cy="10" r="7.5" fill="none" strokeWidth="3" stroke="#c3cee8" />
          <circle cx="10" cy="10" r="7.5" fill="none" strokeWidth="3" strokeLinecap="round" stroke={pct === 100 ? "#059669" : "var(--accent)"} strokeDasharray={47.12} strokeDashoffset={47.12 * (1 - pct / 100)} />
        </svg>
        <span className="text-left leading-tight max-md:hidden">
          <span className="block font-mono text-[13px] font-semibold tabular-nums text-[var(--frame-ink)] lg:text-[16px]">{pct}%</span>
          <span className="hidden whitespace-nowrap text-[13px] text-[var(--frame-muted)] lg:block"><span className="font-mono tabular-nums">{done}</span> of <span className="font-mono tabular-nums">{total}</span> steps</span>
        </span>
      </button>

      <DropdownPanel open={open} className="fixed inset-x-3 top-[60px] p-4 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[330px]">
        <p className="text-[14px] font-semibold text-slate-900">Programme progress</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">{pct}%</span>
          <span className="text-[13px] text-slate-600">Task steps passed so far</span>
        </p>

        <div className="mx-1 mb-1 mt-[18px]" aria-label="Milestones">
          <div className="relative h-1.5 rounded-full bg-slate-200">
            <i className="absolute inset-y-0 left-0 rounded-full bg-sky-700" style={{ width: `${pct}%` }} />
            {[25, 50, 75].map((q) => (
              <span
                key={q}
                className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
                  pct >= q ? "border-white bg-sky-700 shadow-[0_0_0_1.5px_#2644a8]" : "border-slate-300 bg-white"
                }`}
                style={{ left: `${q}%` }}
              />
            ))}
            <span
              className={`absolute left-full top-1/2 grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 ${
                pct >= 100 ? "border-white bg-sky-700 text-white" : "border-slate-300 bg-white text-slate-600"
              }`}
            >
              <Icon name="flag" size={10} />
            </span>
          </div>
          <div className="relative mt-2.5 h-4 font-mono text-[12px] tabular-nums text-slate-500">
            <span className="absolute left-0">0</span>
            <span className="absolute left-1/4 -translate-x-1/2">25%</span>
            <span className="absolute left-1/2 -translate-x-1/2">50%</span>
            <span className="absolute left-3/4 -translate-x-1/2">75%</span>
            <span className="absolute right-0">100%</span>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-3">
          <div>
            <dt className="text-[12px] text-slate-500">Steps done</dt>
            <dd className="mt-0.5 font-mono text-[18px] font-semibold tabular-nums text-slate-900">{done}</dd>
            <dd className="whitespace-nowrap text-[12px] text-slate-500">of {total}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-slate-500">Left to go</dt>
            <dd className="mt-0.5 font-mono text-[18px] font-semibold tabular-nums text-slate-900">{total - done}</dd>
            <dd className="whitespace-nowrap text-[12px] text-slate-500">{next ? `${next}% at step ${Math.ceil((total * next) / 100)}` : "All steps done"}</dd>
          </div>
        </dl>
      </DropdownPanel>
    </div>
  );
}
