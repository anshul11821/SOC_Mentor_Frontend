"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icon";
import { btnSecondary, linkCls } from "@/components/ui/forms";
import { LIST, PageHead, RowLink, SectionHead, Status } from "@/components/app/page-bits";
import { getRecord, getRules, type LearnerRecord, type Rule } from "@/lib/record";

const h = "text-[12px] text-slate-500";

const TECH = /^attack\.(t\d{4}(\.\d{3})?)$/i;

/** The ATT&CK techniques this rule is tagged with, and the chapters that teach each. */
function TaughtIn({ rule, rec }: { rule: Rule; rec: LearnerRecord | null }) {
  const techs = rule.tags.map((t) => TECH.exec(t)?.[1].toUpperCase()).filter((t): t is string => !!t);
  return (
    <div data-block className="mt-8">
      <SectionHead title="Techniques this rule is tagged with"><span className="font-mono tabular-nums">{techs.length}</span></SectionHead>
      {techs.length ? (
        <ul className={LIST}>
          {techs.map((t) => {
            const cs = (rec?.chapters ?? []).filter((c) => c.attack?.some((a) => a.toUpperCase() === t));
            return (
              <li key={t} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3">
                <span className="w-24 shrink-0 font-mono text-[12px] font-medium text-slate-900">{t}</span>
                <span className="min-w-0 flex-1 basis-56 text-[13px] text-slate-600">
                  {cs.length ? cs.map((c, i) => <span key={c.id}>{i > 0 && ", "}<Link href={`/app/desk/${c.id}`} className={linkCls}>{c.title}</Link></span>) : rec ? "Not taught in a chapter" : "Chapters not loaded"}
                </span>
              </li>
            );
          })}
        </ul>
      ) : <p className="rounded-lg bg-slate-50 px-3.5 py-3 text-[13px] text-slate-600">This rule carries no ATT&amp;CK technique tag.</p>}
    </div>
  );
}

/** Other rules from the same category, to read next. */
function Related({ rule, all }: { rule: Rule; all: Rule[] }) {
  const rs = all.filter((r) => r.category === rule.category && r.file !== rule.file).slice(0, 5);
  if (!rs.length) return null;
  return (
    <div data-block className="mt-8">
      <SectionHead title={<>More in <span className="capitalize">{rule.category.replace(/[_-]/g, " ")}</span></>} />
      <ul className={LIST}>
        {rs.map((r) => <RowLink key={r.file} href={`/app/library/${r.file}`} title={r.title}><Status tone={r.level === "critical" ? "rose" : r.level === "high" ? "amber" : "mute"}>{r.level}</Status></RowLink>)}
      </ul>
    </div>
  );
}

export default function RulePage() {
  // ponytail: useParams in a client page instead of awaiting the params Promise; the catch-all arrives as string[]
  const parts = useParams<{ file: string[] }>().file;
  const file = parts.map(decodeURIComponent).join("/");
  const [rule, setRule] = useState<Rule | null | undefined>(undefined);
  const [all, setAll] = useState<Rule[]>([]);
  const [rec, setRec] = useState<LearnerRecord | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // The record only adds "taught in": a failed read leaves that column saying nothing is known.
    getRecord().then(setRec, () => {});
    getRules().then((rs) => { setAll(rs); setRule(rs.find((r) => r.file === file) ?? null); }, (e) => setError(e instanceof Error ? e.message : "Could not load the rule."));
  }, [file]);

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

  return (
    <div className="page-shell !pb-36">
      <Link href="/app/library" className={`inline-flex min-h-11 items-center gap-1 text-[13px] sm:min-h-0 ${linkCls}`}><Icon name="chevronRight" size={14} className="rotate-180" />Back to the library</Link>
      {error && <p role="alert" className="mt-4 text-[14px] text-amber-800">{error}</p>}
      {rule === undefined && !error && <div className="mt-6 animate-pulse space-y-3"><Skeleton className="h-7 w-2/3" /><Skeleton className="h-3 w-1/3 opacity-70" /><Skeleton className="h-64 w-full rounded-lg" /></div>}
      {rule === null && (
        <div data-block className="mt-6 rounded-xl border border-slate-200 bg-white px-5 py-6">
          <p className="text-[14px] font-medium text-slate-900">That rule is not in the library</p>
          <p className="mt-0.5 text-[13px] text-slate-600">Go back to the library and pick one from the list.</p>
        </div>
      )}
      {rule && (
        <>
          <div className="mt-4">
            <PageHead title={rule.title}>
              <span className="break-all font-mono text-[12px] text-slate-500">{rule.file}, status {rule.status}</span>
            </PageHead>
          </div>
          <div className="mt-6 grid grid-cols-1 items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section data-block aria-label="Rule YAML" className="min-w-0 lg:col-start-1 lg:row-start-1">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h2 className="flex-1 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">Rule (YAML)</h2>
                <button type="button" onClick={() => copy(rule.raw)} className={btnSecondary}>{copied ? "Copied" : "Copy"}</button>
                <button type="button" onClick={() => download(rule)} className={btnSecondary}>Download .yml</button>
              </div>
              <pre tabIndex={0} className="focus-ring console max-w-full overflow-x-auto rounded-lg border border-[#1e2a44] p-4 font-mono text-[13px] leading-[1.6]">{rule.raw}</pre>
              <TaughtIn rule={rule} rec={rec} />
              <Related rule={rule} all={all} />
            </section>
            <aside data-block className="order-first space-y-4 lg:order-none lg:col-start-2 lg:row-start-1 lg:sticky lg:top-6">
              <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-[13px] leading-[1.55] text-amber-900">
                This rule is experimental. It was written for this platform and is not tuned for any real environment. Test it on your own data before you use it.
              </p>
              <Card>
                <p className="flex items-center justify-between gap-3 text-[13px] text-slate-600">Level <Status tone={rule.level === "critical" ? "rose" : rule.level === "high" ? "amber" : "mute"}>{rule.level}</Status></p>
                {rule.description && <p className="mt-3 border-t border-slate-100 pt-3 text-[14px] leading-[1.6] text-slate-700">{rule.description}</p>}
                <dl className="mt-3 divide-y divide-slate-100 border-t border-slate-100 text-[13px] text-slate-800">
                  <div className="py-2.5"><dt className={h}>Log source</dt><dd className="mt-0.5 font-mono text-[12px]">{Object.entries(rule.logsource).map(([k, v]) => `${k}: ${v}`).join(", ") || "Not stated"}</dd></div>
                  <div className="py-2.5"><dt className={h}>Author</dt><dd className="mt-0.5">{rule.author || "Not stated"}</dd></div>
                  <div className="py-2.5"><dt className={h}>False positives</dt><dd className="mt-0.5 leading-[1.55]">{rule.falsepositives.length ? <ul className="list-disc space-y-1 pl-4 marker:text-slate-400">{rule.falsepositives.map((f) => <li key={f}>{f}</li>)}</ul> : "None listed"}</dd></div>
                  <div className="py-2.5"><dt className={h}>Tags</dt><dd className="mt-1 flex flex-wrap gap-1.5 font-mono text-[12px]">{rule.tags.length ? rule.tags.map((t) => <span key={t} className="rounded-md border border-slate-200 px-1.5 py-px text-slate-700">{t}</span>) : <span className="font-sans text-[13px]">None</span>}</dd></div>
                </dl>
              </Card>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
