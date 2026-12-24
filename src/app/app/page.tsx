"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Bar, Card } from "@/components/ui/primitives";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { CountUp, ErrorState, LIST, PAGE_TITLE, RowLink, SectionHead, Status } from "@/components/app/page-bits";
import { YourClients } from "@/components/app/your-clients";
import { TiltStage } from "@/components/app/tilt-stage";
import { useCertificates, useRecord } from "@/components/app/use-record";
import { SkillBars } from "./reports/skill-bars";
import { tierLabel } from "@/components/credentials/certificate-sheet";
import { btnPrimary, btnSecondary } from "@/components/ui/forms";
import { Medal } from "@/components/app/medal";
import { Icon } from "@/components/ui/icon";
import { EXTRA_LABEL, WEEKS, chapterHref, coreOf, currentWeek, nextUp, progWeek, type NextUp } from "@/lib/desk";
import { useCachedQuery } from "@/lib/use-query";
import { deriveBadges, type Badge } from "@/lib/badges";
import { fmtDate, type Certificate, type RecordChapter } from "@/lib/record";
import { weekTitle } from "@/lib/desk-look";
import { TIERS, getChapter, labState, sealed, taskCode, taskName, type StepKind } from "@/lib/soc";

/** The step types, in the task sheet's own words (components/desk/task-sheet.tsx). */
const KIND: Record<StepKind, string> = { read: "Read", pick: "Choose one", multi: "Tick all", fill: "Fill in", verdict: "Verdict", write: "Write", query: "Search" };
const field = "text-[12px] uppercase tracking-[0.08em] text-[var(--stage-muted)]";

/** A task as the desk loads it: its steps with their type and points. One cached read per task; the record carries only counts. */
const useTask = (id: string) => useCachedQuery(`chapter:${id}`, () => getChapter(id)).data?.chapter;
/** The task's pass line, as the desk states it: the pass mark as a share of the task's own maximum. */
const passAt = (c: RecordChapter) => Math.ceil((c.lab.max * c.lab.passMark) / 100);

/** A list of rows that runs two abreast on a wide screen, so a row's state sits near its name. An odd last row takes both places. */
const PAIRS = "grid overflow-hidden rounded-xl border border-slate-200 bg-white [&>li]:-mt-px [&>li]:border-t [&>li]:border-slate-200 lg:grid-cols-2 lg:[&>li:nth-child(even)]:border-l lg:[&>li:last-child:nth-child(odd)]:col-span-2";
/** A section title at the page's size. */
const head = (t: string) => <span className="text-[18px]">{t}</span>;
/** A task's state as a fill, the same four everywhere on this page. */
const taskFill = (c: RecordChapter) => (c.lab.passed ? "bg-emerald-500" : sealed(c.lab) ? "bg-amber-500" : c.lab.done ? "bg-sky-600" : "bg-slate-300");

/** How many steps of each type a task has, as chips. Holds its height while the task loads, so the row does not jump. */
function Mix({ id }: { id: string }) {
  const steps = useTask(id)?.lab.steps.filter((s) => s.kind !== "read");
  const kinds = (Object.keys(KIND) as StepKind[]).map((k) => [k, steps?.filter((s) => s.kind === k).length ?? 0] as const).filter(([, n]) => n);
  return (
    <span className="flex min-h-[22px] flex-wrap gap-1.5">
      {kinds.map(([k, n]) => (
        <span key={k} className="rounded-md border border-slate-200 px-1.5 py-px text-[12px] text-slate-600"><span className="font-mono tabular-nums text-slate-900">{n}</span> {KIND[k]}</span>
      ))}
    </span>
  );
}

/** A task's steps as squares: met, not met, the one in hand, not reached. With the count beside it in mono. */
function StepMeter({ c }: { c: RecordChapter }) {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="flex gap-[3px]">
        {Array.from({ length: c.lab.steps }, (_, i) => {
          const a = c.steps.find((x) => x.n === i + 1);
          return <span key={i} className={`h-2 w-2 rounded-[2px] ${a ? (a.passed ? "bg-emerald-500" : "bg-amber-500") : "bg-slate-200"}`} />;
        })}
      </span>
      <span className="font-mono text-[12px] tabular-nums text-slate-600">{c.lab.done}/{c.lab.steps}<span className="sr-only"> steps done</span></span>
    </span>
  );
}

