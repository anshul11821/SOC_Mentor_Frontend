"use client";

import { Fragment, useMemo } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Bar } from "@/components/ui/primitives";
import { Skeleton } from "@/components/ui/skeleton";
import { CountUp, ErrorState, SectionHead } from "@/components/app/page-bits";
import { BandFact, Block, Leaf, PageBand } from "@/components/app/page-band";
import { Medal } from "@/components/app/medal";
import { useRecord } from "@/components/app/use-record";
import { deriveBadges, type Badge } from "@/lib/badges";
import { fmtDate } from "@/lib/record";
import { coreOf } from "@/lib/desk";

/** The medal tilts a few degrees on a hover-capable pointer only. CSS 3D, transform only, off for reduced motion. */
const TILT =
  "[perspective:500px] [&>*]:transition-transform [&>*]:duration-200 [&>*]:ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:[&>*]:transition-none " +
  "[@media(hover:hover)_and_(pointer:fine)]:group-hover/tile:[&>*]:[transform:rotateX(8deg)_rotateY(-12deg)] motion-reduce:[@media(hover:hover)_and_(pointer:fine)]:group-hover/tile:[&>*]:[transform:none]";

/** Two to a row, with real borders: at the desktop zoom a 1px grid gap is under one device pixel and drops out. */
const GRID = "grid overflow-hidden rounded-xl border border-slate-200 bg-white [&>*]:-mt-px [&>*]:border-t [&>*]:border-slate-200 xl:grid-cols-2 xl:[&>*:nth-child(even)]:border-l";

/** One badge: its medal, the rule that earns it, and where the learner stands on that rule. */
function Tile({ b }: { b: Badge }) {
  const pct = (100 * b.have) / b.need;
  return (
    <li id={b.id} data-block className="group/tile flex scroll-mt-4 xl:last:odd:col-span-2 gap-4 bg-white px-4 py-4 target:bg-sky-50 sm:px-5">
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

/** The band's object: three shelves, a medal for every badge. Earned ones stand lit, the rest are the gaps still to fill. */
function Cabinet({ badges }: { badges: Badge[] }) {
  return [0, 1, 2].map((row) => (
    <Fragment key={row}>
      <Block x={14} y={(2 - row) * 60} z={row * 34} w={300} h={9} d={46} tone="cobalt" i={row} />
      {badges.slice(row * 5, row * 5 + 5).map((b, i) => (
        <Leaf key={b.id} x={26 + i * 58} y={(2 - row) * 60 + 9} z={row * 34} w={46} h={46} tone={b.earned ? "light" : "blank"} i={row * 2 + i}>
          <span className="grid h-full place-items-center"><Medal group={b.group} earned={b.earned} pct={0} size={38} /></span>
        </Leaf>
      ))}
    </Fragment>
  ));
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
      <PageBand title="Badges"
        action={<Link href="/app/desk" className="btn-stage">Open the Working Desk</Link>}
        object={badges && <Cabinet badges={ordered} />}
        facts={badges && <>
          <BandFact label="earned" value={<CountUp value={earned.length} />} of={badges.length} />
          <BandFact label="in progress" value={inProgress.length} />
          <BandFact label="not started" value={open.length} />
          <BandFact label="tasks passed" value={passedTasks} />
        </>}>
        Each badge is worked out from your task record the moment you open this page, so it always matches your work.
        Tasks are checked automatically on data written for this platform. No person awards or reviews badges.
      </PageBand>

      {failed && <div className="mt-6"><ErrorState message={message} onRetry={retry} /></div>}
      {loading && (
        <div className="mt-6 animate-pulse space-y-6">
          <div className={GRID}>
            {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="flex h-[132px] gap-4 bg-white px-5 py-4"><Skeleton className="h-16 w-16 rounded-full" /><div className="flex-1 space-y-2 py-1"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-3 w-2/3 opacity-70" /></div></div>)}
          </div>
        </div>
      )}

      {badges && (
        <div className="mt-6 space-y-10">
          <section aria-labelledby="all-badges">
            <SectionHead id="all-badges" title="All badges">{earned.length ? `${earned.length} earned` : "Earned first, then the ones you have started"}</SectionHead>
            <ul className={GRID}>
              {ordered.map((b) => <Tile key={b.id} b={b} />)}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
