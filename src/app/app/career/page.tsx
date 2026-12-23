"use client";

import { useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, Hero, LIST, SectionHead } from "@/components/app/page-bits";
import { SideToc } from "@/components/app/side-toc";
import { useRecord } from "@/components/app/use-record";
import { ChapterLink } from "@/components/credentials/bits";
import { L1_DUTIES, LADDER, LADDER_NOTE, NOT_COVERED, type CareerRole } from "@/lib/career";
import type { RecordChapter } from "@/lib/record";

const STAGE: Record<CareerRole["stage"], string> = { entry: "Entry role", next: "Usual next step", senior: "Senior branch" };
/** The rung's mark on the rail: the tier for the three analyst levels, a plain node for the branches. */
const RUNG: Record<string, string> = { l1: "L1", l2: "L2", l3: "L3" };

/** The SOC career ladder, and which chapters of this programme prepare which L1 duty, with the learner's task state. */
export default function CareerPage() {
  const { rec, failed, message, retry } = useRecord();
  // The page reads without the record. A failed load drops only the lab states, and says so.
  const chapters = useMemo<Record<string, RecordChapter> | null>(() => (rec ? Object.fromEntries(rec.chapters.map((c) => [c.id, c])) : null), [rec]);

  const dutyChapters = useMemo(() => [...new Set(L1_DUTIES.flatMap((d) => d.chapters))], []);
  const tasksPassed = chapters ? dutyChapters.filter((id) => chapters[id]?.lab.passed).length : 0;
  const dutiesDone = chapters ? L1_DUTIES.filter((d) => d.chapters.every((id) => chapters[id]?.lab.passed)).length : 0;

  return (
    <div className="page-shell !pb-36">
      <Hero title="Where a first SOC job leads">
        Where a first SOC job sits, what the roles above it do, and which chapters prepare you for which part of the
        L1 job. This page was written by the platform and has not been reviewed by a SOC practitioner.
      </Hero>
      {/* The learner's own position on the L1 duties, drawn at once: zeros show the full structure. */}
      <div data-block className="mt-6 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {[
          ["Duties with every task passed", chapters ? dutiesDone : "-", L1_DUTIES.length],
          ["Tasks passed across the duties", chapters ? tasksPassed : "-", dutyChapters.length],
          ["Roles on the ladder", LADDER.length, undefined],
        ].map(([label, value, of]) => (
          <div key={String(label)} className="min-w-0 px-4 py-4 sm:px-5">
            <p className="flex items-baseline gap-2"><span className="font-mono text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">{value}</span>{of !== undefined && <span className="font-mono text-[13px] tabular-nums text-slate-500">/ {of}</span>}</p>
            <p className="mt-1.5 text-[13px] text-slate-600">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex gap-8">
        <SideToc items={[{ id: "ladder", title: "The SOC ladder", icon: "rocket" }, { id: "duties", title: "What an L1 does", icon: "list" }, { id: "not-covered", title: "Not covered yet", icon: "info" }]} />
        <div className="min-w-0 flex-1 space-y-12">
          {failed && <ErrorState message={`${message} The chapter links below still work.`} onRetry={retry} />}

          <section aria-labelledby="ladder" className="scroll-mt-6">
            <SectionHead id="ladder" title="The SOC ladder" />
            <p className="-mt-1 max-w-[72ch] text-[13px] leading-[1.55] text-slate-600">{LADDER_NOTE}</p>
            <ol className="mt-6">
              {LADDER.map((r, i) => {
                const entry = r.stage === "entry";
                return (
                  <li key={r.id} className="relative grid grid-cols-[32px_minmax(0,1fr)] gap-x-4 pb-9 last:pb-0">
                    {i < LADDER.length - 1 && <span aria-hidden className="absolute bottom-0 left-[15.5px] top-8 w-px bg-slate-300" />}
                    <span aria-hidden className={`relative grid h-8 w-8 place-items-center rounded-full border font-mono text-[12px] font-medium ${entry ? "border-sky-700 bg-sky-700 text-white" : "border-slate-300 bg-white text-slate-600"}`}>
                      {RUNG[r.id] ?? <span className="h-2 w-2 rounded-full bg-slate-400" />}
                    </span>
                    <div className="grid gap-x-10 gap-y-4 xl:grid-cols-2">
                      <div>
                        <div className="flex min-h-8 flex-wrap items-baseline gap-x-3 pt-1">
                          <h3 className={`font-semibold tracking-[-0.01em] text-slate-900 ${entry ? "text-[18px]" : "text-[15px]"}`}>{r.title}</h3>
                          <span className={`text-[12px] ${entry ? "font-medium text-sky-700" : "text-slate-500"}`}>{STAGE[r.stage]}</span>
                        </div>
                        <p className="text-[12px] text-slate-500">Also called: {r.aka}</p>
                        <p className={`mt-2.5 max-w-[62ch] text-slate-800 ${entry ? "text-[15px] leading-[1.65]" : "text-[14px] leading-[1.6]"}`} style={{ textWrap: "pretty" }}>{r.does}</p>
                        <p className="mt-2.5 max-w-[62ch] text-[13px] leading-[1.55] text-slate-600">
                          <span className="font-medium text-slate-900">In this programme: </span>{r.programme}
                        </p>
                      </div>
                      <div className="xl:pt-1.5">
                        <h4 className="text-[12px] text-slate-500">Day to day</h4>
                        <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-[13px] leading-[1.55] text-slate-700 marker:text-slate-400">
                          {r.day.map((d) => <li key={d}>{d}</li>)}
                        </ul>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-labelledby="duties" className="scroll-mt-6">
            <SectionHead id="duties" title="What an L1 does, and the chapters that prepare you" />
            <p className="-mt-1 max-w-[72ch] text-[13px] leading-[1.55] text-slate-600">Each chapter shows the state of its task. A task counts once it is submitted and passed.</p>
            {!chapters && !failed && <Skeleton className="h-24 animate-pulse rounded-xl" />}
            <ul className={LIST}>
              {L1_DUTIES.map((d) => {
                const passed = d.chapters.filter((id) => chapters?.[id]?.lab.passed).length;
                return (
                  <li key={d.duty} className="grid gap-x-8 gap-y-2 px-4 py-3.5 sm:px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
                    <div>
                      <h3 className="text-[14px] font-semibold text-slate-900">{d.duty}</h3>
                      <p className="mt-0.5 text-[13px] leading-[1.55] text-slate-600">{d.why}</p>
                      <p className="mt-1.5 flex items-center gap-2.5 font-mono text-[12px] tabular-nums text-slate-600">
                        <span aria-hidden className="flex gap-[3px]">{d.chapters.map((id) => <span key={id} className={`h-2 w-2 rounded-[2px] ${chapters?.[id]?.lab.passed ? "bg-emerald-500" : "bg-slate-200"}`} />)}</span>
                        {chapters ? `${passed} of ${d.chapters.length} ${d.chapters.length === 1 ? "task" : "tasks"} passed` : `${d.chapters.length} ${d.chapters.length === 1 ? "task" : "tasks"}`}
                      </p>
                    </div>
                    <ul>
                      {d.chapters.map((id) => <li key={id}><ChapterLink id={id} chapter={chapters?.[id]} /></li>)}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="not-covered" className="scroll-mt-6">
            <SectionHead id="not-covered" title="What this programme does not cover yet" />
            <ul className={`max-w-[72ch] ${LIST}`}>{NOT_COVERED.map((n) => <li key={n} className="flex gap-3 px-4 py-3 text-[14px] leading-[1.6] text-slate-700 sm:px-5"><span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" /><span>{n}</span></li>)}</ul>
          </section>
        </div>
      </div>
    </div>
  );
}
