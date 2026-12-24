"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, PageHead, Status } from "@/components/app/page-bits";
import { useRecord } from "@/components/app/use-record";
import { EXTRA_LABEL, WEEKS, chapterHref, progWeek } from "@/lib/desk";
import { TIERS, labState, taskCode } from "@/lib/soc";
import type { RecordChapter } from "@/lib/record";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayDiff = (a: Date, b: Date) => Math.round((midnight(a).getTime() - midnight(b).getTime()) / 86400000);
const iso = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const long = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function cellsOf(y: number, m: number): Date[] {
  const lead = new Date(y, m, 1).getDay();
  const total = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: total }, (_, i) => new Date(y, m, 1 - lead + i));
}

function ChapterLine({ c }: { c: RecordChapter }) {
  const s = labState(c.lab);
  return (
    <li>
      <Link href={chapterHref(c.id)} className="focus-ring -mx-2 flex min-h-11 items-baseline gap-x-3 rounded-md px-2 py-2.5 no-underline hover:bg-white">
        <span className="w-10 shrink-0 font-mono text-[12px] font-medium text-slate-500">{taskCode(c)}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium leading-snug text-slate-900">{c.taskTitle || c.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-slate-500">{TIERS[c.tier]?.name ?? c.tier}{c.extra && <span>{EXTRA_LABEL}</span>}<Status tone={s.tone}>{s.label}</Status></span>
        </span>
      </Link>
    </li>
  );
}

/**
 * The programme as a month calendar. A chapter belongs to a programme week, which runs seven days from the day you
 * started, so it sits on that week's first day and the week's days are tinted. The dates are a suggested pace.
 */
