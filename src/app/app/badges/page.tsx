"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Bar } from "@/components/ui/primitives";
import { Skeleton } from "@/components/ui/skeleton";
import { btnPrimary } from "@/components/ui/forms";
import { CountUp, ErrorState, PageHead, SectionHead, Stat } from "@/components/app/page-bits";
import { Medal } from "@/components/app/medal";
import { useRecord } from "@/components/app/use-record";
import { deriveBadges, type Badge } from "@/lib/badges";
import { fmtDate } from "@/lib/record";
import { coreOf } from "@/lib/desk";

/** The medal tilts a few degrees on a hover-capable pointer only. CSS 3D, transform only, off for reduced motion. */
const TILT =
  "[perspective:500px] [&>*]:transition-transform [&>*]:duration-200 [&>*]:ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:[&>*]:transition-none " +
  "[@media(hover:hover)_and_(pointer:fine)]:group-hover/tile:[&>*]:[transform:rotateX(8deg)_rotateY(-12deg)] motion-reduce:[@media(hover:hover)_and_(pointer:fine)]:group-hover/tile:[&>*]:[transform:none]";

/** One badge: its medal, the rule that earns it, and where the learner stands on that rule. */
function Tile({ b }: { b: Badge }) {
  const pct = (100 * b.have) / b.need;
  return (
    <li id={b.id} data-block className="group/tile flex scroll-mt-4 gap-4 bg-white px-4 py-4 target:bg-sky-50 sm:px-5">
      <div className={`shrink-0 ${TILT}`}><div className="h-16 w-16"><Medal group={b.group} earned={b.earned} pct={pct} size={64} /></div></div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <h3 className="text-[14px] font-semibold text-slate-900">{b.name}</h3>
          {b.earned
            ? <p className="text-[12px] font-medium text-emerald-700">Earned{b.at ? <span className="font-mono tabular-nums text-slate-500"> {fmtDate(b.at)}</span> : ""}</p>
            : <p className="font-mono text-[12px] tabular-nums text-slate-600">{b.have} of {b.need}</p>}
        </div>
        <p className="mt-0.5 text-[13px] leading-[1.5] text-slate-600">{b.rule}</p>
        {b.parts && (
          <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
            {b.parts.map((p) => (
              <li key={p.label} className={`inline-flex items-center gap-1 ${p.done ? "text-emerald-700" : "text-slate-500"}`}>
                {p.done ? <Icon name="check" size={12} strokeWidth={2.5} /> : <span aria-hidden className="h-1.5 w-1.5 rounded-full border border-slate-400" />}{p.label}<span className="sr-only">{p.done ? ", passed" : ", not passed"}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2.5 flex items-center gap-3">
          {!b.earned && <div className="min-w-0 flex-1" role="img" aria-label={`${b.have} of ${b.need}`}><Bar pct={pct} /></div>}
          <span className="rounded-md border border-slate-200 px-1.5 py-px text-[12px] text-slate-600">{b.group}</span>
        </div>
      </div>
    </li>
  );
}

/** Badges: worked out from the record each time this page opens. Nothing is stored or awarded by hand. */
export default function BadgesPage() {
  const { rec, loading, failed, message, retry } = useRecord();
  const badges = useMemo(() => (rec ? deriveBadges(rec) : null), [rec]);
  const earned = badges?.filter((b) => b.earned) ?? [];
  const inProgress = badges?.filter((b) => !b.earned && b.have > 0) ?? [];
  const open = badges?.filter((b) => !b.earned && b.have === 0) ?? [];
  const passedTasks = coreOf(rec?.chapters ?? []).filter((c) => c.lab.passed).length;
  const ordered = [...earned, ...inProgress, ...open];

  return (
    <div className="page-shell !pb-36">
      <PageHead title="Badges" aside={<Link href="/app/desk" className={btnPrimary}>Open the Working Desk</Link>}>
        Each badge is worked out from your task record the moment you open this page, so it always matches your work.
        Tasks are checked automatically on data written for this platform. No person awards or reviews badges.
      </PageHead>

      {failed && <div className="mt-6"><ErrorState message={message} onRetry={retry} /></div>}
      {loading && (
        <div className="mt-6 animate-pulse space-y-6">
          <Skeleton className="h-[84px] w-full rounded-xl" />
          <div className="grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 xl:grid-cols-2">
            {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="flex h-[132px] gap-4 bg-white px-5 py-4"><Skeleton className="h-16 w-16 rounded-full" /><div className="flex-1 space-y-2 py-1"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-3 w-2/3 opacity-70" /></div></div>)}
          </div>
        </div>
      )}

      {badges && (
        <div className="mt-6 space-y-10">
          <div data-block className="grid grid-cols-2 divide-slate-200 rounded-xl border border-slate-200 bg-white max-sm:[&>*:nth-child(even)]:border-l max-sm:[&>*:nth-child(n+3)]:border-t max-sm:[&>*]:border-slate-200 sm:grid-cols-4 sm:divide-x">
            <div className="px-5 py-4"><Stat label={`earned, of ${badges.length}`} value={<CountUp value={earned.length} />} /></div>
            <div className="px-5 py-4"><Stat label="in progress" value={<CountUp value={inProgress.length} />} /></div>
            <div className="px-5 py-4"><Stat label="not started" value={<CountUp value={open.length} />} /></div>
            <div className="px-5 py-4"><Stat label="tasks passed" value={<CountUp value={passedTasks} />} /></div>
          </div>

          <section aria-labelledby="all-badges">
            <SectionHead id="all-badges" title="All badges">{earned.length ? `${earned.length} earned` : "Earned first, then the ones you have started"}</SectionHead>
            <ul className="grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 xl:grid-cols-2">
              {ordered.map((b) => <Tile key={b.id} b={b} />)}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
