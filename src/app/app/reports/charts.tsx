"use client";

import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { SectionHead } from "@/components/app/page-bits";
import { Block } from "@/components/app/page-band";
import { WEEKS, chapterHref, coreOf, progWeek, stepHref } from "@/lib/desk";
import { weekTitle } from "@/lib/desk-look";
import type { LearnerRecord, RecordChapter } from "@/lib/record";
import { sealed, taskCode, taskName } from "@/lib/soc";
import { TACTICS } from "./attack-tactics";

// The drawings of the Reports page. Every figure is worked out from the learner's record; each chart says its numbers in
// words or in a table as well, so colour and length are never the only way to read one.

const link = "focus-ring rounded-sm font-medium text-sky-700 underline decoration-sky-700/30 underline-offset-2 hover:decoration-sky-700";
const note = "mt-3 border-t border-slate-100 pt-3 text-[14px] leading-[1.55] text-slate-700";
const round = (n: number) => Math.round(n * 10) / 10;

/** The step kinds in the desk's own names, then the Inbox reply. `short` is what fits under a bar of the band's object. */
const KINDS: [string, string, string][] = [
  ["pick", "Choose one", "Choose"], ["multi", "Tick all", "Tick"], ["fill", "Fill in", "Fill"], ["verdict", "Verdict", "Verdict"],
  ["write", "Write", "Write"], ["query", "Search", "Search"], ["msg", "Inbox reply", "Inbox"],
];
export interface KindScore { k: string; name: string; short: string; n: number; earned: number; pts: number; pct: number | null }
/** Points earned of points attempted, by kind: every answered step, and the Inbox reply of each submitted task. */
export function kindScores(core: RecordChapter[]): KindScore[] {
  const all = [
    ...core.flatMap((c) => c.steps).map((s) => ({ kind: s.kind as string, pts: s.pts, earned: s.score })),
    ...core.flatMap((c) => c.items ?? []).filter((i) => i.kind === "msg").map((i) => ({ kind: i.kind, pts: i.worth, earned: i.earned })),
  ];
  return KINDS.map(([k, name, short]) => {
    const st = all.filter((s) => s.kind === k);
    const earned = round(st.reduce((a, s) => a + s.earned, 0)), pts = st.reduce((a, s) => a + s.pts, 0);
    return { k, name, short, n: st.length, earned, pts, pct: pts ? Math.floor((100 * earned) / pts) : null };
  });
}

/** The band's object: a bar a step kind, as high as the share of its points earned. The dark top of a bar is what was lost. */
export function KindBars({ kinds, passMark }: { kinds: KindScore[]; passMark: number }) {
  const H = 128;
  return (
    <>
      <Block x={12} w={316} h={24} d={56} tone="cobalt">
        <span className="flex w-full justify-around px-1 text-[12px] font-semibold">{kinds.map((k) => <span key={k.k} className="w-[42px] text-center">{k.short}</span>)}</span>
      </Block>
      {kinds.map((r, i) => {
        const h = Math.round((H * (r.pct ?? 0)) / 100), x = 21 + i * 43.4;
        const figure = r.pct !== null && <span className="font-mono text-[14px] font-semibold">{r.pct}</span>;
        return (
          <Fragment key={r.k}>
            {h > 0 && <Block x={x} y={24} w={32} h={h} d={30} tone={r.pct! >= passMark ? "green" : "amber"} i={i + 2}>{h >= 20 && figure}</Block>}
            {h < H && <Block x={x} y={24 + h} w={32} h={H - h} d={30} tone="blank" i={i + 2}>{h < 20 && figure}</Block>}
          </Fragment>
        );
      })}
    </>
  );
}

