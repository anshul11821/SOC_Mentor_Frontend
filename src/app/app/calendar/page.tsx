"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { btnSecondary, linkCls } from "@/components/ui/forms";
import { Skeleton } from "@/components/ui/skeleton";
import { BandFact, Block, PageBand, type Tone } from "@/components/app/page-band";
import { CountUp, EmptyState, ErrorState, LIST, RowLink, SectionHead, Status } from "@/components/app/page-bits";
import { StepSquares } from "@/components/app/step-squares";
import { useRecord } from "@/components/app/use-record";
import { EXTRA_LABEL, WEEKS, chapterHref, coreOf, currentWeek, progWeek } from "@/lib/desk";
import { TIERS, labState, sealed, taskCode, taskName, type CheckSummary } from "@/lib/soc";
import type { LearnerRecord, RecordChapter } from "@/lib/record";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayDiff = (a: Date, b: Date) => Math.round((midnight(a).getTime() - midnight(b).getTime()) / 86400000);
const long = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

type State = { tone: "mute" | "steel" | "green" | "amber"; label: string };
/** What a week holds beside its tasks: the knowledge check, the tier exam, a triage queue, the capstone, the L1 triage exam. */
interface Extra { id: string; title: string; sub: string; /** How it is passed, in the server's words. */ rule?: string; queue: boolean; state: State }
interface Week { w: number; start: Date; end: Date; tasks: RecordChapter[]; extras: Extra[]; /** green passed, amber not passed, cobalt this week, blank with nothing submitted. */ tone: Tone; /** Gone by with work still to submit and none of it failed: grey with an amber edge. */ late: boolean }

/** /me/record also sends the knowledge checks and the tier exams; the shared type does not name them yet. */
type Rec = LearnerRecord & { checks?: CheckSummary[]; exams?: CheckSummary[] };
const SOC101_FROM = progWeek("soc101", 1);

function extrasOf(rec: Rec, w: number): Extra[] {
  // The tier exams have no week of their own: they close the tier, as on the desk (week-extras.tsx).
  const checks = [...(rec.checks ?? []), ...(rec.exams ?? [])].filter((c) => (c.week ?? (c.tier === "soc100" ? SOC101_FROM - 1 : 14)) === w);
  return [
    ...checks.map((c): Extra => ({
      id: c.id, queue: false, title: c.title, sub: `${c.questions} questions, ${c.minutes ? `${c.minutes} minutes` : "no time limit"}, pass mark ${c.passMark}%`,
      state: c.passed ? { tone: "green", label: "Passed" } : c.live ? { tone: "steel", label: "In progress" } : c.bestScore !== null ? { tone: "amber", label: `Best ${c.bestScore}%` } : { tone: "mute", label: "Not taken" },
    })),
    ...(rec.queues ?? []).filter((q) => q.week === w).map((q): Extra => ({
      id: q.id, queue: true, title: q.title, rule: q.passRule, sub: `${q.alerts} alerts${q.minutes ? `, ${q.minutes} minutes` : ""}`,
      state: q.passed ? { tone: "green", label: "Passed" } : q.live ? { tone: "steel", label: "In progress" } : q.attempts.length ? { tone: "amber", label: "Not passed yet" } : { tone: "mute", label: "Not started" },
    })),
  ];
}

function weeksOf(rec: Rec, start: Date, now: number): Week[] {
  return Array.from({ length: WEEKS }, (_, i) => {
    const w = i + 1;
    const tasks = rec.chapters.filter((c) => progWeek(c.tier, c.week) === w);
    const extras = extrasOf(rec, w);
    const core = coreOf(tasks), queues = extras.filter((x) => x.queue);
    const passed = core.length ? core.every((c) => c.lab.passed) : queues.length > 0 && queues.every((q) => q.state.tone === "green");
    const lost = core.some((c) => sealed(c.lab) && !c.lab.passed);
    return { w, start: addDays(start, i * 7), end: addDays(start, i * 7 + 6), tasks, extras, tone: w === now ? "cobalt" : passed ? "green" : lost ? "amber" : "blank", late: w < now && !passed && !lost };
  });
}

