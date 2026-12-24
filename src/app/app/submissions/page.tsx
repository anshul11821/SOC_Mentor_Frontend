"use client";

import { useMemo } from "react";
import Link from "next/link";
import { btnSecondary, linkCls } from "@/components/ui/forms";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, LIST, PageHead, RowLink, SectionHead, Stat, Status } from "@/components/app/page-bits";
import { StepSquares } from "@/components/app/step-squares";
import { ScorePill, ScoreToggle } from "@/components/app/score-table";
import { useRecord } from "@/components/app/use-record";
import { EXTRA_LABEL, chapterHref, coreOf, progWeek } from "@/lib/desk";
import { fmtDate, type RecordChapter } from "@/lib/record";
import { TIERS, labState, taskCode, taskName } from "@/lib/soc";

/** Every task the learner has started, by programme week. Derived from answered steps, so it reads as a record, not a decision. */
export default function SubmissionsPage() {
  const { rec, loading, failed, message, retry } = useRecord();
  const groups = useMemo(() => {
    const started = (rec?.chapters ?? []).filter((c) => c.lab.done > 0);
    const m = new Map<number, RecordChapter[]>();
    for (const c of started) m.set(progWeek(c.tier, c.week), [...(m.get(progWeek(c.tier, c.week)) ?? []), c]);
    return [...m.entries()].sort(([a], [b]) => a - b).map(([w, cs]) => [w, cs.sort((a, b) => a.tier.localeCompare(b.tier) || a.n - b.n)] as const);
  }, [rec]);
  // The rest of the programme, drawn empty: what will fill in. Same order as the desk (tier, then task number).
  const waiting = useMemo(() => (rec?.chapters ?? []).filter((c) => !c.lab.done).sort((a, b) => progWeek(a.tier, a.week) - progWeek(b.tier, b.week) || a.tier.localeCompare(b.tier) || a.n - b.n), [rec]);
  const chapters = rec?.chapters ?? [];

  return (
    <div className="page-shell !pb-36">
      <PageHead title="My Submissions" aside={<Link href="/app/desk" className={btnSecondary}>Open the Working Desk</Link>}>
        Every task you have started, by programme week. The first answer to a step stands. A score shows once you submit the task, and the platform works it out from your answers.{" "}
        <Link href="/app/guide#marking" className={linkCls}>How tasks are marked</Link>
      </PageHead>

      <div className="mt-6 space-y-10">
        {failed && <ErrorState message={message} onRetry={retry} />}
        {loading && <SkeletonRows rows={6} />}
        {rec && (
          <div data-block className="grid grid-cols-2 divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white max-lg:[&>*:nth-child(-n+2)]:border-b max-lg:[&>*:nth-child(odd)]:border-r max-lg:[&>*]:border-slate-200 lg:grid-cols-4 lg:divide-x">
            <div className="px-4 py-3.5 sm:px-5"><Stat label="Tasks started" value={groups.reduce((a, [, cs]) => a + coreOf(cs).length, 0)} of={coreOf(chapters).length} /></div>
            <div className="px-4 py-3.5 sm:px-5"><Stat label="Tasks submitted" value={coreOf(chapters).filter((c) => c.lab.submitted).length} of={coreOf(chapters).length} /></div>
            <div className="px-4 py-3.5 sm:px-5"><Stat label="Tasks passed" value={coreOf(chapters).filter((c) => c.lab.passed).length} of={coreOf(chapters).length} /></div>
            <div className="px-4 py-3.5 sm:px-5"><Stat label="Steps answered" value={coreOf(chapters).reduce((a, c) => a + c.lab.done, 0)} of={coreOf(chapters).reduce((a, c) => a + c.lab.steps, 0)} /></div>
          </div>
        )}
        {rec && !groups.length && <EmptyState quiet title="You have not started a task yet">Each step you answer on the Working Desk appears here under its chapter. Every task is listed below, still to start.</EmptyState>}

        {groups.map(([w, cs]) => (
          <section key={w} aria-labelledby={`wk-${w}`}>
            <SectionHead id={`wk-${w}`} title={`Week ${w}`}>{cs.length} {cs.length === 1 ? "task" : "tasks"}</SectionHead>
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {cs.map((c) => {
                const s = labState(c.lab);
                return (
                  <li key={c.id}>
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-3.5 lg:grid-cols-[48px_minmax(0,1fr)_230px_300px_auto]">
                      <span className="self-start pt-0.5 font-mono text-[12px] font-medium text-slate-500 lg:self-center lg:pt-0">{taskCode(c)}</span>
                      <div className="min-w-0">
                        <Link href={chapterHref(c.id)} className="focus-ring block truncate rounded-sm text-[14px] font-medium text-slate-900 no-underline hover:text-sky-700">{c.title}</Link>
                        <span className="block truncate text-[13px] text-slate-600">{c.extra ? `${EXTRA_LABEL}. ` : ""}{taskName(c)}</span>
                      </div>
                      <span className="col-start-2 text-[12px] text-slate-500 lg:col-start-auto">
                        {TIERS[c.tier]?.name ?? c.tier}, attempt {c.tries + 1}{c.submittedAt ? <>, submitted <span className="whitespace-nowrap font-mono tabular-nums">{fmtDate(c.submittedAt)}</span></> : ""}
                      </span>
                      <span className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 lg:col-start-auto">
                        <StepSquares c={c} /><Status tone={s.tone}>{s.label}</Status>
                        {!c.lab.submitted && <ScorePill c={c} />}
                      </span>
                      <Link href={chapterHref(c.id)} className="focus-ring col-start-2 justify-self-start rounded-sm text-[13px] font-medium text-sky-700 no-underline hover:underline max-lg:py-1.5 lg:col-start-auto lg:justify-self-end">Open in desk</Link>
                    </div>
                    <ScoreToggle c={c} />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        {waiting.length > 0 && (
          <section aria-labelledby="wk-next">
            <SectionHead id="wk-next" title="Not started">{coreOf(waiting).length} {coreOf(waiting).length === 1 ? "task" : "tasks"}{waiting.some((c) => c.extra) ? ` and ${waiting.filter((c) => c.extra).length} extra practice` : ""}</SectionHead>
            <ul className={LIST}>
              {waiting.slice(0, 12).map((c) => (
                <RowLink key={c.id} href={chapterHref(c.id)} code={taskCode(c)} title={c.title} sub={`${TIERS[c.tier]?.name ?? c.tier}, week ${progWeek(c.tier, c.week)}. ${c.extra ? `${EXTRA_LABEL}. ` : ""}${taskName(c)}`}>
                  <StepSquares c={c} />
                </RowLink>
              ))}
            </ul>
            {waiting.length > 12 && <p className="mt-3 text-[13px] text-slate-600">{waiting.length - 12} more on the <Link href="/app/desk" className={linkCls}>Working Desk</Link>.</p>}
          </section>
        )}
      </div>
    </div>
  );
}
