"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bar, Card } from "@/components/ui/primitives";
import { Field, Select, TextInput, linkCls } from "@/components/ui/forms";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, LIST, PageHead, RowLink, SectionHead, Status } from "@/components/app/page-bits";
import { getRecord, getRules, type LearnerRecord, type Rule } from "@/lib/record";

const LEVELS = ["critical", "high", "medium", "low", "informational"];
// Severity is a status: rose for the one that needs attention first, amber for the next, the rest are plain.
const LEVEL_TONE: Record<string, "rose" | "amber" | "mute"> = { critical: "rose", high: "amber" };
const LEVEL_BAR: Record<string, "rose" | "amber" | "slate"> = { critical: "rose", high: "amber" };
const CHIP = "rounded-md border border-slate-200 px-1.5 py-px font-mono text-[12px] text-slate-700";

/** attack.t1059.001 → T1059.001, attack.execution → Execution. Anything that is not an ATT&CK tag is dropped. */
function parseTag(tag: string): { kind: "tech" | "tactic"; label: string } | null {
  const m = /^attack\.(.+)$/i.exec(tag);
  if (!m) return null;
  return /^t\d{4}(\.\d{3})?$/i.test(m[1]) ? { kind: "tech", label: m[1].toUpperCase() } : { kind: "tactic", label: m[1].replace(/[_-]/g, " ") };
}
const techniques = (r: Rule) => r.tags.map(parseTag).filter((t) => t?.kind === "tech").map((t) => t!.label);