export default function CalendarPage() {
  const { rec, loading, failed, message, retry } = useRecord();
  const today = useMemo(() => midnight(new Date()), []);
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [selected, setSelected] = useState<Date>(today);

  const plan = useMemo(() => {
    if (!rec) return null;
    const start = midnight(new Date(rec.startedAt * 1000));
    const weeks = WEEKS;
    const byWeek = new Map<number, RecordChapter[]>();
    for (const c of rec.chapters) byWeek.set(progWeek(c.tier, c.week), [...(byWeek.get(progWeek(c.tier, c.week)) ?? []), c]);
    const weekOf = (d: Date) => { const i = dayDiff(d, start); const w = Math.floor(i / 7) + 1; return i >= 0 && w <= weeks ? w : 0; };
    const behind = [...byWeek.entries()].sort(([a], [b]) => a - b)
      .filter(([w]) => dayDiff(today, addDays(start, w * 7)) >= 0)
      .map(([w, cs]) => [w, cs.filter((c) => !c.extra && !c.lab.passed)] as const).filter(([, cs]) => cs.length);
    return { start, weeks, byWeek, weekOf, behind };
  }, [rec, today]);

  const cells = useMemo(() => cellsOf(cursor.y, cursor.m), [cursor]);
  const shift = (n: number) => { const d = new Date(cursor.y, cursor.m + n, 1); setCursor({ y: d.getFullYear(), m: d.getMonth() }); };

  if (failed) return <div className="page-shell !pb-36"><ErrorState message={message} onRetry={retry} /></div>;
  if (loading || !rec || !plan) {
    return (
      <div className="page-shell animate-pulse" aria-busy="true">
        <Skeleton className="h-7 w-40" /><Skeleton className="mt-2 h-4 w-96 max-w-full opacity-70" />
        <div className="mt-6 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="h-14" />
            <div className="grid grid-cols-7 gap-px border-t border-slate-200 bg-slate-200">{Array.from({ length: 35 }).map((_, i) => <div key={i} className="h-16 bg-white md:h-[112px]" />)}</div>
          </div>
          <div className="space-y-3"><Skeleton className="h-5 w-48" /><Skeleton className="h-3.5 w-64 opacity-70" /><Skeleton className="h-24 w-full" /></div>
        </div>
      </div>
    );
  }
  if (!rec.chapters.length) return <div className="page-shell space-y-6"><PageHead title="Calendar" /><EmptyState title="No chapters yet">The calendar fills in once chapters are available on the Working Desk.</EmptyState></div>;

  const selWeek = plan.weekOf(selected);
  const selChapters = selWeek ? plan.byWeek.get(selWeek) ?? [] : [];
  const selStart = selWeek ? addDays(plan.start, (selWeek - 1) * 7) : null;
  const navBtn = "pressable focus-ring flex h-11 items-center justify-center text-slate-600 hover:bg-slate-50 hover:text-slate-900 md:h-9";

  return (
    <div className="page-shell">
      <PageHead title="Calendar">
        {plan.weeks} weeks from the day you started, {short(plan.start)}. The dates are a suggested pace and never lock anything. A task opens when the earlier tasks of its tier are submitted.
      </PageHead>

      <div className="mt-6 grid grid-cols-1 items-start gap-x-8 gap-y-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* The month is one object, so it is the page's one card. */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-5">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] tabular-nums text-slate-900" aria-live="polite">{MONTHS[cursor.m]} {cursor.y}</h2>
            <div className="inline-flex items-center divide-x divide-slate-300 overflow-hidden rounded-md border border-slate-300">
              <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className={`${navBtn} w-11 md:w-9`}><Icon name="chevronLeft" size={16} /></button>
              <button type="button" onClick={() => { setCursor({ y: today.getFullYear(), m: today.getMonth() }); setSelected(today); }} className={`${navBtn} px-3.5 text-[13px] font-medium`}>Today</button>
              <button type="button" onClick={() => shift(1)} aria-label="Next month" className={`${navBtn} w-11 md:w-9`}><Icon name="chevronRight" size={16} /></button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-y border-slate-200">
            {DOW.map((d) => <div key={d} className="px-2 py-2 text-[12px] text-slate-500 max-md:text-center">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-px bg-slate-200">
            {cells.map((dt) => {
              const w = plan.weekOf(dt);
              const first = w > 0 && dayDiff(dt, plan.start) % 7 === 0;
              const cs = first ? plan.byWeek.get(w) ?? [] : [];
              // Weeks 15 and 16 hold no chapter: their queue item (the capstone, the L1 triage exam) sits on the first day.
              const q = first && !cs.length ? rec.queues?.find((x) => x.week === w) : undefined;
              const inMonth = dt.getMonth() === cursor.m;
              const isToday = iso(dt) === iso(today);
              const isSel = iso(dt) === iso(selected);
              return (
                <button key={iso(dt)} type="button" onClick={() => setSelected(dt)} aria-pressed={isSel}
                  aria-label={`${long(dt)}${w ? `, week ${w}` : ""}${cs.length ? `, ${cs.length} chapters start` : ""}${q ? `, ${q.title}` : ""}`}
                  className={`relative flex min-h-16 flex-col p-1.5 text-left outline-none transition-colors duration-150 hover:bg-slate-50 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600 md:min-h-[112px] md:p-2 ${w ? "bg-sky-100/40" : inMonth ? "bg-white" : "bg-slate-50"} ${isSel ? "z-10 ring-2 ring-inset ring-sky-700" : ""}`}>
                  <span className="flex w-full items-center justify-between gap-1 max-md:flex-col max-md:gap-0.5">
                    <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 font-mono text-[12px] tabular-nums ${isToday ? "bg-sky-700 font-semibold text-white" : inMonth ? "text-slate-900" : "text-slate-500"}`}>{dt.getDate()}</span>
                    {first && <span className="font-mono text-[11px] font-medium text-sky-800"><span className="md:hidden">W{w}</span><span className="max-md:hidden">Week {w}</span></span>}
                  </span>
                  {cs.length > 0 && (
                    <span className="mt-1.5 hidden w-full space-y-1 md:block">
                      {cs.slice(0, 3).map((c) => (
                        <span key={c.id} className="flex items-center gap-1.5 text-[12px] leading-tight text-slate-700">
                          <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${c.lab.passed ? "bg-emerald-500" : "bg-sky-600"}`} />
                          <span className="truncate">{c.title}</span>
                        </span>
                      ))}
                      {cs.length > 3 && <span className="block pl-3 text-[12px] text-slate-500">+{cs.length - 3} more</span>}
                    </span>
                  )}
                  {q && <span className="mt-1.5 flex w-full items-center gap-1.5 text-[12px] leading-tight text-slate-700 max-md:justify-center"><span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${q.passed ? "bg-emerald-500" : "bg-sky-600"}`} /><span className="truncate max-md:hidden">{q.kind === "exam" ? q.title : "Capstone shift"}</span></span>}
                  {cs.length > 0 && (
                    <span aria-hidden className="mt-1 flex w-full justify-center gap-1 md:hidden">
                      {cs.slice(0, 4).map((c) => <span key={c.id} className={`h-1.5 w-1.5 rounded-full ${c.lab.passed ? "bg-emerald-500" : "bg-sky-600"}`} />)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="border-t border-slate-200 px-4 py-2.5 text-[12px] text-slate-500 md:px-5">Tinted days are inside a programme week. A week&apos;s chapters sit on its first day, and so do the capstone and the L1 triage exam in the last two weeks.</p>
        </div>

        <div className="space-y-8">
          <section aria-labelledby="cal-day">
            <h2 id="cal-day" className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{long(selected)}</h2>
            {selWeek && selStart ? (
              <>
                <p className="mt-1 text-[13px] text-slate-600">{iso(selected) === iso(today) ? "Today" : dayDiff(selected, today) < 0 ? "Past" : "Ahead"}. Programme week {selWeek} of {plan.weeks}, {short(selStart)} to {short(addDays(selStart, 6))}.</p>
                <ul className="mt-2 divide-y divide-slate-200 border-y border-slate-200">
                  {selChapters.map((c) => <ChapterLine key={c.id} c={c} />)}
                  {(rec.queues ?? []).filter((q) => q.week === selWeek).map((q) => (
                    <li key={q.id}>
                      <Link href={`/app/desk#${q.id}`} className="focus-ring -mx-2 flex min-h-11 items-baseline gap-x-3 rounded-md px-2 py-2.5 no-underline hover:bg-white">
                        <span className="w-10 shrink-0 font-mono text-[12px] font-medium text-slate-500">{q.id}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-medium leading-snug text-slate-900">{q.title}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-slate-500">SOC 101<Status tone={q.passed ? "green" : q.live ? "steel" : q.attempts.length ? "amber" : "mute"}>{q.passed ? "Passed" : q.live ? "In progress" : q.attempts.length ? "Not passed yet" : "Not started"}</Status></span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="mt-2 rounded-lg bg-slate-50 px-3.5 py-3">
                <p className="text-[13px] font-semibold text-slate-900">{dayDiff(selected, plan.start) < 0 ? "Before you started" : "After the last suggested week"}</p>
                <p className="mt-0.5 text-[13px] leading-[1.55] text-slate-600">{iso(selected) === iso(today) ? "Today" : dayDiff(selected, today) < 0 ? "Past" : "Ahead"}. No tasks sit on this day.</p>
              </div>
            )}
          </section>

          <section aria-labelledby="cal-behind">
            <h2 id="cal-behind" className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">Behind</h2>
            {plan.behind.length ? (
              <>
                <p className="mt-1 text-[13px] leading-[1.55] text-slate-600">Tasks from weeks that have ended and are not passed yet. You can still do them.</p>
                {plan.behind.map(([w, cs]) => (
                  <div key={w} className="mt-4">
                    <p className="flex items-center gap-1.5 text-[12px] font-medium text-amber-800"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-amber-500" />Week {w}</p>
                    <ul className="mt-1 divide-y divide-slate-200 border-y border-slate-200">{cs.map((c) => <ChapterLine key={c.id} c={c} />)}</ul>
                  </div>
                ))}
              </>
            ) : <div className="mt-2 rounded-lg bg-slate-50 px-3.5 py-3">
                <p className="text-[13px] font-semibold text-slate-900">Nothing behind</p>
                <p className="mt-0.5 text-[13px] leading-[1.55] text-slate-600">Every task in a finished week is passed.</p>
              </div>}
          </section>
        </div>
      </div>
    </div>
  );
}
