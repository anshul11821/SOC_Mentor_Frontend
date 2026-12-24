"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { fmtDate, type RecordChapter } from "@/lib/record";
import { sealed } from "@/lib/soc";
import { stepHref } from "@/lib/desk";
import { MachineTag } from "./page-bits";

// The task sheet's own words for a kind of step, and the Inbox reply the score table lists beside them.
const KIND: Record<string, string> = { read: "Read", pick: "Choose one", multi: "Tick all", fill: "Fill in", verdict: "Verdict", write: "Write", query: "Search", msg: "Inbox reply" };
/** A column a phone does not draw. */
const WIDE = "max-sm:hidden";
const pts = (n: number) => (Math.round(n * 10) / 10).toString();

/** What a task score means, in one sentence. Used as the tooltip on every score. */
export const SCORE_EXPLAINED = "Worked out by the platform from your answers, out of the task's points. The first answer to a step stands. No person marked it.";

/** A task's score as a pill with its explanation on hover and for screen readers. Before the task is submitted there is no score to show. */
export function ScorePill({ c }: { c: RecordChapter }) {
  const id = useId();
  if (!sealed(c.lab)) return <span className="whitespace-nowrap text-[12px] text-slate-500">Score on submit</span>;
  return (
    <span title={SCORE_EXPLAINED} aria-describedby={id} className="whitespace-nowrap font-mono text-[12px] font-medium tabular-nums text-slate-900">
      Score {c.lab.score}/{c.lab.max}
      <span id={id} className="sr-only">{SCORE_EXPLAINED}</span>
    </span>
  );
}

