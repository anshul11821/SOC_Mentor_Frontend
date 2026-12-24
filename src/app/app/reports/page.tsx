"use client";

import { Fragment, useId, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { btnSecondary, inputCls } from "@/components/ui/forms";
import { Skeleton } from "@/components/ui/skeleton";
import { CountUp, ErrorState, SectionHead, Status } from "@/components/app/page-bits";
import { BandFact, PageBand } from "@/components/app/page-band";
import { StepSquares } from "@/components/app/step-squares";
import { ScorePill, ScoreTable } from "@/components/app/score-table";
import { useRecord } from "@/components/app/use-record";
import { fmtDate, type RecordChapter } from "@/lib/record";
import { EXTRA_LABEL, coreOf, progWeek } from "@/lib/desk";
import { SkillBars } from "./skill-bars";
import { AttackMatrix, KindBars, MarksByKind, WeekScores, kindScores } from "./charts";
import { TIERS, labState, sealed, taskCode, taskName } from "@/lib/soc";

/** The columns of the task list on a wide screen; its head row and every row share them. */
const COLS = "md:grid-cols-[52px_minmax(0,1.9fr)_minmax(140px,1fr)_minmax(180px,1fr)_minmax(90px,0.6fr)_120px_16px]";

function ChapterReport({ c, open, onToggle }: { c: RecordChapter; open: boolean; onToggle: () => void }) {
  const id = useId();
  const s = labState(c.lab);
  const canOpen = c.steps.length > 0;
  const isSealed = sealed(c.lab);
  return (
    <li id={`report-${c.id}`}>
      <button type="button" onClick={onToggle} disabled={!canOpen} aria-expanded={canOpen ? open : undefined} aria-controls={id}
        className={`grid w-full grid-cols-[44px_minmax(0,1fr)_16px] items-center gap-x-4 gap-y-1.5 px-4 py-3 text-left outline-none transition-colors duration-150 enabled:hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600 disabled:cursor-default sm:px-5 ${COLS}`}>
        <span className="self-start pt-0.5 font-mono text-[13px] font-medium text-slate-600 md:self-center md:pt-0">{taskCode(c)}</span>
        <span className="min-w-0">
          <span className="block text-[15px] font-medium text-slate-900 md:truncate">{taskName(c)}</span>
          {taskName(c) !== c.title && <span className="block text-[13px] text-slate-600 md:truncate">{c.title}</span>}
          {c.extra && <span className="block text-[13px] text-slate-600">{EXTRA_LABEL}</span>}
        </span>
        <span className="col-start-3 row-start-1 self-start md:hidden">{canOpen && <Icon name="chevronDown" size={16} className={`text-slate-500 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />}</span>
        <span className="text-[13px] text-slate-600 max-md:col-span-2 max-md:col-start-2">Week {progWeek(c.tier, c.week)}, {c.lab.done || c.tries ? `attempt ${c.tries + 1}` : "no attempt yet"}</span>
        <span className="hidden md:flex"><StepSquares c={c} /></span>
        {/* The score sits beside it in mono, so a sealed task's state is said in one word. */}
        <span className="flex flex-wrap items-center justify-between gap-x-4 max-md:col-span-2 max-md:col-start-2 md:contents">
          <span className={isSealed && c.lab.autofail ? "md:col-span-2" : undefined}><Status tone={s.tone} className="!text-[13px]">{isSealed && !c.lab.autofail ? s.label.split(" · ")[0] : s.label}</Status></span>
          {!(isSealed && c.lab.autofail) && <span>{c.lab.done > 0 && <ScorePill c={c} />}</span>}
        </span>
        <span className="hidden md:block">{canOpen && <Icon name="chevronDown" size={16} className={`text-slate-500 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />}</span>
      </button>
      {open && canOpen && <div id={id} className="border-t border-slate-200"><ScoreTable c={c} /></div>}
    </li>
  );
}

/** Totals worked out from the learner's answered steps. Derived, never signed. */
export default function ReportsPage() {
  const { rec, loading, failed, message, retry } = useRecord();
  const [q, setQ] = useState("");
  const [tier, setTier] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const chapters = useMemo(() => rec?.chapters ?? [], [rec]);

  const rows = useMemo(() => chapters.filter((c) => (!tier || c.tier === tier) && (!q.trim() || `${c.title} ${c.taskTitle ?? ""} ${c.labTitle} ${c.id}`.toLowerCase().includes(q.trim().toLowerCase()))), [chapters, q, tier]);
  const core = useMemo(() => coreOf(chapters), [chapters]);
  const kinds = useMemo(() => kindScores(core), [core]);
  const techniques = useMemo(() => [...new Set(core.filter((c) => c.lab.passed).flatMap((c) => c.attack ?? []))].sort(), [core]);
  const allTechniques = useMemo(() => [...new Set(core.flatMap((c) => c.attack ?? []))].sort(), [core]);

  function download() {
    // ponytail: no quoting beyond doubling quotes; fine for these fields.
    const qt = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const out = [["Tier", "Week", "Chapter", "Task state", "Score", "Max", "Attempts"].map(qt).join(",")];
    for (const c of rows) out.push([TIERS[c.tier]?.name ?? c.tier, progWeek(c.tier, c.week), c.extra ? `${c.title} (${EXTRA_LABEL})` : c.title, labState(c.lab).label, c.lab.score, c.lab.max, c.lab.done || c.tries ? c.tries + 1 : 0].map(qt).join(","));
    const url = URL.createObjectURL(new Blob([out.join("\r\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "soc-mentor-report.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  const passed = core.filter((c) => c.lab.passed).length;
  const complete = core.filter((c) => sealed(c.lab));
  const points = core.reduce((a, c) => a + c.lab.score, 0);
  const max = core.reduce((a, c) => a + c.lab.max, 0);

  /** A column of the week chart: clear the filters, open its row and take the reader to it. */
  function show(id: string) {
    setQ(""); setTier(""); setOpenId(id);
    requestAnimationFrame(() => {
      const row = document.getElementById(`report-${id}`);
      row?.scrollIntoView({ block: "center" });
      row?.querySelector("button")?.focus({ preventScroll: true });
    });
  }

  return (
    <div className="page-shell !pb-36">
      <PageBand title="Reports"
        action={<Link href="/app/desk" className="btn-stage">Open the Working Desk</Link>}
        object={rec && <KindBars kinds={kinds} passMark={rec.passMark} />}
        facts={rec && <>
          <BandFact label="tasks passed" value={<CountUp value={passed} />} of={core.length} />
          <BandFact label="tasks submitted" value={complete.length} of={core.length} />
          <BandFact label="points earned" value={points} of={max} />
          <BandFact label="ATT&CK techniques" value={techniques.length} of={allTechniques.length || undefined} />
        </>}>
        Totals worked out from your answered steps, against a pass mark of {rec ? `${rec.passMark}%` : "80%"}. These are platform figures, not a reviewer&apos;s decision.
      </PageBand>

      {failed && <div className="mt-6"><ErrorState message={message} onRetry={retry} /></div>}
      {loading && (
        <div className="mt-8 animate-pulse" aria-busy="true">
          <div className="grid gap-8 xl:grid-cols-2"><Skeleton className="h-[380px] rounded-xl" /><Skeleton className="h-[380px] rounded-xl max-xl:hidden" /></div>
          <Skeleton className="mt-10 h-[260px] rounded-xl" />
        </div>
      )}

      {rec && (
        <div className="mt-8 space-y-10">
          <div>
            {!chapters.some((c) => c.lab.done > 0) && (
              <p data-block className="mb-6 text-[15px] leading-[1.55] text-slate-700"><span className="font-semibold text-slate-900">Nothing on your record yet.</span> These numbers move as you work and submit tasks on the Working Desk.</p>
            )}
            <div className="grid grid-cols-1 gap-x-8 gap-y-10 xl:grid-cols-2">
              <div className="flex min-w-0"><SkillBars chapters={chapters} passMark={rec.passMark} /></div>
              <div className="flex min-w-0"><MarksByKind kinds={kinds} core={core} /></div>
            </div>
          </div>

          <WeekScores rec={rec} onOpen={show} />

          <AttackMatrix core={core} covered={techniques} all={allTechniques} />

          <section aria-labelledby="r-chapters" className="min-w-0">
            <SectionHead id="r-chapters" title={<span className="text-[18px]">Task by task</span>}>
              <span role="status">{coreOf(rows).length} of {core.length} tasks{rows.some((c) => c.extra) ? `, plus ${rows.filter((c) => c.extra).length} extra practice` : ""}{rec.chapters.some((c) => c.lab.done) ? `. Last activity ${fmtDate(Math.max(0, ...chapters.map((c) => c.submittedAt ?? c.finishedAt ?? 0))) || "nothing submitted yet"}` : ""}</span>
            </SectionHead>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <label className="relative min-w-[200px] flex-1 max-sm:basis-full">
                  <span className="sr-only">Search chapters</span>
                  <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chapters and tasks" className={`${inputCls} pl-9 pr-10`} />
                  {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="focus-ring absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:text-slate-900 md:h-7 md:w-7"><Icon name="x" size={14} /></button>}
                </label>
                <label className="relative max-sm:flex-1">
                  <span className="sr-only">Tier</span>
                  <select value={tier} onChange={(e) => setTier(e.target.value)} className={`${inputCls} cursor-pointer appearance-none pr-9`}>
                    <option value="">All tiers</option>
                    {Object.entries(TIERS).map(([k, t]) => <option key={k} value={k}>{t.name} · {t.volume}</option>)}
                  </select>
                  <Icon name="chevronDown" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
                </label>
                <button type="button" onClick={download} className={`${btnSecondary} max-sm:w-full`}><Icon name="download" size={15} /> Download CSV</button>
              </div>
              {rows.length ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div aria-hidden className={`hidden gap-x-4 border-b border-slate-200 px-5 py-2 text-[13px] text-slate-600 md:grid ${COLS}`}><span>Task</span><span /><span>Week and attempt</span><span>Steps</span><span>State</span><span>Score</span></div>
                  {Object.entries(TIERS).map(([k, t]) => {
                    const own = rows.filter((c) => c.tier === k), n = coreOf(own);
                    return own.length > 0 && (
                      <Fragment key={k}>
                        <h3 className="flex items-baseline justify-between gap-4 border-b border-slate-200 bg-[var(--sheet)] px-4 py-2 text-[14px] font-semibold text-slate-900 sm:px-5 [ul+&]:border-t">{t.name} · {t.volume}<span className="text-[13px] font-normal text-slate-600"><span className="font-mono tabular-nums">{n.filter((c) => c.lab.passed).length}</span> of <span className="font-mono tabular-nums">{n.length}</span> passed</span></h3>
                        <ul className="divide-y divide-slate-100">
                          {own.map((c) => <ChapterReport key={c.id} c={c} open={openId === c.id} onToggle={() => setOpenId(openId === c.id ? null : c.id)} />)}
                        </ul>
                      </Fragment>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 px-5 py-6">
                  <p className="text-[14px] font-semibold text-slate-900">No task matches</p>
                  <p className="mt-1 text-[13px] text-slate-600">Try a different search or tier.</p>
                </div>
              )}
          </section>
        </div>
      )}
    </div>
  );
}
