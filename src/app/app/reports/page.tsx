"use client";

import { useId, useMemo, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Bar } from "@/components/ui/primitives";
import { btnSecondary, inputCls } from "@/components/ui/forms";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, PageHead, SectionHead, Status } from "@/components/app/page-bits";
import { StepSquares } from "@/components/app/step-squares";
import { ScorePill, ScoreTable } from "@/components/app/score-table";
import { useRecord } from "@/components/app/use-record";
import { fmtDate, type RecordChapter } from "@/lib/record";
import { EXTRA_LABEL, coreOf, progWeek } from "@/lib/desk";
import { SkillBars } from "./skill-bars";
import { TIERS, labState, sealed, taskCode, taskName, type StepKind } from "@/lib/soc";

const KINDS: StepKind[] = ["pick", "multi", "fill", "verdict", "write", "query"];
const KIND_NAME: Record<StepKind, string> = { read: "Read", pick: "Choose one", multi: "Tick all", fill: "Fill in", verdict: "Verdict", write: "Write", query: "Search" }; // the desk's own names
const th = "py-2 pr-4 font-normal";

/** One figure of the summary strip. The four sit in one ruled row, not four cards. */
function Kpi({ value, of, label }: { value: string; of?: string; label: string }) {
  return (
    <div className="px-4 py-3.5 sm:px-5">
      <dd className="font-mono text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">
        {value}{of && <span className="ml-1.5 text-[14px] font-normal tracking-normal text-slate-500">/ {of}</span>}
      </dd>
      <dt className="mt-1.5 text-[13px] text-slate-600">{label}</dt>
    </div>
  );
}

