"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { fmtDate, type RecordChapter } from "@/lib/record";
import { sealed } from "@/lib/soc";
import { stepHref } from "@/lib/desk";
import { MachineTag } from "./page-bits";

const KIND: Record<string, string> = { read: "Reading", pick: "Pick one", multi: "Pick several", fill: "Fill in", verdict: "Verdict", write: "Written", query: "Search" };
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
  const rows: { key: string; th: React.ReactNode; pts: number; score: number; passed: boolean; note: string; n?: number | null }[] = c.items?.length
    ? c.items.map((i, k) => ({ n: (i as { n?: number | null }).n, key: `${k}`, th: <>{i.label}<span className="ml-2 text-[12px] text-slate-500">{KIND[i.kind] ?? i.kind}</span></>, pts: i.worth, score: i.earned, passed: i.earned >= i.worth, note: i.lostWhy || "" }))
    : [...c.steps].sort((a, b) => a.n - b.n).map((s) => ({ n: s.n, key: `${s.n}`, th: <><span className="mr-1 font-mono text-[12px] text-slate-500">{s.n}</span> {s.t}<span className="ml-2 text-[12px] text-slate-500">{KIND[s.kind] ?? s.kind}</span></>, pts: s.pts, score: s.score, passed: s.passed, note: fmtDate(s.at) }));
  const unanswered = c.items?.length ? 0 : c.lab.steps - rows.length;
  if (!sealed(c.lab)) return <p className="px-4 pb-4 pt-3 text-[13px] text-slate-600">The score table appears once you submit the task.</p>;
  return (
    <div className="bg-slate-50/60 px-4 pb-4 pt-3">
      <div className="mb-2.5"><MachineTag /></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
          <caption className="sr-only">How the score of {c.title} was made</caption>
          <thead>
            <tr className="text-[12px] text-slate-500">
              <th scope="col" className="py-1.5 pr-4 font-normal">Step</th>
              <th scope="col" className="py-1.5 pr-4 font-normal">Worth (of {c.lab.max})</th>
              <th scope="col" className="py-1.5 pr-4 font-normal">Earned</th>
              <th scope="col" className="py-1.5 pr-4 font-normal">Result</th>
              <th scope="col" className="py-1.5 font-normal">{c.items?.length ? "Why points were lost" : "Answered"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.key} className="border-t border-slate-200 align-top">
                <th scope="row" className="py-2 pr-4 text-left font-normal text-slate-900">{s.th}</th>
                <td className="py-2 pr-4 font-mono tabular-nums">{pts(s.pts)}</td>
                <td className="py-2 pr-4 font-mono tabular-nums">{pts(s.score)}</td>
                <td className={`py-2 pr-4 ${s.passed ? "text-emerald-700" : "text-amber-800"}`}>{s.passed ? "Met" : "Not met"}</td>
                <td className="py-2 text-slate-600">
                  {s.note}
                  {/* A task not passed: each lost row goes back to its step, where the explanation and the reading to go back to are. */}
                  {!c.lab.passed && !s.passed && s.n ? <Link href={stepHref(c.id, s.n)} className="focus-ring block w-fit rounded-sm font-medium text-sky-700 underline underline-offset-2">Step {s.n}: see the explanation</Link> : null}
                </td>
              </tr>
            ))}
            <tr className="border-t border-slate-300 font-semibold">
              <td className="py-2 pr-4">Score</td>
              <td className="py-2 pr-4 font-mono">{c.lab.max}</td>
              <td className="py-2 pr-4 font-mono">{c.lab.score}</td>
              <td colSpan={2} className="py-2 text-[12px] font-normal text-slate-500">Pass mark {c.lab.passMark}</td>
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
