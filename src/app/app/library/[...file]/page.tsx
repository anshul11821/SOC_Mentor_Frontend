"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/ui/icon";
import { btnPrimary, btnSecondary, linkCls } from "@/components/ui/forms";
import { ErrorState, PAGE_TITLE, SectionHead } from "@/components/app/page-bits";
import { useRecord } from "@/components/app/use-record";
import { chapterHref } from "@/lib/desk";
import type { Rule } from "@/lib/record";
import { Level, TaskChip, TaskState, cap, catId, catName, chapterOf, notRun, techniques, useRules } from "../rules";

/** The rule file with line numbers. Field names, comments and values are told apart, and the detection block, the part that decides, is lit. */
function Yaml({ raw }: { raw: string }) {
  const lines = raw.trimEnd().split(/\r?\n/);
  const from = lines.findIndex((l) => /^detection:/.test(l));
  const next = lines.findIndex((l, i) => i > from && /^\w/.test(l));
  return (
    <pre tabIndex={0} aria-label="Rule file" className="focus-ring-stage m-0 overflow-x-auto py-4 font-mono text-[14px] leading-[1.65]">
      <code className="block w-max min-w-full">
        {lines.map((l, i) => {
          const [, pad, key, val] = /^(\s*(?:- )?)([\w.|]+:)(.*)$/.exec(l) ?? [null, "", "", l];
          const lit = from >= 0 && i >= from && (next < 0 || i < next);
          return (
            <span key={i} className={`block pr-6 ${lit ? "bg-[var(--stage-active)]" : ""}`}>
              <span aria-hidden className="mr-4 inline-block w-11 select-none text-right text-[13px] text-[color:var(--stage-muted)]">{i + 1}</span>
              {/^\s*#/.test(l) ? <span className="text-[color:var(--stage-muted)]">{l}</span> : <>{pad}{key && <span className="text-[#9db6f3]">{key}</span>}<span className="text-white">{val}</span></>}{"\n"}
            </span>
          );
        })}
      </code>
    </pre>
  );
}

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="min-w-0 bg-white px-5 py-3.5"><dt className="text-[13px] text-slate-500">{label}</dt><dd className="m-0 mt-1 text-[14px] leading-[1.5] text-slate-900">{children}</dd></div>
);