/** One task in a list: its id in mono, what it is, and its state in words. The whole row opens it on the desk. `mix` adds the step types. */
function Row({ c, title, sub, mix = false }: { c: RecordChapter; title: string; sub: string; mix?: boolean }) {
  const s = labState(c.lab);
  return (
    <RowLink href={chapterHref(c.id)} code={taskCode(c)} title={title} sub={sub} meta={mix ? <Mix id={c.id} /> : undefined}>
      <span className="flex flex-col gap-x-5 gap-y-1.5 sm:flex-row sm:items-center">{mix && <StepMeter c={c} />}<Status tone={s.tone}>{s.label}</Status></span>
    </RowLink>
  );
}

/**
 * The lead card's right side: the task sheet, small. The reading, then every step with its type and points, the one
 * in hand marked. Rows are drawn from the record's count at once ("Step 3") and take their wording when the task
 * arrives, at the same height. Under them, the score rule in the desk's words.
 */
function LeadSteps({ n }: { n: NextUp }) {
  const c = n.chapter;
  const steps = useTask(c.id)?.lab.steps;
  const sum = steps?.reduce((a, s) => a + s.pts, 0);
  return (
    <div data-block className="hidden min-w-0 flex-col border-l border-[var(--stage-hair)] @2xl:flex">
      <ol aria-label="This task, step by step" className="py-2.5 text-[13px]">
        {Array.from({ length: c.lab.steps + 1 }, (_, i) => {
          const step = steps?.find((s) => s.n === i);
          const answer = c.steps.find((x) => x.n === i);
          const here = i === n.step;
          return (
            <li key={i} aria-current={here ? "step" : undefined} className={`grid h-[30px] grid-cols-[18px_minmax(0,1fr)_auto_52px] items-center gap-x-2.5 px-5 ${here ? "bg-[var(--stage-active)] text-white" : answer ? "text-[var(--stage-text)]" : "text-[var(--stage-dim)]"}`}>
              <span className={`font-mono text-[12px] tabular-nums ${here ? "text-sky-300" : answer ? (answer.passed ? "text-emerald-400" : "text-amber-400") : "text-[var(--stage-muted)]"}`}>{i || "R"}</span>
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate">{i === 0 ? "Read the chapter" : step?.t ?? `Step ${i}`}</span>
                {step?.critical && <Icon name="alertTriangle" size={13} className="shrink-0 text-rose-400" />}
                {step?.critical && <span className="sr-only">Wrong here fails the task.</span>}
                {answer && <span className="sr-only">{answer.passed ? "Met." : "Not met."}</span>}
              </span>
              <span className={`whitespace-nowrap font-mono text-[11px] ${here ? "text-sky-300" : "text-[var(--stage-muted)]"}`}>{here ? "Up next" : i === 0 ? "" : step ? KIND[step.kind] : ""}</span>
              <span className="whitespace-nowrap text-right font-mono text-[12px] tabular-nums text-[var(--stage-muted)]">{i > 0 && step ? `${step.pts} pts` : ""}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-auto min-h-[38px] border-t border-[var(--stage-hair)] px-5 py-2.5 font-mono text-[12px] leading-[1.5] tabular-nums text-[var(--stage-muted)]">
        {sum !== undefined && c.lab.max > sum ? `${sum} from the steps, ${c.lab.max - sum} from your Inbox reply. ` : ""}You pass at {passAt(c)} of {c.lab.max}.
      </p>
    </div>
  );
}

/** A label and its figure on one line of the progress panel. */
function Fact({ label, value, href }: { label: string; value: string; href?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-[13px] text-slate-600">{href ? <Link href={href} className="focus-ring rounded-sm text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900">{label}</Link> : label}</dt>
      <dd className="font-mono text-[13px] font-medium tabular-nums text-slate-900">{value}</dd>
    </div>
  );
}

/** A tier's tasks as one bar, a segment a task: green passed, amber not passed, cobalt in progress, grey not started. */
function TierBar({ rows }: { rows: RecordChapter[] }) {
  return (
    <span aria-hidden className="flex gap-[2px]">
      {rows.map((c) => <span key={c.id} title={`${taskCode(c)}: ${labState(c.lab).label}`} className={`h-2.5 flex-1 rounded-[2px] ${taskFill(c)}`} />)}
    </span>
  );
}

/** The last five submitted tasks, in the side column. Places not filled yet are drawn, so a new account sees what will stand here. */
function Recent({ tasks }: { tasks: RecordChapter[] }) {
  return (
    <section aria-labelledby="recent" className="flex min-w-0 flex-1 flex-col">
      <SectionHead id="recent" title={head("Recent results")}>
        <Link href="/app/submissions" className="focus-ring rounded-sm font-medium text-sky-700 no-underline hover:underline">My Submissions</Link>
      </SectionHead>
      <ol data-block className={`${LIST} flex flex-1 flex-col`}>
        {tasks.map((c) => {
          const s = labState(c.lab);
          return (
            <li key={c.id} className="flex flex-1">
              <Link href={chapterHref(c.id)} className="row-link focus-ring grid min-h-14 w-full grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 px-4 py-2 no-underline focus-visible:outline-offset-[-2px]">
                <span className="rounded-md border border-slate-200 bg-slate-50 py-0.5 text-center font-mono text-[12px] font-medium text-slate-700">{taskCode(c)}</span>
                <span className="min-w-0">
                  <span className="row-title block truncate text-[14px] font-medium text-slate-900 transition-colors duration-150">{taskName(c)}</span>
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <Status tone={s.tone}>{s.label}</Status>
                    <span className="text-[12px] text-slate-600"><span className="sr-only">Submitted </span>{fmtDate(c.submittedAt ?? c.finishedAt)}{c.tries ? `, attempt ${c.tries + 1}` : ""}</span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
        {Array.from({ length: 5 - tasks.length }, (_, i) => (
          <li key={i} className="grid min-h-14 flex-1 grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 px-4">
            <span aria-hidden className="h-6 rounded-md border border-dashed border-slate-300" />
            {i === 0
              ? <span className="text-[13px] leading-[1.45] text-slate-600">{tasks.length ? "The next task you submit shows here." : <><span className="block font-medium text-slate-900">No task submitted yet</span>A task shows here once you have submitted it.</>}</span>
              : <span aria-hidden className="h-2 rounded-[2px] bg-slate-100" style={{ width: `${70 - i * 9}%` }} />}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Every badge on one shelf: earned ones first, then the ones furthest along. Derived from the record (lib/badges.ts), so 0 of n is a fact, not a placeholder. */
function BadgeShelf({ badges, earned }: { badges: Badge[]; earned: number }) {
  const rank = (b: Badge) => (b.earned ? 2 : b.have / b.need);
  return (
    <section aria-labelledby="badges">
      <SectionHead id="badges" title={head("Badges")}>
        <Link href="/app/badges" className="focus-ring rounded-sm font-medium text-sky-700 no-underline hover:underline">{earned} of {badges.length} earned</Link>
      </SectionHead>
      <ul data-block className="grid grid-cols-3 gap-x-2 gap-y-6 rounded-xl border border-slate-200 bg-white px-3 py-5 sm:grid-cols-5 lg:px-5 xl:grid-cols-[repeat(15,minmax(0,1fr))]">
        {[...badges].sort((a, b) => rank(b) - rank(a)).map((b) => (
          <li key={b.id} title={b.rule} className="flex min-w-0 flex-col items-center text-center">
            <Medal group={b.group} earned={b.earned} pct={(100 * b.have) / b.need} size={64} />
            <span className="mt-2 text-[13px] font-medium leading-[1.3] text-slate-900">{b.name}</span>
            <span className={`mt-1 text-[12px] ${b.earned ? "font-medium text-emerald-700" : "font-mono tabular-nums text-slate-600"}`}>{b.earned ? "Earned" : `${b.have} of ${b.need}`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Every certificate earned: the finish, in place of the suggested week. What it says next is only what exists here. */
function Finished({ certs, extras }: { certs: Certificate[]; extras: RecordChapter[] }) {
  const extra = extras.find((c) => !sealed(c.lab));
  return (
    <section aria-labelledby="finished" className="mb-10 mt-6">
      <div data-block className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-5 sm:px-6">
        <div className="min-w-0">
        <h2 id="finished" className="text-[22px] font-semibold tracking-[-0.015em] text-emerald-900">You have finished the programme</h2>
        <ul className="mt-2 text-[14px] leading-[1.6] text-slate-700">
          {certs.map((c) => <li key={c.tier}>{tierLabel(c.tier)} certificate{c.distinction ? ", with distinction" : ""}, issued {fmtDate(c.issuedAt)}</li>)}
        </ul>
        </div>
        <div className="flex flex-wrap gap-3 max-sm:w-full">
          <Link href="/app/certificate" className={`${btnPrimary} max-sm:w-full`}>Open your certificates</Link>
          <Link href="/app/cv" className={`${btnSecondary} max-sm:w-full`}>Open your CV</Link>
        </div>
      </div>
      <h3 className="mb-3 mt-8 text-[18px] font-semibold tracking-[-0.01em] text-slate-900">What to learn next</h3>
      <ul className={PAIRS}>
        {extra && <RowLink href={chapterHref(extra.id)} code={taskCode(extra)} title={EXTRA_LABEL} sub={taskName(extra)} />}
        <RowLink href="/app/lab" title="Home Lab" sub="Install a free SIEM on your own computer and search alerts in it" />
        <RowLink href="/app/career" title="Career" sub="The roles above L1 and what they do" />
        <RowLink href="/app/certification" title="Certification" sub="External certifications a new analyst commonly takes" />
        <RowLink href="/app/jobs" title="Matching Jobs" sub="Role profiles set against your passed tasks, and job-site searches" />
      </ul>
    </section>
  );
}

/** The dashboard: where you are, the next thing to do, how far through each tier, this week's chapters and your latest results. All from /me/record. */
export default function Dashboard() {
  const { rec, loading, failed, message, retry } = useRecord();
  const certs = useCertificates().data;
  const done = !!certs?.length && certs.every((c) => c.earned);
  const d = useMemo(() => {
    if (!rec) return null;
    const cs = coreOf(rec.chapters);
    const complete = cs.filter((c) => sealed(c.lab));
    const passed = cs.filter((c) => c.lab.passed);
    return {
      cs, passed: passed.length,
      steps: cs.reduce((a, c) => a + c.lab.done, 0),
      avg: complete.length ? Math.round(complete.reduce((a, c) => a + (100 * c.lab.score) / c.lab.max, 0) / complete.length) : null,
      techniques: new Set(passed.flatMap((c) => c.attack ?? [])).size,
      badges: deriveBadges(rec),
      next: nextUp(cs),
      extras: rec.chapters.filter((c) => c.extra),
      started: cs.some((c) => c.lab.done > 0),
      weeks: WEEKS,
      week: currentWeek(rec.startedAt),
      finished: cs.filter((c) => sealed(c.lab) && (c.submittedAt ?? c.finishedAt)).sort((a, b) => (b.submittedAt ?? b.finishedAt ?? 0) - (a.submittedAt ?? a.finishedAt ?? 0)).slice(0, 5),
    };
  }, [rec]);

  if (failed) return <div className="page-shell"><ErrorState message={message} onRetry={retry} /></div>;
  if (loading || !rec || !d) {
    return (
      <div className="page-shell animate-pulse" aria-busy="true">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="mt-2 h-4 w-80 max-w-full opacity-70" />
        <div className="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-8">
            <div className="h-[340px] rounded-xl bg-slate-300/70" />
            <SkeletonRows rows={3} className="animate-none" />
          </div>
          <Skeleton className="h-[380px] rounded-xl" />
        </div>
      </div>
    );
  }

  const total = d.cs.length;
  const pct = total ? Math.round((100 * d.passed) / total) : 0;
  const thisWeek = rec.chapters.filter((c) => progWeek(c.tier, c.week) === d.week);
  const first = rec.name ? rec.name.split(" ")[0] : "there";
  const earned = d.badges.filter((b) => b.earned).length;
  const n = d.next;
  const lead = !done || !!n;

  return (
    <div className="page-shell !pb-36">
      <header>
        <h1 className={PAGE_TITLE}>Good to see you, {first}.</h1>
        <p className="mt-1.5 text-[14px] leading-[1.55] text-slate-600">
          {done ? (n ? "Every certificate is earned. There is still a task to do." : "Every task, the capstone shift and the L1 triage exam are passed.") : <>{!n ? "Every task submitted" : d.started ? "Pick up where you left off" : "Not started yet"}. Week {Math.min(d.week, d.weeks)} of {d.weeks} suggested.</>}
        </p>
      </header>

      {done && <Finished certs={certs} extras={d.extras} />}

      {/* The two columns end level: the chart on the left and the results on the right share what height is over. With no lead card (all finished) the three stand side by side. */}
      <div className={`mt-6 grid grid-cols-1 gap-x-8 gap-y-10 ${lead ? "lg:grid-cols-[minmax(0,1fr)_360px]" : "lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_340px_360px]"}`}>
        <div className="flex min-w-0 flex-col gap-10">
          {/* The lead: the next thing to do, as the open alert of the queue, on the stage (tilt-stage.tsx). */}
          {lead && <TiltStage labelledBy="next">
            <div className="flex items-center justify-between gap-4 border-b border-[var(--stage-hair)] px-5 py-3 font-mono sm:px-6">
              <h2 id="next" className={field}>{n ? (d.started ? "Your next step" : "Your first step") : "Programme"}</h2>
              {n && <span className={`flex items-center gap-2 ${field}`}><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Open</span>}
            </div>
            {n ? (
              <div className="@container"><div className="grid @2xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div data-block className="px-5 pb-6 pt-5 sm:px-6">
                {n.chapter.taskId && <p className="font-mono text-[14px] font-medium text-sky-300">{n.chapter.taskId}</p>}
                <p className="font-display mt-1.5 max-w-[30ch] text-[24px] font-semibold leading-[1.18] tracking-[-0.02em] text-white sm:text-[26px]" style={{ textWrap: "balance" }}>
                  {n.chapter.taskId ? n.chapter.taskTitle ?? n.chapter.title : n.chapter.title}
                </p>
                <dl className="mt-5 font-mono text-[13px]">
                  {([
                    ["Chapter", n.chapter.title],
                    ["Tier", `${TIERS[n.chapter.tier]?.name ?? n.chapter.tier}${TIERS[n.chapter.tier] ? `, ${TIERS[n.chapter.tier].volume}` : ""}, week ${progWeek(n.chapter.tier, n.chapter.week)}`],
                  ] as const).map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[72px_minmax(0,1fr)] items-baseline gap-x-4 border-b border-[var(--stage-hair)] py-2">
                      <dt className={field}>{k}</dt>
                      <dd className="truncate">{v}</dd>
                    </div>
                  ))}
                  <div className="grid grid-cols-[72px_minmax(0,1fr)] items-baseline gap-x-4 border-b border-[var(--stage-hair)] py-2">
                    <dt className={field}>Marks</dt>
                    <dd>Pass at {passAt(n.chapter)} of {n.chapter.lab.max}</dd>
                  </div>
                  <div className="grid grid-cols-[72px_minmax(0,1fr)] items-baseline gap-x-4 py-2">
                    <dt className={field}>Step</dt>
                    <dd className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span className="text-white">{n.label}</span>
                      <span aria-hidden className="flex gap-1 @2xl:hidden">
                        {Array.from({ length: n.chapter.lab.steps }, (_, i) => {
                          const a = n.chapter.steps.find((x) => x.n === i + 1);
                          return <span key={i} className={`h-2.5 w-2.5 rounded-[2px] ${a ? (a.passed ? "bg-emerald-400" : "bg-amber-400") : i === n.chapter.lab.done ? "bg-white" : "bg-[#34467e]"}`} />;
                        })}
                      </span>
                    </dd>
                  </div>
                </dl>
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <Link href={n.href} className="btn-stage max-sm:w-full">{d.started ? "Continue" : "Start"}</Link>
                  <span className="font-mono text-[13px] tabular-nums text-[var(--stage-muted)]">{n.chapter.lab.done} of {n.chapter.lab.steps} task steps done</span>
                </div>
              </div>
              <LeadSteps n={n} />
              </div></div>
            ) : (
              <div className="px-5 pb-6 pt-5 sm:px-6">
                <p className="max-w-[60ch] text-[15px] leading-[1.6] text-white">You have submitted every task. Open the desk to see your scores or start again on a task you did not pass.</p>
                <Link href="/app/desk" className="btn-stage mt-5 max-sm:w-full">Open the Working Desk</Link>
              </div>
            )}
          </TiltStage>}

          <SkillBars chapters={rec.chapters} passMark={rec.passMark} />

        </div>

        {/* The side column: where the learner stands. One panel, one large figure, the rest inline. */}
        <div className={lead ? "flex min-w-0 flex-col gap-10" : "contents"}>
        <Card>
          <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-slate-900">Progress overview</h2>
          <div className="mt-4" role="img" aria-label={`${pct} percent of tasks passed, ${d.passed} of ${total}`}>
            <p className="flex items-baseline gap-2">
              <span className="font-mono text-[44px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-slate-900"><CountUp value={d.passed} /></span>
              <span className="font-mono text-[15px] tabular-nums text-slate-500">/ {total}</span>
              <span className="ml-auto font-mono text-[13px] font-medium tabular-nums text-slate-900"><CountUp value={pct} />%</span>
            </p>
            <p className="mt-1.5 text-[13px] text-slate-600">Tasks passed</p>
            <Bar draw pct={pct} tone="emerald" className="mt-3 !h-2" />
          </div>

          <div className="mt-6 space-y-4">
            {Object.entries(TIERS).map(([tier, t]) => {
              const rows = d.cs.filter((c) => c.tier === tier);
              if (!rows.length) return null;
              const k = rows.filter((c) => c.lab.passed).length;
              return (
                <div key={tier}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-4">
                    <span className="text-[13px] text-slate-600">{t.name}, {t.volume} tasks passed</span>
                    <span className="font-mono text-[13px] font-medium tabular-nums text-slate-900"><CountUp value={k} /> / {rows.length}</span>
                  </div>
                  <TierBar rows={rows} />
                </div>
              );
            })}
          </div>

          <dl className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            <Fact label="Task steps done" value={String(d.steps)} />
            <Fact label={`Average task score (pass mark ${rec.passMark})`} value={d.avg === null ? "None yet" : `${d.avg}%`} href="/app/reports" />
            <Fact label="Badges earned" value={`${earned} / ${d.badges.length}`} href="/app/badges" />
            <Fact label="ATT&CK techniques covered" value={String(d.techniques)} />
          </dl>
          {!d.started && (
            <div data-block className="mt-4 flex items-start gap-3 rounded-lg bg-slate-50 px-3.5 py-3">
              <span aria-hidden className="mt-1 grid shrink-0 grid-cols-3 gap-[3px]">
                {Array.from({ length: 6 }).map((_, i) => <span key={i} className="h-1.5 w-1.5 rounded-[1px] bg-slate-300" />)}
              </span>
              <p className="text-[13px] leading-[1.55] text-slate-600">
                <span className="block font-medium text-slate-900">Nothing answered yet</span>
                These fill in as you work the tasks.{n && <> <Link href={n.href} className="focus-ring rounded-sm font-medium text-sky-700 underline decoration-sky-700/30 underline-offset-2 hover:decoration-sky-700">Start with {n.chapter.taskId ?? "the first step"}</Link></>}
              </p>
            </div>
          )}
        </Card>
        <Recent tasks={d.finished} />
        </div>
      </div>

      <div className="mt-10 space-y-10">
      {!done && <section aria-labelledby="this-week">
        <SectionHead id="this-week" title={head(d.week >= 1 && d.week <= d.weeks ? `This week, week ${d.week} of ${d.weeks}: ${weekTitle(d.week)}` : "This week")}>
          <Link href="/app/calendar" className="focus-ring rounded-sm font-medium text-sky-700 no-underline hover:underline">Calendar</Link>
        </SectionHead>
        {/* The programme, a cell a week, a square a task. On a new account every square is empty: this is what fills in. */}
        <ol data-block aria-label="The suggested weeks" className="mb-3 grid grid-cols-8 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-16">
          {Array.from({ length: d.weeks }, (_, k) => {
            const w = k + 1;
            const tasks = d.cs.filter((c) => progWeek(c.tier, c.week) === w);
            // A week with no task (15, 16) draws its queue item (the capstone, the L1 triage exam) as its square.
            const q = tasks.length ? undefined : rec.queues?.find((x) => x.week === w);
            const now = w === d.week;
            return (
              <li key={w} aria-current={now ? "date" : undefined} title={weekTitle(w)} className={`-ml-px -mt-px border-l border-t border-slate-200 px-2 py-2.5 ${now ? "bg-sky-50 shadow-[inset_0_2px_0_#2644a8]" : "bg-white"}`}>
                <span className={`block font-mono text-[12px] tabular-nums ${now ? "font-semibold text-sky-800" : w < d.week ? "text-slate-900" : "text-slate-500"}`}>W{w}</span>
                <span aria-hidden className="mt-2 flex min-h-2 flex-wrap gap-[3px]">
                  {tasks.map((c) => <span key={c.id} className={`h-2.5 w-2.5 rounded-[2px] ${taskFill(c)}`} />)}
                  {q && <span title={q.title} className={`h-2.5 w-5 rounded-[2px] ${q.passed ? "bg-emerald-500" : q.live ? "bg-sky-600" : q.attempts.length ? "bg-amber-500" : "bg-slate-300"}`} />}
                </span>
                <span className="sr-only">{q ? `${q.title}, ${q.passed ? "passed" : q.live ? "in progress" : q.attempts.length ? "not passed yet" : "not started"}` : `${tasks.length} tasks, ${tasks.filter((c) => c.lab.passed).length} passed`}{now ? ", this week" : ""}</span>
              </li>
            );
          })}
        </ol>
        {thisWeek.length ? (
          <ul className={PAIRS}>{thisWeek.map((c) => <Row key={c.id} mix c={c} title={c.title} sub={c.extra ? `${EXTRA_LABEL}. ${taskName(c)}` : c.taskTitle || c.labTitle} />)}</ul>
        ) : (
          <p data-block className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-[14px] leading-[1.55] text-slate-700">
            {d.week > d.weeks ? `The ${d.weeks} suggested weeks have passed since you started on ${fmtDate(rec.startedAt)}. Open the Working Desk to carry on.` : rec.queues?.some((x) => x.week === d.week) ? <>This week has no chapter. Its work is <Link href={`/app/desk#${rec.queues.find((x) => x.week === d.week)!.id}`} className="focus-ring rounded-sm font-medium text-sky-700 no-underline hover:underline">{rec.queues.find((x) => x.week === d.week)!.title}</Link>, on the Working Desk.</> : "No chapters are suggested for this week."}
          </p>
        )}
        <div data-block className="mt-2.5 flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
          <p className="max-w-[64ch] text-[13px] leading-[1.55] text-slate-600">The weeks are a suggested pace from the day you started. A task opens when the earlier tasks of its tier are submitted.</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-600">
            {([["bg-slate-300", "Not started"], ["bg-sky-600", "In progress"], ["bg-emerald-500", "Passed"], ["bg-amber-500", "Not passed"]] as const).map(([dot, label]) => (
              <span key={label} className="flex items-center gap-1.5"><span aria-hidden className={`h-2 w-2 rounded-[2px] ${dot}`} />{label}</span>
            ))}
          </p>
        </div>
      </section>}

        <div className="empty:hidden [&_#your-clients]:text-[18px]"><YourClients /></div>

        <BadgeShelf badges={d.badges} earned={earned} />
      </div>
    </div>
  );
}
