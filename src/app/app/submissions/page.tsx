"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { linkCls } from "@/components/ui/forms";
import { SkeletonRows } from "@/components/ui/skeleton";
import { BandFact, Block, Leaf, PageBand, type Tone } from "@/components/app/page-band";
import { CountUp, EmptyState, ErrorState, LIST, RowLink, SectionHead, Status } from "@/components/app/page-bits";
import { StepSquares } from "@/components/app/step-squares";
import { SCORE_EXPLAINED, ScoreTable } from "@/components/app/score-table";
import { useRecord } from "@/components/app/use-record";
import { EXTRA_LABEL, chapterHref, coreOf, currentStep, progWeek, stepHref } from "@/lib/desk";
import { fmtDate, type LearnerRecord, type RecordChapter } from "@/lib/record";
import { queueBest } from "@/components/desk/queue-screen";
import { TIERS, labState, sealed, taskCode, taskName, type CheckSummary } from "@/lib/soc";

type Group = "failed" | "open" | "passed" | "waiting";
const groupOf = (c: RecordChapter): Group => (sealed(c.lab) ? (c.lab.passed ? "passed" : "failed") : c.lab.done ? "open" : "waiting");
const FILTERS: [Group | "all", string][] = [["all", "All"], ["failed", "Not passed"], ["open", "In progress"], ["passed", "Passed"], ["waiting", "Not started"]];

const pts = (n: number) => (Math.round(n * 10) / 10).toString();
/** The task's pass line in points, as the desk and the dashboard state it. */
const passAt = (c: RecordChapter) => Math.ceil((c.lab.max * c.lab.passMark) / 100);

interface Lost { n: number | null; kind: string; lost: number }
/** Where the points of a submitted task went, dearest first. From its score table, or its steps on an API without one. */
function lostOf(c: RecordChapter): Lost[] {
  const rows: Lost[] = c.items?.length
    ? c.items.map((i) => ({ n: (i as { n?: number | null }).n ?? null, kind: i.kind, lost: i.worth - i.earned }))
    : c.steps.map((s) => ({ n: s.n, kind: s.kind, lost: s.pts - s.score }));
  return rows.filter((r) => r.lost > 0).sort((a, b) => b.lost - a.lost);
}
const KINDS: Record<string, string> = { write: "Written steps", msg: "Mail replies", query: "Search steps", fill: "Fill-in steps", pick: "Choose-one steps", multi: "Tick-all steps", verdict: "Verdict steps", read: "Readings" };
/** The kind of step that cost the most over a set of tasks, in one sentence. */
function dearest(cs: RecordChapter[]): string {
  const by = new Map<string, number>();
  let all = 0;
  for (const l of cs.flatMap(lostOf)) { all += l.lost; by.set(l.kind, (by.get(l.kind) ?? 0) + l.lost); }
  const [top, second] = [...by].sort((a, b) => b[1] - a[1]);
  if (!top) return "Every point earned";
  return second?.[1] === top[1] ? `${pts(all)} points lost` : `${KINDS[top[0]] ?? top[0]} cost the most: ${pts(top[1])} of the ${pts(all)} points lost.`;
}

/** The band's object: a file drawer, a folder for every task, T1.1 at the front. Its tab carries the task's state. */
const FOLDER: Record<Group, Tone> = { passed: "green", failed: "amber", open: "cobalt", waiting: "blank" };
const TAB: Record<Group, string> = { passed: "bg-emerald-400 text-emerald-950", failed: "bg-amber-400 text-amber-950", open: "bg-[#7f9ef5] text-[#0f1b45]", waiting: "bg-[#40589f] text-[#d5def5]" };
function Drawer({ cs }: { cs: RecordChapter[] }) {
  const gap = 200 / Math.max(1, cs.length);
  return (
    <>
      <Block x={30} y={0} z={0} w={6} h={58} d={216} tone="cobalt" />
      {cs.map((c, i) => (
        <Leaf key={c.id} x={40} z={98 - i * gap} w={226} h={92} tone={FOLDER[groupOf(c)]} i={Math.floor((cs.length - i) / 3)}>
          <span className={`absolute bottom-full grid h-[17px] w-[42px] place-items-center rounded-t-[5px] font-mono text-[11px] font-semibold leading-none ${TAB[groupOf(c)]}`} style={{ left: 4 + (i % 5) * 44 }}>{taskCode(c)}</span>
        </Leaf>
      ))}
      <Block x={270} y={0} z={0} w={6} h={58} d={216} tone="cobalt" />
      <Block x={30} y={0} z={110} w={246} h={66} d={7} tone="cobalt">
        <span className="h-3 w-20 rounded-full border-2 border-white/70" />
      </Block>
    </>
  );
}

