"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Field, Select, TextInput, linkCls } from "@/components/ui/forms";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, LIST } from "@/components/app/page-bits";
import { BandFact, Block, PageBand } from "@/components/app/page-band";
import { useRecord } from "@/components/app/use-record";
import type { RecordChapter, Rule } from "@/lib/record";
import { chapterHref } from "@/lib/desk";
import { Level, TECH_CHIP, TaskChip, TaskState, cap, catId, catName, chapterOf, tactics, techniques, useRules } from "./rules";

const LEVELS = ["critical", "high", "medium", "low", "informational"];
const rank = (l: string) => (LEVELS.indexOf(l) + LEVELS.length + 1) % (LEVELS.length + 1); // a level not in the list goes last
// One row's columns, shared with its group's head so the two line up.
const COLS = "lg:grid lg:grid-cols-[88px_minmax(0,1fr)_216px_176px_88px_16px] lg:items-center lg:gap-x-5";

/** The band's object: a rack, one stack for each category and one card for each rule. Green: the learner passed its task. */
function Rack({ groups, passed }: { groups: [string, Rule[]][]; passed: (r: Rule) => boolean }) {
  const byHeight = [...groups].sort((a, b) => b[1].length - a[1].length);
  const back = Math.floor(byHeight.length / 2);
  return [byHeight.slice(0, back), byHeight.slice(back)].map((row, z) => {
    const step = 340 / Math.max(row.length, 1);
    return row.map(([cat, rs], i) => (
      <Fragment key={cat}>
        {/* The count is on the stack's foot in front, and on its lid behind, where the front row would hide it. */}
        <Block x={i * step} y={z ? 6 : 30 + rs.length * 12} z={z * 78 - 34} w={step - 9} h={22} d={52} tone="light" i={z ? i : i + rs.length}><span className="font-mono text-[14px] font-semibold">{rs.length}</span></Block>
        {/* The passed ones lie on top, where they show. */}
        {[...rs].sort((a, b) => +passed(a) - +passed(b)).map((r, n) => (
          <Block key={r.file} x={i * step + 3 + ((n * 5) % 3)} y={30 + n * 12} z={z * 78 - 34} w={step - 17} h={10} d={44} tone={passed(r) ? "green" : "cobalt"} i={i + n} />
        ))}
      </Fragment>
    ));
  });
}

const Squares = ({ on }: { on: boolean[] }) => (
  <span aria-hidden className="flex flex-wrap gap-[3px]">{[...on].sort((a, b) => +b - +a).map((x, i) => <span key={i} className={`h-2.5 w-2.5 rounded-[2px] ${x ? "bg-emerald-500" : "bg-slate-300"}`} />)}</span>
);