/** Where the marks go, by step kind: a bar as long as the points attempted, green earned, amber lost. Most lost first. */
export function MarksByKind({ kinds, core }: { kinds: KindScore[]; core: RecordChapter[] }) {
  const most = Math.max(1, ...kinds.map((k) => k.pts));
  const rows = [...kinds].sort((a, b) => b.pts - b.earned - (a.pts - a.earned));
  const top = rows[0], lost = round(top.pts - top.earned);
  // The largest single loss of that kind, on submitted tasks only: an open task does not show its answers.
  const worst = core.filter((c) => sealed(c.lab)).flatMap((c) => (c.items ?? []).map((i) => ({ c, i, n: (i as { n?: number | null }).n }))).filter((x) => x.i.kind === top.k && x.i.earned < x.i.worth).sort((a, b) => b.i.worth - b.i.earned - (a.i.worth - a.i.earned))[0];
  return (
    <section aria-labelledby="r-kinds" className="flex min-w-0 flex-1 flex-col">
      <h2 id="r-kinds" className="text-[18px] font-semibold tracking-[-0.01em] text-slate-900">Where your marks go, by step kind</h2>
      <p className="mt-1 text-[14px] leading-[1.55] text-slate-600" style={{ textWrap: "pretty" }}>Points earned and lost, over the steps you have answered and the Inbox replies of submitted tasks.</p>
      <div data-block className="mt-3 flex flex-1 flex-col rounded-xl border border-slate-200 bg-white px-4 pb-4 pt-3 sm:px-5">
        <table className="w-full flex-1 text-left text-[14px]">
          <caption className="sr-only">Points earned and lost by step kind, most lost first</caption>
          <thead className="text-[13px] text-slate-600">
            <tr>
              <th scope="col" className="w-[88px] font-normal sm:w-[104px]"><span className="sr-only">Kind</span></th>
              <th scope="col" className="w-12 pr-4 text-right font-normal max-sm:hidden">Steps</th>
              <th scope="col" className="font-normal">
                <span className="flex items-center gap-4"><Key dot="bg-emerald-600">Earned</Key><Key dot="bg-amber-500">Lost</Key></span>
              </th>
              <th scope="col" className="w-[104px] text-right font-normal max-sm:hidden">Earned of</th>
              <th scope="col" className="w-14 text-right font-normal">Lost</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k}>
                <th scope="row" className="py-1.5 pr-3 font-medium text-slate-900">{r.name}</th>
                <td className="pr-4 text-right font-mono tabular-nums text-slate-600 max-sm:hidden">{r.n}</td>
                <td>
                  <span role="img" aria-label={r.n ? `${r.earned} of ${r.pts} points earned` : "None answered yet"} className="flex h-3.5 gap-[2px]">
                    {!r.n && <span className="w-full rounded-r-[4px] border border-dashed border-slate-300" />}
                    {r.earned > 0 && <span className={`draw-once bg-emerald-600 ${r.earned >= r.pts ? "rounded-r-[4px]" : ""}`} style={{ width: `${(100 * r.earned) / most}%` }} />}
                    {r.earned < r.pts && <span className="draw-once min-w-1 rounded-r-[4px] bg-amber-500" style={{ width: `${(100 * (r.pts - r.earned)) / most}%` }} />}
                  </span>
                </td>
                <td className="whitespace-nowrap text-right font-mono tabular-nums text-slate-600 max-sm:hidden">{r.n ? `${r.earned} of ${r.pts}` : "none yet"}</td>
                <td className="text-right font-mono font-semibold tabular-nums text-slate-900">{r.n ? round(r.pts - r.earned) : <span className="font-normal text-slate-500">0</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={note}>
          {!kinds.some((k) => k.n) ? "Answer a step on the Working Desk and it shows here."
            : lost <= 0 ? "No marks lost on any step so far."
              : <>{top.name} has lost you the most: {lost} of {top.pts} points.{worst && <> The largest single loss is {worst.n ? `step ${worst.n} of ` : "on "}{taskCode(worst.c)}. <Link href={worst.n ? stepHref(worst.c.id, worst.n) : chapterHref(worst.c.id)} className={link}>Read what was missed</Link>.</>}</>}
        </p>
      </div>
    </section>
  );
}

const Key = ({ dot, children }: { dot: string; children: ReactNode }) => <span className="flex items-center gap-1.5"><span aria-hidden className={`h-2.5 w-2.5 rounded-[2px] ${dot}`} />{children}</span>;