/** A submitted task's points on one bar: what was earned, then what each lost item cost, against the pass line. */
function MarksBar({ c, lost }: { c: RecordChapter; lost: Lost[] }) {
  const line = (100 * passAt(c)) / c.lab.max;
  return (
    <span role="img" aria-label={`${c.lab.score} of ${c.lab.max} points, pass at ${passAt(c)}`} title={`Pass at ${passAt(c)} of ${c.lab.max}`} className="relative block h-3">
      <span className="flex h-full gap-[2px] overflow-hidden rounded-[3px]">
        <span className="bg-emerald-500" style={{ flexGrow: c.lab.score }} />
        {lost.map((l, i) => <span key={i} className="bg-amber-300" style={{ flexGrow: l.lost }} />)}
      </span>
      <span aria-hidden className="absolute -inset-y-1 w-0.5 rounded-full bg-slate-900" style={{ left: `${line}%` }} />
    </span>
  );
}

/** One submitted task: its score and how far it is from the pass line, where the points went, and the table behind it. */
function ScoredRow({ c }: { c: RecordChapter }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const lost = lostOf(c), short = passAt(c) - c.lab.score;
  return (
    <li>
      <div className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-x-4 gap-y-2.5 px-4 py-3 @[760px]:grid-cols-[52px_128px_minmax(0,1fr)_minmax(0,290px)] @[760px]:gap-y-1 @[1080px]:grid-cols-[52px_128px_minmax(0,1fr)_minmax(0,340px)_172px_184px] @[1080px]:gap-x-5">
        <span className="w-[52px] rounded-md border border-slate-200 bg-slate-50 py-0.5 text-center font-mono text-[13px] font-medium text-slate-700">{taskCode(c)}</span>
        <span className="flex flex-wrap items-baseline gap-x-3 @[760px]:block" title={SCORE_EXPLAINED}>
          <span className="block font-mono text-[18px] font-semibold leading-tight tracking-[-0.02em] tabular-nums text-slate-900">{pts(c.lab.score)}<span className="text-[13px] font-normal text-slate-600">/{c.lab.max}</span></span>
          <Status tone={c.lab.passed ? "green" : "amber"} className="!text-[13px]">{c.lab.passed ? "Passed" : c.lab.autofail ? "Not passed" : `${pts(short)} short of ${passAt(c)}`}</Status>
          <span className="sr-only">{SCORE_EXPLAINED}</span>
        </span>
        <span className="col-start-2 min-w-0 @[760px]:col-start-auto">
          <Link href={chapterHref(c.id)} className="focus-ring block rounded-sm text-[15px] font-medium leading-snug text-slate-900 no-underline hover:text-sky-700 @[760px]:truncate">{taskName(c)}</Link>
          <span className="block truncate text-[13px] text-slate-600">{c.extra ? `${EXTRA_LABEL}. ` : ""}{c.title}</span>
        </span>
        <span className="col-start-2 min-w-0 @[760px]:col-start-auto">
          <MarksBar c={c} lost={lost} />
          <span className="mt-1.5 block text-[13px] leading-[1.45] text-slate-600">
            {c.lab.autofail && <span className="font-medium text-amber-800">A critical alert was missed, which fails the task. </span>}
            {lost.length ? <>Lost {lost.slice(0, 3).map((l, i) => (
              <span key={i}>{i ? ", " : ""}<span className="font-mono tabular-nums text-slate-900">{pts(l.lost)}</span> on {l.n === null ? "the Mail reply" : c.lab.passed ? `step ${l.n}` : <Link href={stepHref(c.id, l.n)} className={`${linkCls} whitespace-nowrap`}>step {l.n}</Link>}</span>
            ))}{lost.length > 3 ? ` and ${lost.length - 3} more` : ""}</> : "Every point earned"}
          </span>
        </span>
        <span className="text-[13px] leading-[1.45] text-slate-600 col-start-2 @[760px]:col-start-3 @[1080px]:col-start-auto">
          <span className="@[1080px]:block">{TIERS[c.tier]?.name ?? c.tier}, week {progWeek(c.tier, c.week)}</span><span className="@[1080px]:hidden">. </span>
          <span>Attempt {c.tries + 1}{c.submittedAt ? <>, <span className="sr-only">submitted </span><span className="whitespace-nowrap font-mono tabular-nums">{fmtDate(c.submittedAt)}</span></> : ""}</span>
        </span>
        <span className="flex flex-wrap items-center justify-between gap-x-5 col-span-2 @[760px]:col-span-1 @[760px]:col-start-4 @[1080px]:col-start-auto @[1080px]:flex-col @[1080px]:items-start">
          <Link href={chapterHref(c.id)} className="focus-ring inline-flex min-h-11 items-center rounded-sm text-[13px] font-medium text-sky-700 no-underline hover:underline md:min-h-6">Open in desk</Link>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={id} className="focus-ring inline-flex min-h-11 items-center gap-1 rounded-sm text-[13px] font-medium text-sky-700 hover:underline md:min-h-6">
            How this score was made<Icon name="chevronDown" size={14} className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
          </button>
        </span>
      </div>
      {open && <div id={id} className="border-t border-slate-200"><ScoreTable c={c} /></div>}
    </li>
  );
}

