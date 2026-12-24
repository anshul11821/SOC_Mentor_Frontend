"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { linkCls } from "@/components/ui/forms";
import { SectionHead } from "@/components/app/page-bits";
import { BandFact, btnBand, Leaf, PageBand } from "@/components/app/page-band";
import { codeOf, MarkKey, passedOf, TaskLine, TaskMark, titleOf, type ChapterMap } from "@/components/app/task-line";
import { useRecord } from "@/components/app/use-record";
import { CERTIFICATIONS, DISCLAIMER, EVIDENCE_NOTE, FACTS_NOTE, type Certification } from "@/lib/certifications";
import { labState } from "@/lib/soc";

/** What fits on a card. An id not listed shows its full name. */
const SHORT: Record<string, string> = { "security-plus": "Security+", cc: "CC", btl1: "BTL1", "cysa-plus": "CySA+", "sc-200": "SC-200", "splunk-user": "Splunk", gsec: "GSEC", gcih: "GCIH" };
const LEVELS = [...new Set(CERTIFICATIONS.map((c) => c.level))];
const at = (level: Certification["level"]) => CERTIFICATIONS.filter((c) => c.level === level);
/** Every chapter that any of them overlaps, in the programme's order: the chapter ids sort that way. */
const OVERLAP = [...new Set(CERTIFICATIONS.flatMap((c) => c.chapters))].sort();
const COLS = { gridTemplateColumns: `repeat(${OVERLAP.length}, minmax(0, 1fr))` };

/** The band's object: a card for each certification, two rows fanned. A card lights when the learner has passed a task on its subjects, and never turns green: that would read as the exam passed. */
function Fan({ chapters }: { chapters: ChapterMap }) {
  return CERTIFICATIONS.map((c, i) => {
    const front = i >= 4, k = i % 4, n = passedOf(c.chapters, chapters);
    return (
      <Leaf key={c.id} x={(front ? 14 : 10) + k * 82} y={front ? 0 : 88} z={front ? 50 : -30} turn={40 - k * 10} w={76} h={88} i={i}
        tone={n ? "light" : "blank"}>
        <span className="flex h-full flex-col items-center px-1.5 pb-2 pt-3">
          <Icon name="ribbon" size={24} strokeWidth={1.75} />
          <span className="mt-1.5 text-[13px] font-semibold tracking-[-0.02em]">{SHORT[c.id] ?? c.name}</span>
          <span className="mt-auto flex gap-[3px]">{c.chapters.map((id) => <span key={id} className={`h-1.5 w-1.5 rounded-[1px] ${chapters?.[id]?.lab.passed ? "bg-current" : "bg-current opacity-30"}`} />)}</span>
        </span>
      </Leaf>
    );
  });
}

