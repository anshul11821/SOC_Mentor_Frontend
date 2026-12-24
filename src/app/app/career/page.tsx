"use client";

import { useMemo, type ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { linkCls } from "@/components/ui/forms";
import { ErrorState, LIST, SectionHead, Status } from "@/components/app/page-bits";
import { BandFact, Block, Leaf, PageBand } from "@/components/app/page-band";
import { groupTone, MarkKey, passedOf, TaskLine, type ChapterMap } from "@/components/app/task-line";
import { useRecord } from "@/components/app/use-record";
import { L1_DUTIES, LADDER, LADDER_NOTE, NOT_COVERED, type CareerRole } from "@/lib/career";

const STAGE: Record<CareerRole["stage"], string> = { entry: "Entry role", next: "Usual next step", senior: "Senior branch" };
const [L1, L2] = LADDER;
const SENIOR = LADDER.filter((r) => r.stage === "senior");

/** The band's object: the ladder as stairs. L1 is lit and carries the learner's duties; the three branches stand on the landing with L3. */
function Stairs({ done, of }: { /** Undefined until the record is here. */ done?: number; of: number }) {
  return (
    <>
      <Block x={6} w={92} h={54} d={96} tone={done === of ? "green" : "light"} i={0}>
        <span className="text-center leading-none"><span className="font-display block text-[20px] font-semibold">L1</span>{done !== undefined && <span className="mt-1 block font-mono text-[11px]">{done}/{of}</span>}</span>
      </Block>
      <Block x={98} w={88} h={98} d={96} tone="cobalt" i={2}><span className="font-display text-[20px] font-semibold">L2</span></Block>
      <Block x={186} w={148} h={142} d={96} tone="cobalt" i={4}><span className="font-display text-[20px] font-semibold">L3</span></Block>
      {["Hunt", "Detect", "Respond"].map((t, i) => (
        <Leaf key={t} x={187 + i * 49} y={142} z={20} w={48} h={30} tone="light" i={6 + i}>
          <span className="grid h-full place-items-center text-[11px] font-semibold tracking-[-0.02em]">{t}</span>
        </Leaf>
      ))}
    </>
  );
}

/** One stair: a white face with its tread drawn in perspective on top. The next stair stands in front of the tread's end. */
function Stair({ lit = false, last = false, children }: { lit?: boolean; last?: boolean; children: ReactNode }) {
  return (
    <div data-block className={`relative flex flex-1 flex-col border px-5 pb-6 pt-5 sm:px-6 ${lit ? "border-sky-200 bg-sky-50" : "border-slate-200 bg-white"}`}>
      <span aria-hidden className={`absolute -left-px -right-px bottom-full h-3.5 origin-bottom-left -skew-x-[45deg] border border-b-0 ${lit ? "border-sky-600 bg-sky-600" : "border-slate-200 bg-slate-200"}`} />
      <span aria-hidden className={`absolute -bottom-px left-full top-[-1px] w-3.5 origin-top-left -skew-y-[45deg] ${lit ? "bg-sky-800" : "bg-slate-300"} ${last ? "" : lit ? "lg:hidden" : "xl:hidden"}`} />
      {children}
    </div>
  );
}

function Day({ role }: { role: CareerRole }) {
  return (
    <>
      <h4 className="mt-4 text-[13px] text-slate-500">Day to day</h4>
      <ul className="m-0 mt-1.5 max-w-[72ch] list-disc space-y-1 pl-4 text-[14px] leading-[1.5] text-slate-700 marker:text-slate-400">
        {role.day.map((d) => <li key={d}>{d}</li>)}
      </ul>
    </>
  );
}

function Rung({ role, code, lit }: { role: CareerRole; code: string; lit?: boolean }) {
  return (
    <Stair lit={lit}>
      <div className="flex items-baseline justify-between gap-4">
        <span aria-hidden className={`font-mono text-[34px] font-semibold leading-none tracking-[-0.04em] ${lit ? "text-sky-700" : "text-slate-400"}`}>{code}</span>
        <span className={`text-[13px] font-medium ${lit ? "text-sky-700" : "text-slate-500"}`}>{STAGE[role.stage]}</span>
      </div>
      <h3 className="mt-3 text-[18px] font-semibold tracking-[-0.01em] text-slate-900">{role.title}</h3>
      <p className="mt-0.5 text-[13px] text-slate-500">Also called: {role.aka}</p>
      <p className="mt-3 max-w-[72ch] text-[15px] leading-[1.55] text-slate-800" style={{ textWrap: "pretty" }}>{role.does}</p>
      <div className="flex-1 pb-4"><Day role={role} /></div>
      <p className={`border-t pt-3 text-[14px] leading-[1.5] text-slate-600 ${lit ? "border-sky-200" : "border-slate-200"}`}>
        <span className="block max-w-[72ch]"><span className="font-medium text-slate-900">In this programme: </span>{role.programme}</span>
      </p>
    </Stair>
  );
}

/** The landing: L3 and the branches beside it, one open at a time. */
function Landing() {
  return (
    <Stair last>
      <div className="flex items-baseline justify-between gap-4">
        <span aria-hidden className="font-mono text-[34px] font-semibold leading-none tracking-[-0.04em] text-slate-400">L3</span>
        <span className="text-[13px] font-medium text-slate-500">{SENIOR.length} senior branches</span>
      </div>
      <div className="mt-3 divide-y divide-slate-200 border-t border-slate-200">
        {SENIOR.map((r, i) => (
          <details key={r.id} name="senior" open={i === 0} className="group">
            <summary className="focus-ring -mx-2 cursor-pointer list-none rounded-md px-2 py-3 transition-colors duration-150 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
              <span className="flex items-center justify-between gap-4">
                <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{r.title}</h3>
                <Icon name="chevronDown" size={18} className="shrink-0 text-slate-500 transition-transform duration-150 group-open:rotate-180" />
              </span>
              <span className="mt-0.5 block max-w-[72ch] text-[14px] leading-[1.5] text-slate-700">{r.does}</span>
            </summary>
            <div className="pb-4">
              <p className="text-[13px] text-slate-500">Also called: {r.aka}</p>
              <Day role={r} />
              <p className="mt-3 max-w-[72ch] text-[14px] leading-[1.5] text-slate-600"><span className="font-medium text-slate-900">In this programme: </span>{r.programme}</p>
            </div>
          </details>
        ))}
      </div>
    </Stair>
  );
}

/** The SOC career ladder, and which chapters of this programme prepare which L1 duty, with the learner's task state. */
export default function CareerPage() {
  const { rec, failed, message, retry } = useRecord();
  // The page reads without the record. A failed load drops only the task states, and says so.
  const chapters = useMemo<ChapterMap>(() => (rec ? Object.fromEntries(rec.chapters.map((c) => [c.id, c])) : null), [rec]);

  const dutyChapters = useMemo(() => [...new Set(L1_DUTIES.flatMap((d) => d.chapters))], []);
  const dutiesDone = L1_DUTIES.filter((d) => passedOf(d.chapters, chapters) === d.chapters.length).length;

  return (
    <div className="page-shell !pb-36">
      <PageBand title="Where a first SOC job leads"
        action={<Link href="/app/desk" className="btn-stage">Open the Working Desk</Link>}
        object={<Stairs done={chapters ? dutiesDone : undefined} of={L1_DUTIES.length} />}
        facts={<>
          <BandFact label="duties with every task passed" value={chapters ? dutiesDone : "-"} of={L1_DUTIES.length} />
          <BandFact label="tasks passed across them" value={chapters ? passedOf(dutyChapters, chapters) : "-"} of={dutyChapters.length} />
          <BandFact label="roles on the ladder" value={LADDER.length} />
        </>}>
        Where a first SOC job sits and what the roles above it do. Then <a href="#duties">what an L1 does, duty by duty</a>, with the chapters that prepare you for each part.
      </PageBand>

      <div className="mt-7 space-y-12">
        {failed && <ErrorState message={`${message} The chapter links below still work.`} onRetry={retry} />}

        <section aria-labelledby="ladder">
          {/* Three stairs on one floor: each column's stair starts higher than the one before it. */}
          <div className="grid gap-y-10 pr-3.5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="flex flex-col">
              <div className="pb-7 xl:pb-9 xl:pr-8">
                <h2 id="ladder" className="scroll-mt-6 text-[20px] font-semibold tracking-[-0.015em] text-slate-900">The SOC ladder</h2>
                {/* In the space the first stair leaves; one column has no such space, so there it follows the ladder. */}
                <p className="mt-1.5 max-w-[72ch] text-[14px] leading-[1.55] text-slate-600 max-xl:hidden" style={{ textWrap: "pretty" }}>{LADDER_NOTE}</p>
              </div>
              <Rung role={L1} code="L1" lit />
            </div>
            <div className="flex flex-col lg:pt-3.5 xl:pt-[76px]"><Rung role={L2} code="L2" /></div>
            <div className="flex flex-col lg:col-span-2 xl:col-span-1 xl:pt-3.5"><Landing /></div>
          </div>
          <p className="mt-4 max-w-[72ch] text-[14px] leading-[1.55] text-slate-600 xl:hidden" style={{ textWrap: "pretty" }}>{LADDER_NOTE}</p>
          <p className="mt-3 text-[13px] text-slate-500">This page was written by the platform and has not been reviewed by a SOC practitioner.</p>
        </section>

        <section aria-labelledby="duties">
          <SectionHead id="duties" title="What an L1 does, and the chapters that prepare you"><MarkKey /></SectionHead>
          <p className="-mt-1 mb-3 text-[14px] text-slate-600">Each chapter shows the state of its task. A task counts once it is submitted and passed.</p>
          <ul className={LIST}>
            {L1_DUTIES.map((d) => {
              const passed = passedOf(d.chapters, chapters), of = d.chapters.length;
              return (
              <li key={d.duty} data-block className="grid gap-x-8 gap-y-2 px-4 py-4 sm:px-5 xl:grid-cols-[112px_minmax(0,4fr)_minmax(0,7fr)]">
                <div className="xl:pt-[3px]">
                  <Status tone={groupTone(d.chapters, chapters)} className="!text-[13px]">{chapters ? `${passed} of ${of} passed` : `${of} ${of === 1 ? "task" : "tasks"}`}</Status>
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold leading-snug tracking-[-0.01em] text-slate-900">{d.duty}</h3>
                  <p className="mt-0.5 text-[14px] leading-[1.5] text-slate-600">{d.why}</p>
                </div>
                <ul className="m-0 grid content-start gap-x-8 p-0 md:grid-cols-2">
                  {d.chapters.map((id) => <li key={id}><TaskLine id={id} chapter={chapters?.[id]} /></li>)}
                </ul>
              </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="not-covered">
          <SectionHead id="not-covered" title="What this programme does not cover yet" />
          <ul className="m-0 gap-x-12 p-0 xl:columns-2">
            {NOT_COVERED.map((n) => <li key={n} className="break-inside-avoid border-t border-slate-200 py-3 text-[15px] leading-[1.55] text-slate-700"><span className="block max-w-[72ch]">{n}</span></li>)}
          </ul>
          <p className="mt-2 text-[14px] text-slate-600">External certifications people take for this job are on the <Link href="/app/certification" className={linkCls}>Certification</Link> page.</p>
        </section>
      </div>
    </div>
  );
}