/** Six rows from the month's first week, never from before the week you started, so no page of it is empty days. */
function gridOf(y: number, m: number, start: Date) {
  const first = new Date(y, m, 1 - new Date(y, m, 1).getDay());
  const mine = addDays(start, -start.getDay());
  const cut = first < mine;
  const next = new Date(y, m + 1, 1);
  const label = !cut ? `${MONTHS[m]} ${y}` : `${MONTHS[m]}${next.getFullYear() === y ? "" : ` ${y}`} and ${MONTHS[next.getMonth()]} ${next.getFullYear()}`;
  return { cut, label, cells: Array.from({ length: 42 }, (_, i) => addDays(cut ? mine : first, i)) };
}

/** The band's object: the 16 weeks as blocks, two deep. This week stands tallest; a week behind it wears its state. */
function WeekBlocks({ weeks, now }: { weeks: Week[]; now: number }) {
  return weeks.map(({ w, tone }, i) => (
    <Block key={w} x={10 + (i % 8) * 40} z={i < 8 ? -52 : 40} w={33} h={w === now ? 128 : w < now ? 66 : 42} d={38} tone={w === now ? "light" : tone} i={i}>
      <span className={`self-start pt-1.5 font-mono font-semibold leading-none ${w === now ? "text-[22px]" : "text-[13px]"}`}>{w}</span>
    </Block>
  ));
}

const STRIP: Record<Tone, string> = { blank: "bg-slate-200", green: "bg-emerald-500", amber: "bg-amber-400", cobalt: "bg-transparent", light: "", rose: "" };
const RIBBON: Record<Tone, string> = { blank: "bg-[#e1e9fc] text-sky-900", green: "bg-emerald-100 text-emerald-900", amber: "bg-amber-100 text-amber-900", cobalt: "bg-[var(--accent)] text-white", light: "", rose: "" };
/** A late week's bar in the month. */
const LATE = "bg-slate-100 text-slate-900 ring-[1.5px] ring-inset ring-amber-500";
const PIP = { mute: ["bg-slate-300", "bg-white/35"], steel: ["bg-sky-600", "bg-white"], green: ["bg-emerald-500", "bg-emerald-300"], amber: ["bg-amber-500", "bg-amber-300"] } as const;

/** One week of the 16: its number, the day it starts, and a mark for each task (square) and queue item (round). */
function WeekCell({ k, now, on, pick }: { k: Week; now: boolean; on: boolean; pick: () => void }) {
  const core = coreOf(k.tasks);
  const queues = k.extras.filter((x) => x.queue);
  const passed = core.filter((c) => c.lab.passed).length;
  return (
    <li className="min-w-0 border-l border-t border-slate-200">
      <button type="button" onClick={pick} aria-pressed={on} data-week={k.w}
        aria-label={`Week ${k.w}${now ? ", this week" : ""}, ${short(k.start)} to ${short(k.end)}${core.length ? `, ${passed} of ${plural(core.length, "task")} passed` : ""}${queues.map((q) => `, ${q.title}: ${q.state.label}`).join("")}`}
        className={`relative flex h-full min-h-[92px] w-full flex-col px-3 pb-3 pt-3.5 text-left outline-none transition-colors duration-150 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset ${now ? "bg-[var(--accent)] text-white focus-visible:ring-white" : "bg-white text-slate-900 hover:bg-slate-50 focus-visible:ring-sky-600"} ${on ? (now ? "ring-2 ring-inset ring-[#141f42]" : "z-10 ring-2 ring-inset ring-sky-700") : ""}`}>
        <span aria-hidden className={`absolute inset-x-0 top-0 ${k.late ? "h-[7px] border-2 border-amber-400 bg-white" : `h-[3px] ${STRIP[k.tone]}`}`} />
        <span className="flex w-full items-baseline justify-between gap-2">
          <span className="font-mono text-[20px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{k.w}</span>
          {now && <span className="text-[13px] font-medium leading-none">Now</span>}
        </span>
        <span className={`mt-1.5 whitespace-nowrap text-[13px] leading-none tabular-nums ${now ? "text-white" : "text-slate-600"}`}>{short(k.start)}</span>
        <span aria-hidden className="mt-auto flex flex-wrap gap-1 pt-3">
          {k.tasks.map((c) => <span key={c.id} className={`h-2.5 w-2.5 rounded-[2px] ${PIP[labState(c.lab).tone][+now]}`} />)}
          {queues.map((q) => <span key={q.id} className={`h-2.5 w-2.5 rounded-full ${PIP[q.state.tone][+now]}`} />)}
        </span>
      </button>
    </li>
  );
}

