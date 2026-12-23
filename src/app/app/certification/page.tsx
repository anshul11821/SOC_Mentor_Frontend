"use client";

import { useMemo } from "react";
import { Hero, LIST, SectionHead } from "@/components/app/page-bits";
import { SideToc } from "@/components/app/side-toc";
import { useRecord } from "@/components/app/use-record";
import { ChapterLink } from "@/components/credentials/bits";
import { linkCls } from "@/components/ui/forms";
import { CERTIFICATIONS, DISCLAIMER, EVIDENCE_NOTE, FACTS_NOTE } from "@/lib/certifications";
import type { RecordChapter } from "@/lib/record";

const NOTE = "max-w-[72ch] text-[14px] leading-[1.65] text-slate-700";

/** External certifications a new SOC analyst commonly takes, and the chapters whose subject overlaps each. */
export default function CertificationPage() {
  // The page is useful without the record, so a failed or slow load only drops the lab states.
  const { rec } = useRecord();
  const chapters = useMemo<Record<string, RecordChapter> | null>(() => (rec ? Object.fromEntries(rec.chapters.map((c) => [c.id, c])) : null), [rec]);

  const overlap = useMemo(() => [...new Set(CERTIFICATIONS.flatMap((c) => c.chapters))], []);

  return (
    <div className="page-shell !pb-36">
      <Hero title="Certifications people take for a first SOC job">
        External certifications that people aiming at a first SOC job commonly take. Other bodies issue them, not
        SOC Mentor. Your SOC Mentor certificate is a separate thing: a record that you passed this programme&apos;s tasks.
      </Hero>
      <div data-block className="mt-6 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {[
          ["Certifications listed", CERTIFICATIONS.length, undefined],
          ["Chapters on the same subjects", overlap.length, undefined],
          ["Of those, tasks passed", chapters ? overlap.filter((id) => chapters[id]?.lab.passed).length : "-", overlap.length],
        ].map(([label, value, of]) => (
          <div key={String(label)} className="min-w-0 px-4 py-4 sm:px-5">
            <p className="flex items-baseline gap-2"><span className="font-mono text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">{value}</span>{of !== undefined && <span className="font-mono text-[13px] tabular-nums text-slate-500">/ {of}</span>}</p>
            <p className="mt-1.5 text-[13px] text-slate-600">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex gap-8">
        <SideToc items={[{ id: "read-first", title: "Read this first", icon: "info" }, { id: "before-you-pay", title: "Before you pay", icon: "lightbulb" }, ...CERTIFICATIONS.map((c) => ({ id: c.id, title: c.name, icon: "ribbon" as const }))]} />
        <div className="min-w-0 flex-1 space-y-10">
          <div className="grid gap-x-10 gap-y-8 xl:grid-cols-2">
            <section id="read-first" aria-labelledby="read-first-h" className="scroll-mt-6">
              <SectionHead id="read-first-h" title="Read this first" />
              <div className={`space-y-2.5 ${NOTE}`}>
                <p><span className="font-semibold text-slate-900">Not affiliated. </span>{DISCLAIMER}</p>
                <p><span className="font-semibold text-slate-900">No prices or exam details. </span>{FACTS_NOTE}</p>
                <p>The descriptions below were written by the platform and have not been reviewed by a SOC practitioner.</p>
              </div>
            </section>
            <section id="before-you-pay" aria-labelledby="before-you-pay-h" className="scroll-mt-6">
              <SectionHead id="before-you-pay-h" title="Before you pay for one" />
              <p className={NOTE}>{EVIDENCE_NOTE}</p>
            </section>
          </div>

          <section aria-labelledby="certs-h">
            <SectionHead id="certs-h" title="The certifications"><span className="font-mono tabular-nums">{CERTIFICATIONS.length}</span></SectionHead>
            <ul className={LIST}>
              {CERTIFICATIONS.map((c) => (
                <li key={c.id} id={c.id} className="grid scroll-mt-6 gap-x-8 gap-y-4 px-4 py-5 target:bg-sky-50 sm:px-5 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{c.name}</h3>
                      <span className="rounded-md border border-slate-200 px-1.5 py-px text-[12px] text-slate-600">{c.level}</span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-slate-500">Issued by {c.issuer}</p>
                    <dl className="mt-3 space-y-3 text-[14px] leading-[1.6] text-slate-700">
                      <div><dt className="text-[12px] text-slate-500">What it covers</dt><dd style={{ textWrap: "pretty" }}>{c.covers}</dd></div>
                      <div><dt className="text-[12px] text-slate-500">How it relates to this programme</dt><dd style={{ textWrap: "pretty" }}>{c.relates}</dd></div>
                    </dl>
                    {c.note && <p className="mt-3 text-[13px] leading-[1.55] text-slate-600">{c.note}</p>}
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className={`mt-3 inline-flex min-h-11 items-center text-[13px] sm:min-h-0 ${linkCls}`}>
                      {c.issuer}&apos;s official page (opens in a new tab)
                    </a>
                  </div>
                  <div>
                    <h4 className="text-[12px] text-slate-500">Chapters on the same subjects</h4>
                    <ul className="mt-1">
                      {c.chapters.map((id) => <li key={id}><ChapterLink id={id} chapter={chapters?.[id]} /></li>)}
                    </ul>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