const TWO = "grid grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white @[1080px]:grid-cols-2 [&>li]:-mt-px [&>li]:border-t [&>li]:border-slate-200 @[1080px]:[&>li:nth-child(even)]:border-l";

/** A task with no score yet: started, or still to start. The row goes to the step in hand. */
function OpenRow({ c }: { c: RecordChapter }) {
  const step = currentStep(c), s = labState(c.lab);
  return (
    <RowLink href={step ? stepHref(c.id, step) : chapterHref(c.id)} code={taskCode(c)} title={taskName(c)} sub={`${TIERS[c.tier]?.name ?? c.tier}, week ${progWeek(c.tier, c.week)}. ${c.extra ? `${EXTRA_LABEL}. ` : ""}${c.title}`}>
      <span className="flex flex-col gap-y-1.5 sm:min-w-[164px]">
        <Status tone={s.tone}>{c.lab.done ? (step ? `Continue at step ${step}` : "Submit it for a score") : s.label}{c.tries > 0 ? `, attempt ${c.tries + 1}` : ""}</Status>
        <StepSquares c={c} />
      </span>
    </RowLink>
  );
}

/** /me/record also sends the knowledge checks and the tier exams; the shared type does not name them yet. */
type Rec = LearnerRecord & { checks?: CheckSummary[]; exams?: CheckSummary[] };

/** The marked things that are not tasks, each with its best result. A row opens it on the desk. */
function Beside({ rec }: { rec: Rec }) {
  const rows = [
    ...[...(rec.checks ?? []), ...(rec.exams ?? [])].filter((c) => c.bestScore !== null).map((c) => ({ id: c.id, code: c.kind === "exam" ? "Exam" : c.id, title: c.title, best: c.bestScore, passed: !!c.passed })),
    ...(rec.queues ?? []).filter((q) => q.attempts.length > 0).map((q) => ({ id: q.id, code: q.id, title: q.title, best: queueBest(q), passed: !!q.passed })),
  ];
  if (!rows.length) return null;
  return (
    <section aria-labelledby="g-beside">
      <SectionHead id="g-beside" title="Checks, exams and alert queues">Best result. They do not change your task marks.</SectionHead>
      <ul className={LIST}>
        {rows.map((r) => (
          <RowLink key={r.id} href={chapterHref(r.id)} code={r.code} title={r.title}>
            <span className="flex items-center gap-3"><span className="font-mono text-[13px] tabular-nums text-slate-900">{r.best}%</span><Status tone={r.passed ? "green" : "amber"} className="!text-[13px]">{r.passed ? "Passed" : "Not passed"}</Status></span>
          </RowLink>
        ))}
      </ul>
    </section>
  );
}