/** One task: what it is, its steps and its state. The row opens it on the desk. */
function TaskRow({ c, sub }: { c: RecordChapter; sub?: string }) {
  const s = labState(c.lab);
  return (
    <RowLink href={chapterHref(c.id)} code={taskCode(c)} title={taskName(c)} sub={`${c.extra ? `${EXTRA_LABEL}. ` : ""}${sub ?? c.title}`}>
      <span className="flex flex-col gap-y-1.5 sm:min-w-[164px]"><Status tone={s.tone}>{s.label}</Status><StepSquares c={c} /></span>
    </RowLink>
  );
}

function WeekRows({ k }: { k: Week }) {
  return (
    <ul className={LIST}>
      {k.tasks.map((c) => <TaskRow key={c.id} c={c} />)}
      {k.extras.map((x) => (
        <RowLink key={x.id} href={`/app/desk#${x.id}`} code={x.id.startsWith("SOC") ? "Exam" : x.id} title={x.title} sub={x.sub} meta={x.rule && <span className="block text-[13px] leading-[1.5] text-slate-600">To pass: {x.rule}</span>}>
          <Status tone={x.state.tone} className="sm:min-w-[164px]">{x.state.label}</Status>
        </RowLink>
      ))}
    </ul>
  );
}

const Mark = ({ cls, children }: { cls: string; children: string }) => <span className="inline-flex items-center gap-1.5"><span aria-hidden className={`h-2.5 w-2.5 ${cls}`} />{children}</span>;

/**
 * The programme against the calendar: the 16 weeks as one strip, what the chosen week asks for, and the month with
 * each programme week drawn across its days. A week runs seven days from the day you started. A suggested pace only.
 */