/** How one task's score was made: each step and the Inbox reply, its worth and what it earned. Only once the task is submitted. */
export function ScoreTable({ c }: { c: RecordChapter }) {
  // The submitted score table (steps and the Inbox reply) when the API sends it; else the answered steps.
  const rows: { t: string; kind: string; pts: number; score: number; passed: boolean; note: string; n?: number | null }[] = c.items?.length
    ? c.items.map((i) => ({ n: (i as { n?: number | null }).n, t: i.label, kind: i.kind, pts: i.worth, score: i.earned, passed: i.earned >= i.worth, note: i.lostWhy || "" }))
    : [...c.steps].sort((a, b) => a.n - b.n).map((s) => ({ n: s.n, t: s.t, kind: s.kind, pts: s.pts, score: s.score, passed: s.passed, note: fmtDate(s.at) }));
  const unanswered = c.items?.length ? 0 : c.lab.steps - rows.length;
  // The pass line in points, as the desk and the dashboard state it: every figure in the table is points.
  const passAt = Math.ceil((c.lab.max * c.lab.passMark) / 100), short = passAt - c.lab.score;
  const passLine = <>Pass at {passAt} of {c.lab.max} ({c.lab.passMark}%){short > 0 && <span className="font-medium text-amber-800">, {pts(short)} short</span>}</>;
  if (!sealed(c.lab)) return <p className="px-4 pb-4 pt-3 text-[13px] text-slate-600">The score table appears once you submit the task.</p>;
  return (
    <div className="bg-slate-50/60 px-4 pb-4 pt-3">
      <div className="mb-2.5"><MachineTag /></div>
      <div className="overflow-x-auto">
        {/* A phone has room for one column: each step carries its points, its result and the reason under its name. */}
        <table className="w-full border-collapse text-left text-[13px]">
          <caption className="sr-only">How the score of {c.title} was made</caption>
          <thead>
            <tr className="text-[12px] text-slate-500">
              <th scope="col" className="py-1.5 pr-4 font-normal">Step</th>
              <th scope="col" className={`${WIDE} whitespace-nowrap py-1.5 pr-4 font-normal`}>Worth (of {c.lab.max})</th>
              <th scope="col" className={`${WIDE} py-1.5 pr-4 font-normal`}>Earned</th>
              <th scope="col" className={`${WIDE} py-1.5 pr-4 font-normal`}>Result</th>
              <th scope="col" className={`${WIDE} py-1.5 font-normal`}>{c.items?.length ? "Why points were lost" : "Answered"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, k) => {
              const result = <span className={`whitespace-nowrap ${s.passed ? "text-emerald-700" : "text-amber-800"}`}>{s.passed ? "Met" : "Not met"}</span>;
              const why = <>
                {s.note}
                {/* A task not passed: each lost row goes back to its step, where the explanation and the reading to go back to are. */}
                {!c.lab.passed && !s.passed && s.n ? <Link href={stepHref(c.id, s.n)} className="focus-ring flex w-fit items-center rounded-sm font-medium text-sky-700 underline underline-offset-2 max-sm:min-h-11">Step {s.n}: see the explanation</Link> : null}
              </>;
              return (
                <tr key={k} className="border-t border-slate-200 align-top">
                  <th scope="row" className="py-2 pr-4 text-left font-normal text-slate-900 max-sm:pr-0">
                    <span className="flex gap-2.5">
                      <span className="w-4 shrink-0 text-right font-mono text-[12px] leading-[1.6] tabular-nums text-slate-500">{s.n}</span>
                      <span className="min-w-0">
                        {s.t}{KIND[s.kind] !== s.t && <span className="ml-2 whitespace-nowrap text-[12px] text-slate-500">{KIND[s.kind] ?? s.kind}</span>}
                        <span className="mt-0.5 block sm:hidden"><span className="font-mono font-medium tabular-nums">{pts(s.score)} of {pts(s.pts)}</span>, {result}</span>
                        <span className="block text-slate-600 sm:hidden">{why}</span>
                      </span>
                    </span>
                  </th>
                  <td className={`${WIDE} py-2 pr-4 font-mono tabular-nums`}>{pts(s.pts)}</td>
                  <td className={`${WIDE} py-2 pr-4 font-mono tabular-nums`}>{pts(s.score)}</td>
                  <td className={`${WIDE} py-2 pr-4`}>{result}</td>
                  <td className={`${WIDE} py-2 text-slate-600`}>{why}</td>
                </tr>
              );
            })}
            <tr className="border-t border-slate-300 font-semibold">
              <td className="py-2 pl-[26px] pr-4">Score<span className="block font-normal sm:hidden"><span className="font-mono font-semibold tabular-nums">{pts(c.lab.score)} of {c.lab.max}</span>. {passLine}</span></td>
              <td className={`${WIDE} py-2 pr-4 font-mono tabular-nums`}>{c.lab.max}</td>
              <td className={`${WIDE} py-2 pr-4 font-mono tabular-nums`}>{pts(c.lab.score)}</td>
              <td colSpan={2} className={`${WIDE} py-2 font-normal text-slate-600`}>{passLine}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] text-slate-600">
        {unanswered > 0 ? `${unanswered} step${unanswered === 1 ? " is" : "s are"} not answered yet and not listed. ` : ""}
        {c.lab.autofail && "A critical alert was missed, which fails the task whatever the points. "}
        <Link href="/app/guide#marking" className="focus-ring rounded-sm font-medium text-sky-700 underline decoration-sky-700/30 underline-offset-2 hover:decoration-sky-700">How steps are marked</Link>
      </p>
    </div>
  );
}

/** A disclosure around a ScoreTable: the button owns aria-expanded, the panel is unmounted when closed. */
export function ScoreToggle({ c, label = "How this score was made" }: { c: RecordChapter; label?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={id}
        className="focus-ring -mt-1.5 mb-1.5 ml-2 flex min-h-11 items-center gap-1.5 rounded-md px-2 text-left text-[13px] font-medium text-sky-700 hover:bg-slate-50 md:min-h-8 lg:ml-[72px]">
        <Icon name="chevronDown" size={14} className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`} /> {label}
      </button>
      {open && <div id={id} className="border-t border-slate-200"><ScoreTable c={c} /></div>}
    </div>
  );
}