export default function RulePage() {
  // ponytail: useParams in a client page instead of awaiting the params Promise; the catch-all arrives as string[]
  const file = useParams<{ file: string[] }>().file.map(decodeURIComponent).join("/");
  const { rules, failed, message, retry } = useRules();
  // The record only adds the learner's tasks: a failed read leaves those saying they are not loaded.
  const { rec } = useRecord();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const rule = rules?.find((r) => r.file === file);

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setError("Could not copy. Select the text and copy it by hand."); }
  }
  function download(r: Rule) {
    const url = URL.createObjectURL(new Blob([r.raw], { type: "text/yaml" }));
    const a = document.createElement("a");
    a.href = url; a.download = r.file.split("/").pop() || "rule.yml"; a.click();
    URL.revokeObjectURL(url);
  }

  const c = rule && chapterOf(rule, rec);
  const techs = rule ? techniques(rule) : [];
  const same = rule ? rules!.filter((r) => r.category === rule.category) : [];

  return (
    <div className="page-shell !pb-36">
      <nav aria-label="Where you are" className="flex min-h-11 flex-wrap items-center gap-x-2 text-[14px] text-slate-500 sm:min-h-0">
        <Link href="/app/library" className={`inline-flex min-h-11 items-center sm:min-h-0 ${linkCls}`}>Detection Library</Link>
        {rule && <><Icon name="chevronRight" size={14} /><Link href={`/app/library#${catId(rule.category)}`} className={`inline-flex min-h-11 items-center sm:min-h-0 ${linkCls}`}>{catName(rule.category)}</Link></>}
      </nav>
      {error && <p role="alert" className="mt-4 text-[14px] text-amber-800">{error}</p>}
      {failed && <div className="mt-4"><ErrorState message={message} onRetry={retry} /></div>}
      {!rules && !failed && <div className="mt-4 animate-pulse space-y-4"><Skeleton className="h-[230px] w-full rounded-xl" /><Skeleton className="h-96 w-full rounded-xl" /></div>}
      {rules && !rule && (
        <div data-block className="mt-4 rounded-xl border border-slate-200 bg-white px-5 py-6">
          <p className="text-[15px] font-medium text-slate-900">That rule is not in the library</p>
          <p className="mt-0.5 text-[14px] text-slate-600">Go back to the library and pick one from the list.</p>
        </div>
      )}
      {rule && (
        <>
          <header data-block className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 bg-[#eef2fb] px-5 py-5 sm:px-6">
              <div className="min-w-0 flex-1 basis-[420px]">
                <h1 className={`${PAGE_TITLE} sm:!text-[30px]`} style={{ textWrap: "balance" }}>{rule.title}</h1>
                {rule.description && <p className="mt-2 max-w-[96ch] text-[15px] leading-[1.6] text-slate-700" style={{ textWrap: "pretty" }}>{rule.description}</p>}
              </div>
              <div className="flex gap-3 max-sm:w-full max-sm:[&>*]:flex-1">
                <button type="button" onClick={() => copy(rule.raw)} className={`${btnPrimary} min-w-[104px]`}>{copied ? "Copied" : "Copy rule"}</button>
                <button type="button" onClick={() => download(rule)} className={btnSecondary}>Download .yml</button>
              </div>
            </div>
            <dl className="m-0 grid overflow-hidden border-t border-slate-200 [&>div]:-ml-px [&>div]:-mt-px [&>div]:border-l [&>div]:border-t [&>div]:border-slate-200 sm:grid-cols-2 lg:grid-cols-[150px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.5fr)]">
              <Fact label="Level"><Level r={rule} /></Fact>
              <Fact label="The task that names it">
                {c ? <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><TaskChip c={c} /><Link href={chapterHref(c.id)} className={linkCls}>{c.title}</Link><TaskState c={c} /></span> : rec ? "Not in a task" : "Tasks not loaded"}
              </Fact>
              <Fact label="Reads from"><span className="font-mono text-[13px]">{Object.entries(rule.logsource).map(([k, v]) => `${k}: ${v}`).join(", ") || "Not stated"}</span></Fact>
              <Fact label="Test events">{rule.tested ? "Has events it must fire on and look-alikes it must not" : <>Not run{notRun(rule) ? `: ${notRun(rule)}` : ""}</>}</Fact>
            </dl>
          </header>

          <div className="mt-6 grid grid-cols-1 items-start gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_380px]">
            <section data-block aria-label="Rule YAML" className="stage min-w-0 overflow-hidden rounded-xl">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-[var(--stage-hair)] px-5 py-3">
                <h2 className="m-0 break-all font-mono text-[14px] font-medium text-white">{rule.file}</h2>
                <p className="m-0 flex items-center gap-2 text-[13px] text-[color:var(--stage-dim)]"><span aria-hidden className="h-3 w-3 rounded-[2px] border border-[var(--stage-edge)] bg-[var(--stage-active)]" />The lit lines decide whether it fires</p>
              </div>
              <Yaml raw={rule.raw} />
            </section>

            <div className="min-w-0 space-y-7 lg:sticky lg:top-6">
              <section data-block aria-labelledby="fp">
                <SectionHead id="fp" title="What can set it off by mistake" />
                {rule.falsepositives.length
                  ? <ul className="m-0 space-y-2 pl-4 text-[15px] leading-[1.55] text-slate-700 marker:text-slate-400 [list-style:disc]">{rule.falsepositives.map((f) => <li key={f}>{f}</li>)}</ul>
                  : <p className="text-[15px] text-slate-600">None listed</p>}
              </section>
              <section data-block aria-labelledby="techs">
                <SectionHead id="techs" title="ATT&CK techniques"><span className="font-mono tabular-nums">{techs.length}</span></SectionHead>
                {techs.length ? (
                  <ul className="m-0 list-none divide-y divide-slate-200 border-y border-slate-200 p-0">
                    {techs.map((t) => {
                      const cs = (rec?.chapters ?? []).filter((x) => x.attack?.some((a) => a.toUpperCase() === t));
                      return (
                        <li key={t} className="flex items-baseline gap-4 py-2.5">
                          <span className="w-[86px] shrink-0 font-mono text-[13px] font-medium text-slate-900">{t}</span>
                          <span className="min-w-0 space-y-1 text-[14px] leading-[1.5] text-slate-600">{cs.length ? cs.map((x) => <span key={x.id} className="block">Taught in <Link href={chapterHref(x.id)} className={linkCls}>{x.title}</Link></span>) : rec ? "Not listed in a chapter" : "Chapters not loaded"}</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : <p className="text-[15px] text-slate-600">This rule carries no ATT&amp;CK technique tag.</p>}
              </section>
              <section data-block aria-labelledby="about">
                <SectionHead id="about" title="About this rule" />
                <dl className="m-0 grid grid-cols-[86px_minmax(0,1fr)] gap-x-4 gap-y-2 text-[14px] leading-[1.5]">
                  <dt className="text-slate-500">Status</dt><dd className="m-0 text-slate-900">{cap(rule.status)}</dd>
                  <dt className="text-slate-500">Author</dt><dd className="m-0 text-slate-900">{rule.author || "Not stated"}</dd>
                  <dt className="text-slate-500">Tags</dt><dd className="m-0 flex flex-wrap gap-1.5 font-mono text-[12px]">{rule.tags.length ? rule.tags.map((t) => <span key={t} className="rounded-md border border-slate-200 bg-white px-1.5 py-px text-slate-700">{t}</span>) : "None"}</dd>
                </dl>
                <p role="note" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-[14px] leading-[1.55] text-amber-900">
                  This rule was written for this platform and is not tuned for any real environment. Test it on your own data before you use it.
                </p>
              </section>
            </div>
          </div>

          {same.length > 1 && (
            <section data-block aria-labelledby="more" className="mt-9">
              <SectionHead id="more" title={`More in ${catName(rule.category)}`}><Link href={`/app/library#${catId(rule.category)}`} className={linkCls}>See them in the library</Link></SectionHead>
              <ul className="m-0 grid list-none overflow-hidden rounded-xl border border-slate-200 bg-white p-0 [&>li]:-mt-px [&>li]:border-t [&>li]:border-slate-200 lg:grid-cols-2 lg:[&>li:nth-child(even)]:border-l">
                {same.filter((r) => r !== rule).map((r) => {
                  const rc = chapterOf(r, rec);
                  return (
                    <li key={r.file} className="bg-white lg:last:odd:col-span-2">
                      <Link href={`/app/library/${r.file}`} className="row-link focus-ring flex min-h-12 items-center gap-4 px-4 py-2.5 no-underline focus-visible:outline-offset-[-2px] sm:px-5">
                        <span className="w-[68px] shrink-0"><Level r={r} /></span>
                        <span className="row-title min-w-0 flex-1 text-[15px] font-medium text-slate-900 transition-colors duration-150">{r.title}</span>
                        {rc && <span className="hidden sm:block"><TaskChip c={rc} /></span>}
                        <Icon name="chevronRight" size={16} className="row-go shrink-0 text-slate-400" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