/** One certification's row in the overlap picture: a square under each chapter it shares, in the state of the learner's task. Too narrow for the grid and its heads, the shared tasks are named instead. */
function OverlapRow({ c, chapters }: { c: Certification; chapters: ChapterMap }) {
  return (
    <li>
      <a href={`#${c.id}`} data-block className="group/row focus-ring grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 px-4 py-3 no-underline transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-offset-[-2px] sm:px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,11fr)_64px] lg:py-2">
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold leading-snug tracking-[-0.01em] text-slate-900 group-hover/row:text-sky-800">{c.name}</span>
        </span>
        <span aria-hidden className="order-last col-span-2 flex flex-wrap gap-1.5 lg:hidden">
          {c.chapters.map((id) => <span key={id} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[13px] text-slate-700"><TaskMark chapter={chapters?.[id]} className="h-2.5 w-2.5" />{codeOf(id, chapters?.[id])}</span>)}
        </span>
        <span aria-hidden className="hidden items-center lg:grid" style={COLS}>
          {OVERLAP.map((id) => (
            <span key={id} title={c.chapters.includes(id) ? `${codeOf(id, chapters?.[id])} ${titleOf(id, chapters?.[id])}` : undefined} className="grid h-7 place-items-center">
              {c.chapters.includes(id) ? <TaskMark chapter={chapters?.[id]} className="h-5 w-5" /> : <span className="h-[3px] w-[3px] rounded-full bg-slate-300" />}
            </span>
          ))}
        </span>
        <span className="text-right font-mono text-[14px] tabular-nums text-slate-700">
          <span aria-hidden>{chapters ? passedOf(c.chapters, chapters) : "-"} / {c.chapters.length}</span>
          <span className="sr-only">{c.chapters.map((id) => `${codeOf(id, chapters?.[id])}${chapters?.[id] ? `, ${labState(chapters[id].lab).label}` : ""}`).join("; ")}</span>
        </span>
      </a>
    </li>
  );
}

/** One certification in full. The columns hold the same thing on every row, so the eye can run down one of them. */
function CertRow({ c, chapters }: { c: Certification; chapters: ChapterMap }) {
  const label = "mb-1 text-[13px] text-slate-500 xl:sr-only";
  return (
    <li id={c.id} data-block className="grid scroll-mt-4 gap-x-10 gap-y-4 px-4 py-5 transition-colors duration-200 target:bg-sky-50 sm:px-5 xl:grid-cols-[minmax(0,4fr)_minmax(0,6fr)_minmax(0,6fr)]">
      <div>
        <h3 className="text-[17px] font-semibold leading-snug tracking-[-0.01em] text-slate-900" style={{ textWrap: "balance" }}>{c.name}</h3>
        <p className="mt-1 text-[13px] text-slate-500">Issued by {c.issuer}</p>
        <a href={c.url} target="_blank" rel="noopener noreferrer" className={`mt-2 inline-flex min-h-11 items-center gap-1.5 text-[14px] md:min-h-0 ${linkCls}`}>
          {c.issuer}&apos;s official page<span className="sr-only"> (opens in a new tab)</span><Icon name="arrowUpRight" size={14} className="shrink-0" />
        </a>
      </div>
      <div><h4 className={label}>What it covers</h4><p className="max-w-[72ch] text-[15px] leading-[1.55] text-slate-800" style={{ textWrap: "pretty" }}>{c.covers}</p></div>
      <div>
        <h4 className={label}>How it relates to this programme</h4>
        <p className="max-w-[72ch] text-[15px] leading-[1.55] text-slate-700" style={{ textWrap: "pretty" }}>{c.relates}</p>
        {c.note && <p className="mt-2.5 max-w-[72ch] text-[14px] leading-[1.5] text-slate-600">{c.note}</p>}
      </div>
      <div className="xl:col-span-3">
        <h4 className="mb-1 text-[13px] text-slate-500">Chapters on the same subjects</h4>
        <ul className="m-0 grid gap-x-6 p-0 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">{c.chapters.map((id) => <li key={id}><TaskLine id={id} chapter={chapters?.[id]} /></li>)}</ul>
      </div>
    </li>
  );
}

const NOTE = "mt-1 max-w-[72ch] text-[14px] leading-[1.55] text-slate-600";

/** External certifications a new SOC analyst commonly takes, and the chapters whose subject overlaps each. */
export default function CertificationPage() {
  // The page is useful without the record, so a failed or slow load only drops the task states.
  const { rec } = useRecord();
  const chapters = useMemo<ChapterMap>(() => (rec ? Object.fromEntries(rec.chapters.map((c) => [c.id, c])) : null), [rec]);
  const soc100 = OVERLAP.filter((id) => id.startsWith("V0")).length;

  return (
    <div className="page-shell !pb-36">
      <PageBand title="Certifications people take for a first SOC job"
        action={<Link href="/app/certificate" className={btnBand}>Your SOC Mentor certificate</Link>}
        object={<Fan chapters={chapters} />}
        facts={<>
          <BandFact label="certifications listed" value={CERTIFICATIONS.length} />
          <BandFact label="chapters on the same subjects" value={OVERLAP.length} />
          <BandFact label="of those, tasks passed" value={chapters ? passedOf(OVERLAP, chapters) : "-"} of={OVERLAP.length} />
        </>}>
        Other bodies issue these, not SOC Mentor. Your SOC Mentor certificate is a separate thing: a record that you passed this programme&apos;s tasks.
      </PageBand>

      <div className="mt-7 space-y-10">
        <section aria-labelledby="overlap-h">
          <SectionHead id="overlap-h" title="Where your tasks overlap with each one"><MarkKey /></SectionHead>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div aria-hidden className="hidden border-b border-slate-200 py-2 text-[13px] text-slate-500 lg:grid lg:grid-cols-[133px_minmax(0,1fr)]">
              <span className="self-end pl-5">Level</span>
              <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,11fr)_64px] items-end gap-x-5 px-5">
                <span>Certification</span>
                <span className="grid gap-y-1" style={COLS}>
                  <span className="border-b border-slate-300 pb-0.5 text-center" style={{ gridColumn: `span ${soc100}`, marginInline: 6 }}>SOC 100</span>
                  <span className="border-b border-slate-300 pb-0.5 text-center" style={{ gridColumn: `span ${OVERLAP.length - soc100}`, marginInline: 6 }}>SOC 101</span>
                  {OVERLAP.map((id) => <span key={id} title={titleOf(id, chapters?.[id])} className="place-self-center font-mono text-[13px] tracking-[-0.02em] text-slate-600 max-xl:rotate-180 max-xl:[writing-mode:vertical-rl]">{codeOf(id, chapters?.[id])}</span>)}
                </span>
                <span className="text-right leading-tight">Tasks passed</span>
              </div>
            </div>
            {LEVELS.map((l) => (
              <div key={l} className="border-t border-slate-200 first:border-t-0 lg:grid lg:grid-cols-[132px_minmax(0,1fr)] [div[aria-hidden]+&]:lg:border-t-0">
                <h3 className="px-4 pt-3 text-[13px] font-medium text-slate-600 sm:px-5 lg:pt-3.5">{l}</h3>
                <ul className="m-0 divide-y divide-slate-100 p-0 lg:border-l lg:border-slate-100">{at(l).map((c) => <OverlapRow key={c.id} c={c} chapters={chapters} />)}</ul>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[13px] text-slate-500">A square is a chapter on the same subject. Its colour is the state of your task here, not of the exam.</p>
        </section>

        <section aria-label="Before you choose" className="grid gap-x-12 gap-y-5 border-y border-slate-200 py-5 lg:grid-cols-3">
          <div id="read-first" className="scroll-mt-6"><h2 className="text-[15px] font-semibold text-slate-900">Not affiliated</h2><p className={NOTE}>{DISCLAIMER}</p></div>
          <div><h2 className="text-[15px] font-semibold text-slate-900">No prices or exam details</h2><p className={NOTE}>{FACTS_NOTE}</p></div>
          <div id="before-you-pay" className="scroll-mt-6"><h2 className="text-[15px] font-semibold text-slate-900">Before you pay for one</h2><p className={NOTE}>{EVIDENCE_NOTE}</p></div>
        </section>

        <section aria-labelledby="certs-h">
          <SectionHead id="certs-h" title="The certifications side by side" />
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div aria-hidden className="hidden gap-x-10 border-b border-slate-200 px-5 py-2 text-[13px] text-slate-500 xl:grid xl:grid-cols-[minmax(0,4fr)_minmax(0,6fr)_minmax(0,6fr)]">
              <span>Certification</span><span>What it covers</span><span>How it relates to this programme</span>
            </div>
            {LEVELS.map((l) => (
              <div key={l} className="border-t border-slate-200 first:border-t-0">
                <p className="border-b border-slate-100 bg-slate-50 px-4 py-1.5 text-[13px] font-semibold text-slate-700 sm:px-5">{l}</p>
                <ul className="m-0 divide-y divide-slate-200 p-0">{at(l).map((c) => <CertRow key={c.id} c={c} chapters={chapters} />)}</ul>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[13px] text-slate-500">These descriptions were written by the platform and have not been reviewed by a SOC practitioner.</p>
        </section>
      </div>
    </div>
  );
}