/** The page's index: one line a group, a square for each thing in it. Follows the filters. */
function Rail({ title, items, legend }: { title: string; items: { id: string; name: string; on: boolean[] }[]; legend: [string, string] }) {
  return (
    <nav aria-label={title} data-block className="hidden xl:sticky xl:top-6 xl:block">
      <h2 className="px-2.5 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>
      <ul className="mt-2">
        {items.map((g) => (
          <li key={g.id}>
            <a href={`#${g.id}`} className="focus-ring block rounded-md px-2.5 py-2 no-underline transition-colors duration-150 hover:bg-[#e9effd]">
              <span className="mb-1.5 flex items-baseline justify-between gap-3 text-[14px] text-slate-800"><span>{g.name}</span><span className="font-mono text-[13px] tabular-nums text-slate-500">{g.on.length}</span></span>
              <Squares on={g.on} />
            </a>
          </li>
        ))}
      </ul>
      <ul className="mt-3 space-y-1.5 border-t border-slate-200 px-2.5 pt-3 text-[13px] text-slate-600">
        {legend.map((l, i) => <li key={l} className="flex items-baseline gap-2"><span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-[2px] ${i ? "bg-slate-300" : "bg-emerald-500"}`} />{l}</li>)}
      </ul>
    </nav>
  );
}

/** A technique's id. Blue when one of the learner's chapters lists it. */
const Tech = ({ t, taught }: { t: string; taught: boolean }) => (
  <span title={taught ? "Taught in your chapters" : undefined} className={`${TECH_CHIP} ${taught ? "border-sky-200 bg-[#e9effd] text-sky-800" : "border-slate-200 text-slate-600"}`}>{t}{taught && <span className="sr-only"> taught in your chapters</span>}</span>
);

function RuleRow({ r, c, taught }: { r: Rule; c?: RecordChapter; taught: Map<string, unknown> }) {
  const techs = techniques(r);
  return (
    <li>
      <Link href={`/app/library/${r.file}`} data-block className={`row-link focus-ring relative block px-4 py-3 no-underline focus-visible:outline-offset-[-2px] sm:px-5 lg:py-2.5 ${COLS}`}>
        <Level r={r} />
        <span className="mt-1 block min-w-0 lg:mt-0">
          <span className="row-title block text-[15px] font-medium leading-[1.4] text-slate-900 transition-colors duration-150">{r.title}</span>
          <span className="block text-[13px] leading-[1.45] text-slate-600 max-sm:line-clamp-2 sm:truncate">{r.description}</span>
        </span>
        <span className="mt-2 block min-w-0 lg:mt-0">
          <span className="flex flex-wrap gap-1">{techs.map((t) => <Tech key={t} t={t} taught={taught.has(t)} />)}</span>
          <span className="mt-0.5 block text-[13px] leading-[1.35] text-slate-500">{cap(tactics(r).join(", "))}</span>
        </span>
        <span className="mt-2 inline-flex items-center gap-2 lg:mt-0">{c ? <><TaskChip c={c} /><TaskState c={c} /></> : <span className="text-[13px] text-slate-500">Not in a task</span>}</span>
        <span className="text-[13px] text-slate-600 max-lg:ml-4 max-lg:inline-block">{r.tested ? <>Tested</> : <span className="text-slate-500">Not run</span>}</span>
        <Icon name="chevronRight" size={16} className="row-go text-slate-400 max-lg:absolute max-lg:right-4 max-lg:top-4" />
      </Link>
    </li>
  );
}

/** One group of the list: its name and count are the head of the columns below it. */
function GroupHead({ id, name, n, children }: { id: string; name: string; n: number; children?: React.ReactNode }) {
  return (
    <div className={`bg-[#eef2fb] px-4 py-2.5 text-[13px] text-[#586688] sm:px-5 ${children ? COLS : ""}`}>
      <h2 id={`${id}-h`} className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900 lg:col-span-2">{name} <span className="ml-1 font-mono text-[13px] font-normal tabular-nums text-[#586688]">{n}</span></h2>
      {children}
    </div>
  );
}

export default function LibraryPage() {
  const { rules, failed, message, retry } = useRules();
  const { rec } = useRecord();
  const [view, setView] = useState<"rules" | "coverage">("rules");
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("");
  const [tech, setTech] = useState("");
  const [mine, setMine] = useState("");

  // technique id → chapters that teach it
  const taught = useMemo(() => {
    const m = new Map<string, RecordChapter[]>();
    for (const c of rec?.chapters ?? []) for (const a of c.attack ?? []) m.set(a.toUpperCase(), [...(m.get(a.toUpperCase()) ?? []), c]);
    return m;
  }, [rec]);
  // rule file → the chapter that names it
  const chapter = useMemo(() => new Map((rules ?? []).map((r) => [r.file, chapterOf(r, rec)])), [rules, rec]);
  const isPassed = (r: Rule) => !!chapter.get(r.file)?.lab.passed;

  const ruleTech = useMemo(() => [...new Set((rules ?? []).flatMap(techniques))].sort(), [rules]);
  const allTech = useMemo(() => [...new Set([...taught.keys(), ...ruleTech])].sort(), [taught, ruleTech]);
  const levels = useMemo(() => [...new Set((rules ?? []).map((r) => r.level))].sort((a, b) => rank(a) - rank(b)), [rules]);

  const group = (rs: Rule[]) => {
    const g = new Map<string, Rule[]>();
    for (const r of rs) g.set(r.category, [...(g.get(r.category) ?? []), r]);
    for (const l of g.values()) l.sort((a, b) => rank(a.level) - rank(b.level));
    return [...g.entries()].sort(([a], [b]) => catName(a).localeCompare(catName(b)));
  };
  const shown = (rules ?? []).filter((r) =>
    (!level || r.level === level) && (!tech || techniques(r).includes(tech)) && (!mine || isPassed(r) === (mine === "passed")) &&
    (!q || `${r.title} ${r.description} ${r.category}`.toLowerCase().includes(q.toLowerCase())));
  const filtered = !!(q || level || tech || mine);
  const groups = group(shown);
  const coverage = [
    { id: "cov-both", name: "Taught, and a rule here", list: allTech.filter((t) => taught.has(t) && ruleTech.includes(t)) },
    { id: "cov-taught", name: "Taught, no rule here", list: allTech.filter((t) => !ruleTech.includes(t)) },
    { id: "cov-rule", name: "In a rule only", list: allTech.filter((t) => !taught.has(t)) },
  ].filter((g) => g.list.length);
  const techPassed = (t: string) => !!taught.get(t)?.some((c) => c.lab.passed);

  const tab = (v: typeof view, label: string, n: number) => (
    <button type="button" onClick={() => setView(v)} aria-pressed={view === v}
      className={`focus-ring -mb-px min-h-11 shrink-0 border-b-2 px-3 text-[15px] font-medium transition-colors duration-150 ${view === v ? "border-sky-700 text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
      {label} <span className="font-mono text-[13px] font-normal tabular-nums text-slate-500">{n}</span>
    </button>
  );

  return (
    <div className="page-shell !pb-36">
      <PageBand title="Detection Library"
        object={!!rules?.length && <Rack groups={group(rules)} passed={isPassed} />}
        facts={!!rules?.length && <>
          <BandFact label="named in a task you passed" value={rec ? rules.filter(isPassed).length : "-"} of={rules.length} />
          <BandFact label="with test events" value={rules.filter((r) => r.tested).length} of={rules.length} />
          <BandFact label="techniques taught in your chapters" value={rec ? ruleTech.filter((t) => taught.has(t)).length : "-"} of={ruleTech.length} />
        </>}>
        Sigma rules you can read, copy and test. Each one belongs to a task in your programme, so read it when you work that task.
      </PageBand>

      {failed && <div className="mt-6"><ErrorState message={message} onRetry={retry} /></div>}
      {!rules && !failed && (
        <div className={`mt-6 animate-pulse ${LIST}`}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i} className="h-[64px] space-y-2 px-5 py-3.5"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3 w-1/3 opacity-70" /></div>)}
        </div>
      )}
      {rules && !rules.length && (
        <div className="mt-6"><EmptyState title="No rules are loaded">The rule files are missing from this server, so there is nothing to read here. No task, queue or exam needs them. Use the feedback button to tell us.</EmptyState></div>
      )}

      {!!rules?.length && (
        <>
          <div className="mt-4 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 [scrollbar-width:none]">{tab("rules", "Rules", rules.length)}{tab("coverage", "ATT&CK coverage", allTech.length)}</div>
          <div className="mt-5 grid grid-cols-1 items-start gap-x-8 xl:grid-cols-[232px_minmax(0,1fr)]">
            {view === "rules"
              ? <Rail title="Categories" items={groups.map(([c, rs]) => ({ id: catId(c), name: catName(c), on: rs.map(isPassed) }))} legend={["You passed the task that names the rule", "Not passed yet"]} />
              : <Rail title="Techniques" items={coverage.map((g) => ({ id: g.id, name: g.name, on: g.list.map(techPassed) }))} legend={["In the chapter of a task you passed", "Not yet"]} />}

            <div className="min-w-0">
              {view === "rules" && (
                <>
                  <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[minmax(0,1fr)_auto_190px_190px]">
                    <Field label="Search" className="max-lg:col-span-2"><TextInput icon="search" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
                    <div role="group" aria-label="Level" className="max-lg:col-span-2">
                      <p aria-hidden className="mb-1.5 text-[13px] font-medium text-slate-900">Level</p>
                      <div className="flex overflow-hidden rounded-md border border-slate-300 bg-white">
                        {["", ...levels].map((l) => (
                          <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}
                            className={`focus-ring h-[42px] flex-1 whitespace-nowrap border-l border-slate-200 px-3 text-[14px] transition-colors duration-150 first:border-l-0 focus-visible:outline-offset-[-2px] md:h-[34px] ${level === l ? "bg-[#dfe8fd] font-medium text-sky-800" : "text-slate-700 hover:bg-slate-50"}`}>
                            {cap(l) || "All"}{l && <span className="ml-1.5 font-mono text-[13px] tabular-nums text-slate-500">{rules.filter((r) => r.level === l).length}</span>}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Field label="ATT&CK technique">
                      <Select value={tech} onChange={(e) => setTech(e.target.value)}>
                        <option value="">All techniques</option>{ruleTech.map((t) => <option key={t}>{t}</option>)}
                      </Select>
                    </Field>
                    <Field label="Your tasks">
                      <Select value={mine} onChange={(e) => setMine(e.target.value)}>
                        <option value="">All tasks</option><option value="passed">Passed</option><option value="open">Not passed yet</option>
                      </Select>
                    </Field>
                  </div>
                  <p className="mt-3 text-[13px] text-slate-600" role="status">{filtered && <><span className="font-mono tabular-nums">{shown.length} of {rules.length}</span> rules. </>}A technique in blue is taught in your chapters.</p>
                  {!groups.length && (
                    <div data-block className="mt-3 rounded-xl border border-slate-200 bg-white px-5 py-6">
                      <p className="text-[15px] font-medium text-slate-900">No rule matches those filters</p>
                      <p className="mt-0.5 text-[14px] text-slate-600">Clear the search or pick another level, technique or task state.</p>
                    </div>
                  )}
                  <div className="mt-3 space-y-5">
                    {groups.map(([cat, rs]) => (
                      <section key={cat} id={catId(cat)} aria-label={catName(cat)} className="scroll-mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <GroupHead id={catId(cat)} name={catName(cat)} n={rs.length}>
                          {["Technique and tactic", "Your task", "Test events"].map((h) => <span key={h} aria-hidden className="hidden whitespace-nowrap lg:block">{h}</span>)}
                        </GroupHead>
                        <ul className="divide-y divide-slate-100">{rs.map((r) => <RuleRow key={r.file} r={r} c={chapter.get(r.file)} taught={taught} />)}</ul>
                      </section>
                    ))}
                  </div>
                </>
              )}
              {view === "coverage" && (
                <div className="space-y-5">
                  {!allTech.length && <p className="rounded-xl border border-slate-200 bg-white p-4 text-[14px] text-slate-600">No technique appears in a chapter or a rule yet.</p>}
                  {coverage.map((g) => (
                    <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`} data-block className="scroll-mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <GroupHead id={g.id} name={g.name} n={g.list.length} />
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[620px] table-fixed text-left text-[14px]">
                          <thead className="text-[13px] text-slate-500"><tr><th className="w-[120px] px-4 pb-1 pt-2.5 font-normal sm:px-5">Technique</th><th className="px-4 pb-1 pt-2.5 font-normal">Taught in</th><th className="px-4 pb-1 pt-2.5 font-normal">Detected by</th></tr></thead>
                          <tbody className="align-top">
                            {g.list.map((t) => {
                              const cs = taught.get(t) ?? [], rs = rules.filter((r) => techniques(r).includes(t));
                              return (
                                <tr key={t} className="border-t border-slate-100 first:border-t-0">
                                  <td className="px-4 py-2.5 font-mono text-[13px] text-slate-900 sm:px-5">{t}</td>
                                  <td className="space-y-1.5 px-4 py-2.5">{cs.length ? cs.map((c) => <span key={c.id} className="flex items-baseline gap-2"><TaskChip c={c} /><Link href={chapterHref(c.id)} className={`min-w-0 ${linkCls}`}>{c.title}</Link>{c.lab.passed && <span className="inline-flex shrink-0 items-center gap-0.5 text-[13px] text-emerald-700"><Icon name="check" size={12} strokeWidth={2.5} />Passed</span>}</span>) : <span className="text-slate-500">No chapter</span>}</td>
                                  <td className="space-y-1.5 px-4 py-2.5">{rs.length ? rs.map((r) => <Link key={r.file} href={`/app/library/${r.file}`} className={`block w-fit ${linkCls}`}>{r.title}</Link>) : <span className="text-slate-500">No rule</span>}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  ))}
                </div>
              )}
              <p className="mt-5 max-w-[130ch] text-[13px] leading-[1.6] text-slate-500">
                These rules were written for this platform and are not tuned for any real environment. {rules.filter((r) => r.status === "experimental").length} of the {rules.length} are marked experimental. A rule marked Not run needs more than one event to decide, such as a count, a sequence or a baseline, so it has no test events here.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