function ChapterReport({ c, open, onToggle }: { c: RecordChapter; open: boolean; onToggle: () => void }) {
  const id = useId();
  const s = labState(c.lab);
  const canOpen = c.steps.length > 0;
  const isSealed = sealed(c.lab);
  return (
    <li>
      <button type="button" onClick={onToggle} disabled={!canOpen} aria-expanded={canOpen ? open : undefined} aria-controls={id}
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3.5 text-left outline-none transition-colors duration-150 enabled:hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600 disabled:cursor-default md:grid-cols-[48px_minmax(0,1fr)_180px_190px_16px]">
        <span className="self-start pt-0.5 font-mono text-[12px] font-medium text-slate-500 md:self-center md:pt-0">{taskCode(c)}</span>
        <span className="min-w-0">
          <span className="block text-[14px] font-medium text-slate-900 md:truncate">{c.title}</span>
          <span className="block text-[13px] text-slate-600">{taskName(c)}</span>
          {c.extra && <span className="block text-[12px] text-slate-600">{EXTRA_LABEL}</span>}
          <span className="mt-0.5 block text-[12px] text-slate-500">{TIERS[c.tier]?.name ?? c.tier}, week {progWeek(c.tier, c.week)}, {c.lab.done || c.tries ? `attempt ${c.tries + 1}` : "no attempt yet"}</span>
        </span>
        <span className="col-start-3 row-start-1 self-start md:hidden">{canOpen && <Icon name="chevronDown" size={16} className={`text-slate-500 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />}</span>
        <span className="hidden md:flex"><StepSquares c={c} /></span>
        <span className="col-span-2 col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 md:col-span-1 md:col-start-auto">
          {/* The score sits beside it in mono, so a sealed task's state is said in one word. */}
          <Status tone={s.tone}>{isSealed && !c.lab.autofail ? s.label.split(" · ")[0] : s.label}</Status>
          {c.lab.done > 0 && <ScorePill c={c} />}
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
  const byKind = useMemo(() => KINDS.map((k) => {
    const st = core.flatMap((c) => c.steps).filter((s) => s.kind === k);
    return { k, n: st.length, earned: st.reduce((a, s) => a + s.score, 0), pts: st.reduce((a, s) => a + s.pts, 0) };
  }), [core]);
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

  return (
    <div className="page-shell !pb-36">
      <PageHead title="Reports">
        Totals worked out from your answered steps. Pass mark {rec ? `${rec.passMark}%` : "80%"}. These are platform figures, not a reviewer&apos;s decision.
      </PageHead>

      {failed && <div className="mt-6"><ErrorState message={message} onRetry={retry} /></div>}
      {loading && (
        <div className="mt-6 animate-pulse space-y-8" aria-busy="true">
          <Skeleton className="h-[78px] w-full rounded-xl" />
          <SkeletonRows rows={6} className="animate-none" />
        </div>
      )}

      {rec && (
        <>
          <dl className="mt-6 grid grid-cols-2 divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white max-lg:[&>*:nth-child(-n+2)]:border-b max-lg:[&>*:nth-child(odd)]:border-r max-lg:[&>*]:border-slate-200 lg:grid-cols-4 lg:divide-x">
            <Kpi value={String(passed)} of={String(core.length)} label="Tasks passed" />
            <Kpi value={String(complete.length)} of={String(core.length)} label="Tasks submitted" />
            <Kpi value={String(points)} of={String(max)} label="Points earned" />
            <Kpi value={String(techniques.length)} of={allTechniques.length ? String(allTechniques.length) : undefined} label="ATT&CK techniques covered" />
          </dl>

          {!chapters.some((c) => c.lab.done > 0) && (
            <div className="mt-6"><EmptyState title="Nothing on your record yet">These numbers move as you work and submit tasks on the Working Desk.</EmptyState></div>
          )}

          <div className="mt-10 grid grid-cols-1 items-start gap-x-8 gap-y-10 xl:grid-cols-[minmax(0,1fr)_340px]">
            <section aria-labelledby="r-chapters" className="min-w-0">
              <SectionHead id="r-chapters" title="By chapter">
                <span role="status">{coreOf(rows).length} of {core.length} chapters{rows.some((c) => c.extra) ? `, plus ${rows.filter((c) => c.extra).length} extra practice` : ""}{rec.chapters.some((c) => c.lab.done) ? `. Last activity ${fmtDate(Math.max(0, ...chapters.map((c) => c.submittedAt ?? c.finishedAt ?? 0))) || "nothing submitted yet"}` : ""}</span>
              </SectionHead>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <label className="relative min-w-[200px] flex-1">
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
                <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {rows.map((c) => <ChapterReport key={c.id} c={c} open={openId === c.id} onToggle={() => setOpenId(openId === c.id ? null : c.id)} />)}
                </ul>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 px-5 py-6">
                  <p className="text-[14px] font-semibold text-slate-900">No chapter matches</p>
                  <p className="mt-1 text-[13px] text-slate-600">Try a different search or tier.</p>
                </div>
              )}
            </section>

            <div className="space-y-10">
              <SkillBars chapters={chapters} passMark={rec.passMark} />

              <section aria-labelledby="r-kinds">
                <h2 id="r-kinds" className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">Score by step kind</h2>
                <p className="mt-1 text-[13px] leading-[1.55] text-slate-600">Points earned of points attempted, over the steps you have answered.</p>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <caption className="sr-only">Points earned by step kind</caption>
                    <thead className="border-b border-slate-200 text-[12px] text-slate-500">
                      <tr><th scope="col" className={th}>Kind</th><th scope="col" className={th}>Steps</th><th scope="col" className={th}>Points</th><th scope="col" className="py-2 font-normal">Share</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {byKind.map((r) => (
                        <tr key={r.k}>
                          <th scope="row" className="py-2.5 pr-4 font-normal text-slate-900">{KIND_NAME[r.k]}</th>
                          <td className="pr-4 font-mono tabular-nums text-slate-900">{r.n}</td>
                          <td className="whitespace-nowrap pr-4 font-mono tabular-nums text-slate-900">{r.n ? `${r.earned} of ${r.pts}` : "none yet"}</td>
                          <td className="w-1/4 min-w-16">
                            <div role="img" aria-label={`${r.pts ? Math.round((100 * r.earned) / r.pts) : 0} percent`}><Bar pct={r.pts ? (100 * r.earned) / r.pts : 0} /></div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section aria-labelledby="r-attack">
                <h2 id="r-attack" className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">ATT&amp;CK techniques covered</h2>
                <p className="mt-1 text-[13px] leading-[1.55] text-slate-600">Solid once you have passed a task that uses it.</p>
                {allTechniques.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Techniques in the programme">
                    {allTechniques.map((t) => {
                      const got = techniques.includes(t);
                      return <li key={t} className={`rounded-md border px-2 py-1 font-mono text-[11px] ${got ? "border-slate-300 bg-white text-slate-900" : "border-dashed border-slate-300 text-slate-500"}`}>{t}<span className="sr-only">{got ? ", covered" : ", not covered yet"}</span></li>;
                    })}
                  </ul>
                )}
                {!techniques.length && <p className="mt-3 text-[13px] text-slate-600">Pass a task to fill one in.</p>}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