interface Col { id: string; code: string; name: string; pct: number | null; tone: string; words: string; open?: () => void }
/** Every task's score as a column, week by week, against the pass mark. A column opens its row in the list below. */
export function WeekScores({ rec, onOpen }: { rec: LearnerRecord; onOpen: (id: string) => void }) {
  const [hot, setHot] = useState<Col | null>(null);
  const core = coreOf(rec.chapters);
  const weeks = Array.from({ length: WEEKS }, (_, i) => i + 1).map((w) => {
    const tasks = core.filter((c) => progWeek(c.tier, c.week) === w);
    // The last two weeks hold no task: the capstone and the L1 triage exam, each under its own pass rule, so no pass line.
    const q = tasks.length ? undefined : rec.queues?.find((x) => x.week === w);
    const cols: Col[] = q
      ? [{ id: q.id, code: q.kind === "exam" ? "Exam" : "Capstone", name: q.title, pct: q.bestScore, tone: q.passed ? "bg-emerald-600" : q.live && q.bestScore === null ? "bg-sky-600" : q.bestScore === null ? "" : "bg-amber-500", words: q.bestScore === null ? (q.live ? "in progress" : "not started") : `${q.bestScore}%, ${q.passed ? "passed" : "not passed"}` }]
      : tasks.map((c) => {
        const pct = sealed(c.lab) ? Math.floor((100 * c.lab.score) / c.lab.max) : null;
        return { id: c.id, code: taskCode(c), name: taskName(c), pct, tone: c.lab.passed ? "bg-emerald-600" : pct !== null ? "bg-amber-500" : c.lab.done ? "bg-sky-600" : "", open: () => onOpen(c.id), words: pct !== null ? `${pct}%, ${c.lab.passed ? "passed" : "not passed"}` : c.lab.done ? `in progress, ${c.lab.done} of ${c.lab.steps} steps` : "not started" };
      });
    return { w, q, cols, passed: tasks.filter((c) => c.lab.passed).length, n: tasks.length };
  });
  const scored = weeks.flatMap((x) => (x.q ? [] : x.cols)).filter((c) => c.pct !== null);
  const low = [...scored].sort((a, b) => a.pct! - b.pct!)[0];
  const say = hot ?? low;
  return (
    <section aria-labelledby="r-weeks">
      <SectionHead id="r-weeks" title={<span className="text-[18px]">Score by task, week by week</span>}>
        <span className="flex flex-wrap gap-x-4 gap-y-1"><Key dot="bg-emerald-600">Passed</Key><Key dot="bg-amber-500">Not passed</Key><Key dot="bg-sky-600">In progress</Key><Key dot="bg-slate-200">Not submitted</Key></span>
      </SectionHead>
      <div data-block className="rounded-xl border border-slate-200 bg-white px-3 pb-4 pt-4 sm:px-5">
        <ol onPointerLeave={() => setHot(null)} className="grid grid-cols-8 gap-y-5 xl:grid-cols-[repeat(16,minmax(0,1fr))]">
          {weeks.map(({ w, q, cols, passed, n }) => (
            <li key={w} aria-label={`Week ${w}, ${weekTitle(w)}`} className="min-w-0">
              <div className="relative flex h-28 items-stretch justify-center gap-[2px] border-b border-slate-300 px-0.5 sm:h-36 sm:gap-1.5 sm:px-2">
                {cols.map((c) => {
                  const bar = (
                    <span aria-hidden className={`relative flex w-full items-end rounded-t-[4px] transition-colors duration-150 ${hot?.id === c.id ? "bg-slate-300" : "bg-slate-100"}`}>
                      {c.pct !== null ? <span className={`w-full rounded-t-[4px] ${c.tone}`} style={{ height: `${Math.min(100, c.pct)}%` }} /> : c.tone && <span className={`h-2 w-full ${c.tone}`} />}
                    </span>
                  );
                  const on = { onPointerEnter: () => setHot(c), onFocus: () => setHot(c), onBlur: () => setHot(null) };
                  return c.open
                    ? <button key={c.id} type="button" onClick={c.open} {...on} aria-label={`${c.code}, ${c.name}: ${c.words}. Show it in the list`} className="focus-ring flex min-w-0 max-w-7 flex-1 rounded-t-[4px]">{bar}</button>
                    : <span key={c.id} role="img" aria-label={`${c.name}: ${c.words}`} onPointerEnter={() => setHot(c)} className="flex max-w-[62px] flex-1">{bar}</span>;
                })}
                {!q && <span aria-hidden className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-slate-500" style={{ bottom: `${rec.passMark}%` }} />}
              </div>
              <p className="mt-1.5 text-center font-mono text-[13px] tabular-nums text-slate-900">W{w}</p>
              <p className="text-center text-[12px] leading-tight text-slate-600">{q ? q.kind === "exam" ? "Exam" : <>Cap<span className="max-sm:hidden">stone</span></> : <><span aria-hidden>{passed}/{n}</span><span className="sr-only">{passed} of {n} passed</span></>}</p>
            </li>
          ))}
        </ol>
        <p className={`${note} flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1`}>
          <span className="min-w-0">
            {say ? <>{!hot && "Your lowest score: "}<span className="font-mono font-medium text-slate-900">{say.code}</span> {say.name}, <span className="font-medium text-slate-900">{say.words}</span>.</>
              : "Each column is one task. It fills to your score when you submit it."}
          </span>
          <span className="text-[13px] text-slate-600">Dashed line: the {rec.passMark}% pass mark. Under each week: tasks passed.</span>
        </p>
      </div>
    </section>
  );
}

/** ATT&CK coverage as a matrix: a group a tactic, a cell a technique, filled once a task that uses it is passed. */
export function AttackMatrix({ core, covered, all }: { core: RecordChapter[]; covered: string[]; all: string[] }) {
  const known = new Set(TACTICS.flatMap(([, t]) => t.map(([id]) => id)));
  const other = all.filter((id) => !known.has(id)).map((id): [string, string] => [id, ""]);
  const groups = [...TACTICS, ["Other techniques", other] as (typeof TACTICS)[number]]
    .map(([name, t]) => ({ name, t: t.filter(([id]) => all.includes(id)) })).filter((g) => g.t.length);
  const adds = (c: RecordChapter) => new Set((c.attack ?? []).filter((t) => !covered.includes(t))).size;
  const next = core.find((c) => !c.lab.passed && adds(c));
  if (!all.length) return null;
  return (
    <section aria-labelledby="r-attack">
      <SectionHead id="r-attack" title={<span className="text-[18px]">ATT&amp;CK techniques covered</span>}>
        <span className="flex gap-x-4"><Key dot="bg-emerald-600">Covered, {covered.length}</Key><Key dot="bg-slate-200">Not covered yet, {all.length - covered.length}</Key></span>
      </SectionHead>
      <div data-block className="rounded-xl border border-slate-200 bg-white px-4 pb-4 pt-4 sm:px-5">
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-6 xl:gap-4">
          {groups.map((g) => {
            const k = g.t.filter(([id]) => covered.includes(id)).length;
            return (
              <div key={g.name} className="mb-4 break-inside-avoid">
                <h3 className="flex items-baseline justify-between gap-2 border-b border-slate-300 pb-1 text-[14px] font-semibold text-slate-900">
                  {g.name}<span className="font-mono text-[13px] font-normal tabular-nums text-slate-600">{k}/{g.t.length}</span>
                </h3>
                <ul className="mt-1.5 space-y-[3px]">
                  {g.t.map(([id, name]) => {
                    const got = covered.includes(id);
                    return (
                      <li key={id} title={`In ${core.filter((c) => c.attack?.includes(id)).map(taskCode).join(", ")}`} className={`rounded-[4px] px-2 py-1 leading-[1.3] ${got ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"}`}>
                        <span className="flex items-center justify-between font-mono text-[12px]">{id}{got && <Icon name="check" size={12} strokeWidth={2.5} />}</span>
                        <span className="block text-[13px]">{name}</span>
                        <span className="sr-only">{got ? "covered" : "not covered yet"}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        <p className={`${note} !mt-1 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1`}>
          <span>{next ? <>A technique fills in once you pass a task that uses it. The next task that adds any is <Link href={chapterHref(next.id)} className={link}>{taskCode(next)}</Link>, with {adds(next)} new.</> : "Every technique in the programme is covered."}</span>
          <span className="text-[13px] text-slate-600">Names and tactics are MITRE ATT&amp;CK&apos;s, version 20.2. One that serves several tactics is listed under the first.</span>
        </p>
      </div>
    </section>
  );
}