export default function CalendarPage() {
  const { rec, loading, failed, message, retry } = useRecord();
  const today = useMemo(() => midnight(new Date()), []);
  // Null until the learner picks: then the day in `opensOn` below.
  const [cur, setCursor] = useState<{ y: number; m: number } | null>(null);
  const [picked, setSelected] = useState<Date | null>(null);

  const plan = useMemo(() => {
    if (!rec) return null;
    const start = midnight(new Date(rec.startedAt * 1000));
    const now = Math.max(1, currentWeek(rec.startedAt, today.getTime()));
    const weeks = weeksOf(rec, start, now);
    const weekOf = (d: Date) => { const i = dayDiff(d, start); const w = Math.floor(i / 7) + 1; return i >= 0 && w <= WEEKS ? w : 0; };
    const behind = weeks.filter((k) => k.w < now).flatMap((k) => coreOf(k.tasks).filter((c) => !c.lab.passed).map((c) => ({ c, k })));
    return { start, now, weeks, weekOf, behind };
  }, [rec, today]);

  if (!rec || !plan || !rec.chapters.length)
    return (
      <div className="page-shell !pb-36">
        <PageBand title="Calendar">{WEEKS} weeks from the day you started. The dates are a suggested pace and never lock anything.</PageBand>
        <div className="mt-6">
          {failed && <ErrorState message={message} onRetry={retry} />}
          {rec && !rec.chapters.length && <EmptyState title="No chapters yet">The calendar fills in once chapters are available on the Working Desk.</EmptyState>}
          {loading && (
            <div className="animate-pulse space-y-8" aria-busy="true">
              <div className="h-[132px] rounded-xl border border-slate-200 bg-white" />
              <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
                <div className="space-y-3"><Skeleton className="h-5 w-48" /><Skeleton className="h-[240px] w-full rounded-xl" /></div>
                <div className="h-[560px] rounded-xl border border-slate-200 bg-white max-xl:hidden" />
              </div>
            </div>
          )}
        </div>
      </div>
    );

  const { start, now, weeks, weekOf, behind } = plan;
  const over = now > WEEKS;
  const thisWeek = weeks[now - 1];
  const last = weeks[WEEKS - 1].end;
  const core = coreOf(rec.chapters);
  const focus = over ? core : coreOf(thisWeek.tasks);
  const daysLeft = over ? 0 : dayDiff(thisWeek.end, today) + 1;
  // Today; once the 16 weeks are over, the first week still to pass, as today holds nothing.
  const opensOn = !over ? today : behind[0]?.k.start ?? weeks[WEEKS - 1].start;
  const selected = picked ?? opensOn;
  const cursor = cur ?? { y: opensOn.getFullYear(), m: opensOn.getMonth() };
  const month = gridOf(cursor.y, cursor.m, start);
  const sel = weekOf(selected) ? weeks[weekOf(selected) - 1] : null;
  // The weeks after the chosen one: one, or two where the weeks are short, so the list stands as tall as the month.
  const count = (k?: Week) => (k ? k.tasks.length + k.extras.length : 0);
  const coming = sel ? weeks.slice(sel.w, sel.w + (count(sel) + count(weeks[sel.w]) < 6 ? 2 : 1)) : [];
  const roomLeft = coming.reduce((a, k) => a + count(k), count(sel ?? undefined)) < 4;
  const at = cursor.y * 12 + cursor.m;
  const shift = (n: number) => { const d = new Date(cursor.y, cursor.m + n, 1); setCursor({ y: d.getFullYear(), m: d.getMonth() }); };
  const go = (d: Date) => { setSelected(d); setCursor({ y: d.getFullYear(), m: d.getMonth() }); };
  const navBtn = "pressable focus-ring flex h-11 items-center justify-center text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent md:h-9";
  const when = !sel ? "" : sel.w === now ? `This is your week: ${plural(daysLeft, "day")} left at the suggested pace.` : sel.w < now ? "This week has ended. Its tasks stay open to you." : `Starts in ${plural(dayDiff(sel.start, today), "day")}.`;

  return (
    <div className="page-shell !pb-36">
      <PageBand title="Calendar"
        object={<WeekBlocks weeks={weeks} now={now} />}
        action={<Link href={over ? "/app/desk" : `/app/desk#W${now}`} className="btn-stage">{over ? "Open the Working Desk" : `Open week ${now} on the desk`}</Link>}
        facts={<>
          <BandFact label={over ? "weeks, all past" : "your week"} value={<CountUp value={Math.min(now, WEEKS)} />} of={WEEKS} />
          {focus.length > 0 && <BandFact label={over ? "tasks passed" : "tasks passed this week"} value={focus.filter((c) => c.lab.passed).length} of={focus.length} />}
          {!over && <BandFact label={daysLeft === 1 ? "day left this week" : "days left this week"} value={daysLeft} />}
          <BandFact label={behind.length ? <a href="#cal-behind" className="focus-ring-stage rounded-sm text-white underline underline-offset-2">tasks behind</a> : "tasks behind"} value={behind.length} tone={behind.length ? "amber" : "plain"} />
          <BandFact label="suggested finish" value={short(last)} />
        </>}>
        {WEEKS} weeks from the day you started, {short(start)}. The dates are a suggested pace and never lock anything.
      </PageBand>

      <section aria-labelledby="cal-weeks" className="@container mt-7">
        <SectionHead id="cal-weeks" title="Your 16 weeks">
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <Mark cls="rounded-[2px] bg-emerald-500">Passed</Mark><Mark cls="rounded-[2px] bg-amber-500">Not passed</Mark><Mark cls="rounded-[2px] bg-sky-600">Started</Mark><Mark cls="rounded-[2px] bg-slate-300">Not started</Mark>{behind.length > 0 && <Mark cls="rounded-[2px] border-2 border-amber-500">Week behind</Mark>}<Mark cls="rounded-full border-2 border-slate-400">Triage queue, capstone or L1 exam</Mark>
          </span>
        </SectionHead>
        <div data-block className="grid overflow-hidden rounded-xl border border-slate-200 bg-white @[1000px]:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
          {(["soc100", "soc101"] as const).map((t) => {
            const mine = core.filter((c) => c.tier === t);
            const ks = weeks.filter((k) => (k.w < SOC101_FROM) === (t === "soc100"));
            return (
              <div key={t} className="min-w-0 overflow-hidden border-slate-200 bg-white last:border-t @[1000px]:last:border-l @[1000px]:last:border-t-0">
                <p className="flex items-baseline justify-between gap-3 px-3 py-2 text-[13px] text-slate-600">
                  <span><strong className="font-semibold text-slate-900">{TIERS[t].name}</strong> {TIERS[t].volume}</span>
                  <span className="whitespace-nowrap"><span className="font-mono tabular-nums text-slate-900">{mine.filter((c) => c.lab.passed).length}/{mine.length}</span> passed</span>
                </p>
                <ol className={`-ml-px grid grid-cols-4 ${t === "soc101" ? "@[640px]:grid-cols-6 @[1000px]:grid-cols-12" : ""}`}>
                  {ks.map((k) => <WeekCell key={k.w} k={k} now={k.w === now} on={k === sel} pick={() => go(k.w === now ? today : k.start)} />)}
                </ol>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-8 xl:grid-cols-2">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="cal-day">
            <SectionHead id="cal-day" title={sel ? `Week ${sel.w}, ${short(sel.start)} to ${short(sel.end)}` : long(selected)}>{sel && <>{long(selected)}{dayDiff(selected, today) === 0 ? ", today" : ""}</>}</SectionHead>
            {sel ? (
              <>
                <p className="-mt-1.5 mb-3 text-[14px] text-slate-600">{when}</p>
                <WeekRows k={sel} />
                {sel.w !== now && <Link href={`/app/desk#W${sel.w}`} className={`${btnSecondary} mt-3 max-sm:w-full`}>Open week {sel.w} on the desk</Link>}
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
                <p className="text-[15px] font-semibold text-slate-900">{dayDiff(selected, start) < 0 ? "Before you started" : "After the last suggested week"}</p>
                <p className="mt-0.5 text-[14px] leading-[1.55] text-slate-600">No tasks sit on this day.{dayDiff(selected, start) < 0 ? "" : ` The last week ended on ${short(last)}, and every open task can still be done.`}</p>
              </div>
            )}
          </section>
          {coming.map((k, i) => (
            <section key={k.w} aria-labelledby={`cal-next-${k.w}`}>
              <SectionHead id={`cal-next-${k.w}`} title={`${i ? "Then" : "After that"}, week ${k.w}`}>{short(k.start)} to {short(k.end)}</SectionHead>
              <WeekRows k={k} />
            </section>
          ))}
          {roomLeft && behind.length > 0 && (
            <section aria-labelledby="cal-first">
              <SectionHead id="cal-first" title="Still to pass">{behind.length > 3 && <a href="#cal-behind" className={linkCls}>All {behind.length} behind</a>}</SectionHead>
              <ul className={LIST}>{behind.slice(0, 3).map(({ c, k }) => <TaskRow key={c.id} c={c} sub={`Week ${k.w}. ${c.title}`} />)}</ul>
            </section>
          )}
        </div>

        <section aria-labelledby="cal-month" data-block className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white xl:max-h-[820px]">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <h2 id="cal-month" className="text-[16px] font-semibold tracking-[-0.01em] tabular-nums text-slate-900" aria-live="polite">{month.label}</h2>
            <div className="inline-flex shrink-0 items-center divide-x divide-slate-300 overflow-hidden rounded-md border border-slate-300">
              <button type="button" onClick={() => shift(-1)} disabled={at <= start.getFullYear() * 12 + start.getMonth()} aria-label="Previous month" className={`${navBtn} w-11 md:w-9`}><Icon name="chevronLeft" size={16} /></button>
              <button type="button" onClick={() => go(today)} className={`${navBtn} px-3.5 text-[14px] font-medium`}>Today</button>
              <button type="button" onClick={() => shift(1)} aria-label="Next month" className={`${navBtn} w-11 md:w-9`}><Icon name="chevronRight" size={16} /></button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-y border-slate-200">
            {DOW.map((d) => <div key={d} className="px-2.5 py-1.5 text-[13px] text-slate-600 max-md:px-0 max-md:text-center">{d}</div>)}
          </div>
          <div className="isolate -mt-px grid flex-1 grid-cols-7">
            {month.cells.map((dt, i) => {
              const w = weekOf(dt), k = w ? weeks[w - 1] : null;
              const day = k ? dayDiff(dt, k.start) : 0;
              // A programme week starts on the weekday you joined, so it breaks over two rows: drawn once a row, the
              // task codes on the longer piece (four days or more, so they always fit).
              const span = k && (day === 0 || i % 7 === 0) ? Math.min(7 - day, 7 - (i % 7)) : 0;
              const inMonth = month.cut ? dt >= start : dt.getMonth() === cursor.m;
              const isToday = dayDiff(dt, today) === 0, isSel = dayDiff(dt, selected) === 0;
              const queues = k?.extras.filter((x) => x.queue) ?? [];
              return (
                <button key={dt.getTime()} type="button" onClick={() => setSelected(dt)} aria-pressed={isSel} aria-current={isToday ? "date" : undefined}
                  aria-label={`${long(dt)}${w ? `, week ${w}` : ""}${k && day === 0 ? `${k.tasks.length ? `, ${plural(k.tasks.length, "task")} ${k.tasks.length === 1 ? "starts" : "start"}` : ""}${queues.map((q) => `, ${q.title}`).join("")}` : ""}`}
                  className={`relative flex min-h-[60px] flex-col border-t border-slate-200 p-1.5 [&:not(:nth-child(7n+1))]:border-l text-left outline-none transition-colors duration-150 hover:bg-slate-50 focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600 md:min-h-[74px] md:p-2 ${k && k === sel ? "bg-[#f1f5fe]" : "bg-white"} ${isSel ? "ring-2 ring-inset ring-sky-700" : ""}`}>
                  <span className={`inline-flex h-6 min-w-6 items-center justify-center whitespace-nowrap rounded-full px-1 font-mono text-[13px] tabular-nums self-center md:self-start ${isToday ? "bg-sky-700 font-semibold text-white" : inMonth ? "text-slate-900" : "text-slate-500"}`}>{dt.getDate()}{dt.getDate() === 1 && i > 0 && <span className="ml-1 max-md:hidden">{MONTHS[dt.getMonth()].slice(0, 3)}</span>}</span>
                  {k && span > 0 && (
                    <span aria-hidden style={{ width: `calc(${span * 100}% + ${span - 1 - (day === 0 ? 4 : 0) - (day + span === 7 ? 4 : 0)}px)` }}
                      className={`pointer-events-none absolute bottom-1.5 z-10 flex h-[22px] items-center gap-2.5 overflow-hidden whitespace-nowrap px-1.5 text-[13px] font-medium md:h-[26px] md:px-2.5 ${day === 0 ? "left-1 rounded-l-md" : "left-0"} ${day + span === 7 ? "rounded-r-md" : ""} ${k.late ? LATE : RIBBON[k.tone]}`}>
                      <span><span className="md:hidden">W{w}</span><span className="max-md:hidden">Week {w}</span></span>
                      {span >= 4 && [...k.tasks.map((c) => [taskCode(c), c.lab.passed] as const), ...queues.map((q) => [q.id === "CAP" ? "Capstone" : q.id === "L1" ? "L1 exam" : q.id, q.state.tone === "green"] as const)].map(([code, ok]) => (
                        <span key={code} className="inline-flex items-center gap-0.5 font-mono text-[12px]">{code}{ok && <Icon name="check" size={12} strokeWidth={2.6} />}</span>
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="border-t border-slate-200 px-4 py-2.5 text-[13px] leading-[1.5] text-slate-600">Each bar is one programme week with its tasks. A task opens when the earlier tasks of its tier are submitted.</p>
        </section>
      </div>

      {behind.length > 0 && (
        <section aria-labelledby="cal-behind" className="mt-10">
          <SectionHead id="cal-behind" title={`${plural(behind.length, "task")} behind`}>From weeks that have ended and not passed yet. You can still do them.</SectionHead>
          <ul className="grid grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white xl:grid-cols-2 [&>li]:-mt-px [&>li]:border-t [&>li]:border-slate-200 xl:[&>li:nth-child(even)]:border-l">
            {behind.map(({ c, k }) => <TaskRow key={c.id} c={c} sub={`Week ${k.w}, ended ${short(k.end)}. ${c.title}`} />)}
          </ul>
        </section>
      )}
    </div>
  );
}