/** Every task as a record, by its state: what to do again first, then what is open, passed and still to start. */
export default function SubmissionsPage() {
  const { rec, loading, failed, message, retry } = useRecord();
  const [filter, setFilter] = useState<Group | "all">("all");
  // The desk's order: programme week, then the task's place in it.
  const cs = useMemo(() => [...(rec?.chapters ?? [])].sort((a, b) => progWeek(a.tier, a.week) - progWeek(b.tier, b.week) || a.tier.localeCompare(b.tier) || a.n - b.n), [rec]);
  const core = coreOf(cs);
  const of = (g: Group) => cs.filter((c) => groupOf(c) === g);
  const count = (g: Group | "all") => (g === "all" ? cs.length : of(g).length);
  const show = count(filter) ? filter : "all";
  const started = cs.some((c) => c.lab.done > 0);
  const tasks = (n: number) => `${n} ${n === 1 ? "task" : "tasks"}`;

  const section = (g: Group, title: string, note: React.ReactNode, body: (list: RecordChapter[]) => React.ReactNode) => {
    const list = of(g);
    if (!list.length || (show !== "all" && show !== g)) return null;
    return (
      <section key={g} aria-labelledby={`g-${g}`} className="@container">
        <SectionHead id={`g-${g}`} title={<>{title} <span className="ml-1 font-mono text-[14px] font-normal tabular-nums text-slate-600">{list.length}</span></>}>{note}</SectionHead>
        {body(list)}
      </section>
    );
  };
  const scored = (list: RecordChapter[]) => <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">{list.map((c) => <ScoredRow key={c.id} c={c} />)}</ul>;
  const rows = (list: RecordChapter[]) => <ul className={TWO}>{list.map((c) => <OpenRow key={c.id} c={c} />)}</ul>;

  return (
    <div className="page-shell !pb-36">
      <PageBand title="My Submissions"
        action={<Link href="/app/desk" className="btn-stage">Open the Working Desk</Link>}
        object={rec && cs.length > 0 && <Drawer cs={core} />}
        facts={rec && <>
          <BandFact label="tasks submitted" value={<CountUp value={core.filter((c) => sealed(c.lab)).length} />} of={core.length} />
          <BandFact label="passed" value={core.filter((c) => c.lab.passed).length} tone={core.some((c) => c.lab.passed) ? "green" : "plain"} />
          <BandFact label="not passed" value={core.filter((c) => groupOf(c) === "failed").length} tone={core.some((c) => groupOf(c) === "failed") ? "amber" : "plain"} />
          <BandFact label="steps answered" value={core.reduce((a, c) => a + c.lab.done, 0)} of={core.reduce((a, c) => a + c.lab.steps, 0)} />
        </>}>
        The first answer to a step stands. A score shows once you submit the task, and the platform works it out from your answers.{" "}
        <Link href="/app/guide#marking">How tasks are marked</Link>
      </PageBand>

      <div className="mt-6">
        {failed && <ErrorState message={message} onRetry={retry} />}
        {loading && <SkeletonRows rows={8} />}
        {rec && !cs.length && <EmptyState quiet title="No tasks yet">Your tasks appear here once chapters are available on the Working Desk.</EmptyState>}
        {rec && !started && cs.length > 0 && (
          <p className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-[14px] leading-[1.55] text-slate-600">
            <strong className="font-semibold text-slate-900">You have not started a task yet.</strong> Each step you answer on the Working Desk appears here under its task, and its score once you submit. <Link href={chapterHref(cs[0].id)} className={linkCls}>Start with {taskCode(cs[0])}</Link>
          </p>
        )}

        {started && (
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div role="group" aria-label="Show tasks by state" className="flex flex-wrap gap-2">
            {FILTERS.map(([g, label]) => (
              <button key={g} type="button" aria-pressed={show === g} disabled={!count(g)} onClick={() => setFilter(g)}
                className={`pressable focus-ring inline-flex h-11 items-center gap-2 rounded-md border px-3.5 text-[14px] font-medium disabled:cursor-not-allowed disabled:opacity-55 md:h-10 ${show === g ? "border-sky-700 bg-sky-700 text-white" : "border-slate-300 bg-white text-slate-900 enabled:hover:bg-slate-50"}`}>
                {label}<span className={`font-mono text-[13px] tabular-nums ${show === g ? "text-white" : "text-slate-600"}`}>{count(g)}</span>
              </button>
            ))}
          </div>
          {cs.some((c) => sealed(c.lab)) && (
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-600">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-4 rounded-[2px] bg-emerald-500" />Points earned</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-4 rounded-[2px] bg-amber-300" />Points lost</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-4 w-0.5 rounded-full bg-slate-900" />Pass line</span>
            </p>
          )}
          </div>
        )}

        <div className="mt-7 space-y-10">
          {section("failed", "Not passed", dearest(of("failed")), (list) => (
            <>
              {scored(list)}
              <p className="mt-3 text-[13px] leading-[1.55] text-slate-600">To do a task again, open it in the desk and start it again: its answers are cleared and the attempt is counted.</p>
            </>
          ))}
          {section("open", "In progress", "No score until you submit", rows)}
          {section("passed", "Passed", dearest(of("passed")), scored)}
          {rec && <Beside rec={rec} />}
          {section("waiting", "Not started", `${tasks(coreOf(of("waiting")).length)}${of("waiting").some((c) => c.extra) ? ` and ${of("waiting").filter((c) => c.extra).length} extra practice` : ""} still to start`, rows)}
        </div>
      </div>
    </div>
  );
}