export default function LibraryPage() {
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [rec, setRec] = useState<LearnerRecord | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<"rules" | "coverage">("rules");
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("");
  const [tech, setTech] = useState("");

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    Promise.all([getRules(), getRecord()]).then(([r, c]) => { if (live) { setRules(r); setRec(c); setError(""); } }, (e) => { if (live) setError(e instanceof Error ? e.message : "Could not load the library."); });
    return () => { live = false; };
  }, [attempt]);
  // ponytail: this page keeps its own fetch (not use-query) because it needs the rules and the record together; move both to use-query if the library gets busy.
  const retry = () => { setError(""); setAttempt((n) => n + 1); };

  // technique id → chapters that teach it
  const taught = useMemo(() => {
    const m = new Map<string, { id: string; title: string }[]>();
    for (const c of rec?.chapters ?? []) for (const a of c.attack ?? []) {
      const k = a.toUpperCase();
      m.set(k, [...(m.get(k) ?? []), { id: c.id, title: c.title }]);
    }
    return m;
  }, [rec]);

  const ruleTech = useMemo(() => [...new Set((rules ?? []).flatMap(techniques))].sort(), [rules]);
  const allTech = useMemo(() => [...new Set([...taught.keys(), ...ruleTech])].sort(), [taught, ruleTech]);

  const shown = useMemo(() => (rules ?? []).filter((r) =>
    (!level || r.level === level) && (!tech || techniques(r).includes(tech)) &&
    (!q || `${r.title} ${r.description} ${r.category}`.toLowerCase().includes(q.toLowerCase()))), [rules, q, level, tech]);
  const groups = useMemo(() => {
    const g = new Map<string, Rule[]>();
    for (const r of shown) g.set(r.category, [...(g.get(r.category) ?? []), r]);
    return [...g.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [shown]);

  const facts = useMemo(() => {
    const rs = rules ?? [];
    return {
      categories: new Set(rs.map((r) => r.category)).size,
      both: ruleTech.filter((t) => taught.has(t)).length,
      byLevel: [...LEVELS, ...new Set(rs.map((r) => r.level).filter((l) => !LEVELS.includes(l)))].map((l) => [l, rs.filter((r) => r.level === l).length] as const).filter(([, n]) => n),
    };
  }, [rules, ruleTech, taught]);

  const tab = (v: typeof view, label: string, n: number) => (
    <button type="button" onClick={() => setView(v)} aria-pressed={view === v}
      className={`focus-ring -mb-px min-h-11 shrink-0 border-b-2 px-3 text-[14px] font-medium transition-colors duration-150 ${view === v ? "border-sky-700 text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
      {label} <span className="font-mono text-[12px] font-normal tabular-nums text-slate-500">{n}</span>
    </button>
  );

  return (
    <div className="page-shell !pb-36">
      <PageHead title="Detection Library">
        Sigma rules you can read, copy and test. All of them are experimental, written for this platform and not tuned for any real environment.
      </PageHead>
      <div className="mt-6 grid grid-cols-1 items-start gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {error && <ErrorState message={error} onRetry={retry} />}
          {!rules && !error && (
            <div className={`animate-pulse ${LIST}`}>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i} className="h-[68px] space-y-2 px-4 py-3.5"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3 w-1/3 opacity-70" /></div>)}
            </div>
          )}
          {rules && !rules.length && (
            <EmptyState title="No rules are loaded">The rule files are missing from this server, so there is nothing to read here. No task, queue or exam needs them. Use the feedback button to tell us.</EmptyState>
          )}
          {!!rules?.length && (
            <>
              <div className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 [scrollbar-width:none]">{tab("rules", "Rules", rules.length)}{tab("coverage", "ATT&CK coverage", allTech.length)}</div>
              {view === "rules" && (
                <>
                  <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                    <Field label="Search"><TextInput icon="search" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
                    <Field label="Level">
                      <Select value={level} onChange={(e) => setLevel(e.target.value)}>
                        <option value="">All levels</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}
                      </Select>
                    </Field>
                    <Field label="ATT&CK technique">
                      <Select value={tech} onChange={(e) => setTech(e.target.value)}>
                        <option value="">All techniques</option>{ruleTech.map((t) => <option key={t}>{t}</option>)}
                      </Select>
                    </Field>
                  </div>
                  <p className="-mt-3 font-mono text-[12px] tabular-nums text-slate-500" role="status">{shown.length} of {rules.length} rules</p>
                  {!groups.length && (
                    <div data-block className="rounded-xl border border-slate-200 bg-white px-5 py-6">
                      <p className="text-[14px] font-medium text-slate-900">No rule matches those filters</p>
                      <p className="mt-0.5 text-[13px] text-slate-600">Clear the search or pick another level or technique.</p>
                    </div>
                  )}
                  <div className="space-y-8">
                    {groups.map(([cat, rs]) => (
                      <section key={cat} aria-label={cat}>
                        <SectionHead title={<span className="capitalize">{cat.replace(/[_-]/g, " ")}</span>}><span className="font-mono tabular-nums">{rs.length}</span></SectionHead>
                        <ul className={LIST}>
                          {rs.map((r) => {
                            const tags = r.tags.map(parseTag).filter(Boolean);
                            const learnt = techniques(r).filter((t) => taught.has(t));
                            return (
                              <RowLink key={r.file} href={`/app/library/${r.file}`} title={r.title}
                                meta={(tags.length > 0 || learnt.length > 0 || r.tested) && (
                                  <span className="flex flex-wrap items-center gap-1.5">
                                    {tags.map((t) => <span key={t!.label} className={CHIP}>{t!.label}</span>)}
                                    {learnt.map((t) => <span key={`c-${t}`} className="text-[12px] text-emerald-700">{t} taught in your chapters</span>)}
                                    {r.tested && <span className="text-[12px] text-slate-600">Has test events</span>}
                                  </span>
                                )}>
                                <Status tone={LEVEL_TONE[r.level] ?? "mute"}>{r.level}</Status>
                              </RowLink>
                            );
                          })}
                        </ul>
                      </section>
                    ))}
                  </div>
                </>
              )}
              {view === "coverage" && (
                <div data-block className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  {!allTech.length ? <p className="p-4 text-[14px] text-slate-600">No technique appears in a chapter or a rule yet.</p> : (
                    <table className="w-full min-w-[560px] text-left text-[13px]">
                      <thead className="border-b border-slate-200 text-[12px] text-slate-500">
                        <tr><th className="px-4 py-2 font-normal sm:px-5">Technique</th><th className="px-4 py-2 font-normal">Taught in</th><th className="px-4 py-2 font-normal">Detected by</th></tr>
                      </thead>
                      <tbody className="align-top">
                        {allTech.map((t) => {
                          const cs = taught.get(t) ?? [];
                          const rs = (rules ?? []).filter((r) => techniques(r).includes(t));
                          return (
                            <tr key={t} className="border-t border-slate-100 first:border-t-0">
                              <td className="px-4 py-2.5 font-mono text-[12px] text-slate-900 sm:px-5">{t}</td>
                              <td className="space-y-1 px-4 py-2.5">{cs.length ? cs.map((c) => <Link key={c.id} href={`/app/desk/${c.id}`} className={`block ${linkCls}`}>{c.title}</Link>) : <span className="text-slate-500">No chapter</span>}</td>
                              <td className="space-y-1 px-4 py-2.5">{rs.length ? rs.map((r) => <Link key={r.file} href={`/app/library/${r.file}`} className={`block ${linkCls}`}>{r.title}</Link>) : <span className="text-slate-500">No rule</span>}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {(!rules || rules.length > 0) && <div data-block className="lg:sticky lg:top-6"><Card className="min-h-[320px]">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">The library at a glance</h2>
          <dl className="mt-2 divide-y divide-slate-100">
            {([["Rules", rules?.length], ["With test events", rules && rules.filter((r) => r.tested).length], ["Categories", rules && facts.categories], ["ATT&CK techniques in the rules", rules && ruleTech.length], ["Of those, taught in your chapters", rules && rec && facts.both]] as const).map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-[13px] text-slate-600">{k}</dt>
                <dd className="font-mono text-[13px] font-medium tabular-nums text-slate-900">{v ?? "-"}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-4 text-[13px] font-medium text-slate-900">Rules by level</h3>
          <ul className="mt-2 space-y-2.5">
            {(rules ? facts.byLevel : LEVELS.map((l) => [l, 0] as const)).map(([l, n]) => (
              <li key={l}>
                <p className="flex items-baseline justify-between text-[13px] text-slate-600"><span>{l}</span><span className="font-mono tabular-nums text-slate-900">{n}</span></p>
                <Bar pct={rules?.length ? (100 * n) / rules.length : 0} tone={LEVEL_BAR[l] ?? "slate"} className="mt-1" />
              </li>
            ))}
          </ul>
        </Card></div>}
      </div>
    </div>
  );
}
