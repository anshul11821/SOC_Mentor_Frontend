"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MachineTag } from "@/components/app/page-bits";
import { EvidenceChart } from "@/components/charts/evidence-chart";
import { Icon } from "@/components/icon";
import { Md } from "@/components/md";
import { asSearch, type Filter as SiemFilter, type SiemDoc } from "@/lib/siem";
import { VERDICTS, VERDICT_MEANS, stepDraft, techId, type Answer, type Block, type EvidenceChartData, type QueryMark, type QueryRun, type Result, type Step, type Verdict, type VerdictAnswer, type WriteMark } from "@/lib/soc";
import { FloatWindow } from "./float-window";
import { Siem } from "./siem";

/**
 * The three parts of a lab step: the evidence, the answer form and what the answer key said. Evidence is the
 * product's signature (docs/DESIGN.md): alerts, tables, logs and notes sit on the dark console surface in the mono
 * face, fields labelled and timestamps in a column of their own. Everything around it is quiet. The answer forms and
 * the outcome say exactly what they always said.
 */

const KIND = { alert: "Alert", table: "Events", log: "Log", text: "Document" } as const;
/** What a block is called on its own: the title of the window it opens in. */
export const blockTitle = (b: Block) => (b.type === "alert" ? `Alert ${b.alert.id}` : b.title ?? KIND[b.type]);

/** How wide a block's window opens: a table or a log needs its columns, an alert or a note does not. */
export const winWidth = (b: Block) => (b.type === "table" || b.type === "log" ? 820 : 600);

const dim = "text-[color:var(--stage-muted)]";
const field = `text-[12px] uppercase tracking-[0.04em] ${dim}`;

/**
 * The filter over a table or a log, in the spirit of a console's search box: plain text, no case, kept in the browser.
 * It hides the rows that do not hold the text and says how many are left. It adds no data and never marks an answer.
 */
function Filter({ q, setQ, shown, total, noun }: { q: string; setQ: (v: string) => void; shown: number; total: number; noun: string }) {
  return (
    <div className={`mb-2.5 flex items-center gap-3 text-[12px] ${dim}`}>
      <label className="flex min-w-0 max-w-[280px] flex-1 items-center gap-2 rounded-md border border-[var(--stage-hair)] bg-[var(--stage-well)] pl-2.5 focus-within:border-sky-400">
        <Icon name="search" size={13} className="shrink-0" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Filter ${noun}s`} aria-label={`Filter ${noun}s`} autoComplete="off" spellCheck={false}
          className="desk-input h-8 min-w-0 flex-1 bg-transparent pr-2 text-[13px] text-[color:var(--stage-text)] outline-none placeholder:text-[color:var(--stage-muted)]" />
      </label>
      <span aria-live="polite" className="ml-auto shrink-0 tabular-nums">{q.trim() ? `${shown} of ${total}` : total} {noun}{total === 1 ? "" : "s"}</span>
    </div>
  );
}
const holds = (text: string, q: string) => text.toLowerCase().includes(q.trim().toLowerCase());
const None = ({ q, noun }: { q: string; noun: string }) => <p className={`py-2 text-[13px] ${dim}`}>No {noun} holds &ldquo;{q.trim()}&rdquo;.</p>;

type Table = Extract<Block, { type: "table" }>;

/** A table's rows on the console surface: an evidence table, and the rows a typed search returned. */
function Rows({ h, rows, tone }: { h: string[]; rows: string[][]; /** A text colour for row i, where a row carries a status. */ tone?: (i: number) => string }) {
  return (
    <div className="-mx-2 overflow-x-auto overscroll-x-contain">
      <table className="w-full border-collapse text-[13px] leading-[1.5]">
        <thead className="bg-[var(--stage)]"><tr>{h.map((c, i) => <th key={i} scope="col" className={`whitespace-nowrap border-b border-[var(--stage-hair)] px-2 pb-1.5 pt-0.5 text-left font-normal ${field}`}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i} className={`border-b border-[var(--stage-hair)]/70 last:border-b-0 ${tone?.(i) ?? ""}`}>{row.map((c, j) => <td key={j} className={`px-2 py-1.5 align-top tabular-nums ${c.length > 40 ? "min-w-[220px] [overflow-wrap:anywhere]" : c.length <= 24 ? "whitespace-nowrap" : "min-w-[160px]"}`}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function TableBody({ b }: { b: Table }) {
  const [q, setQ] = useState("");
  const rows = b.r.filter((row) => holds(row.join("\n"), q));
  return (
    <>
      {b.r.length > 1 && <Filter q={q} setQ={setQ} shown={rows.length} total={b.r.length} noun="row" />}
      {rows.length === 0 ? <None q={q} noun="row" /> : <Rows h={b.h} rows={rows} />}
    </>
  );
}

/** A log line's leading timestamp, so the eye can run down the times and the events apart. */
const STAMP = /^(\[?\d{4}-\d{2}-\d{2}[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?\]?|\[?\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?\]?)(\s+)/;

function LogBody({ b }: { b: Extract<Block, { type: "log" }> }) {
  const [q, setQ] = useState("");
  const lines = b.lines.filter((l) => holds(l, q));
  return (
    <>
      {b.lines.length > 1 && <Filter q={q} setQ={setQ} shown={lines.length} total={b.lines.length} noun="line" />}
      {lines.length === 0 ? <None q={q} noun="line" /> : (
        <pre className="m-0 overflow-x-auto overscroll-x-contain text-[13px] leading-[1.65] tabular-nums">
          {lines.map((l, i) => {
            const m = STAMP.exec(l);
            return <span key={i} className="block">{m ? <><span className={dim}>{m[1]}</span>{m[2]}{l.slice(m[0].length)}</> : l}</span>;
          })}
        </pre>
      )}
    </>
  );
}

/** The view last chosen on each charted block, so it holds from step to step and in the block's own window. */
const views = new Map<string, "chart" | "raw">();

/**
 * A table or a log with a chart of itself (lib/soc EvidenceChartData): the chart first, the raw rows one click away and
 * untouched, filter included. Reading the rows is the job; the chart is a second view of them.
 */
function Charted({ chart, title, raw, id, children }: { chart: EvidenceChartData; title: string; /** What the other view is called. */ raw: string; id: string; children: ReactNode }) {
  const [view, setView] = useState(() => views.get(id) ?? "chart");
  return (
    <>
      <div role="group" aria-label="How to show this evidence" className="mb-3 inline-flex rounded-md border border-[var(--stage-edge)] p-0.5 font-sans">
        {([["chart", "Chart"], ["raw", raw]] as const).map(([v, name]) => (
          <button key={v} type="button" data-ev-view={v} aria-pressed={view === v} onClick={() => { views.set(id, v); setView(v); }}
            className={`focus-ring-stage h-7 rounded px-3 text-[13px] font-medium transition-colors duration-150 motion-reduce:transition-none max-md:h-11 max-md:px-4 ${view === v ? "bg-[var(--stage-text)] text-[color:var(--stage)]" : "text-[color:var(--stage-dim)] [@media(hover:hover)_and_(pointer:fine)]:hover:text-white"}`}>{name}</button>
        ))}
      </div>
      {view === "chart" ? <EvidenceChart chart={chart} label={title} /> : children}
    </>
  );
}

/** Severity is a status, so it may carry a status colour; nothing else in a block does. */
const sevInk = (v: string) => (/crit|high/i.test(v) ? "text-rose-300" : /med/i.test(v) ? "text-amber-300" : "");

/** A block's contents with no frame: what the step shows inside a console block, and what its window shows beside it. */
export function BlockBody({ b }: { b: Block }) {
  if (b.type === "alert") {
    const a = b.alert;
    const rows: [string, string | undefined][] = [["Alert", a.title], ["Severity", a.severity], ["Time", a.time], ["Source", a.source], ["Host", a.host], ["User", a.user], ["Tenant", a.tenant], ...(a.fields ?? [])];
    return (
      <dl className="m-0 grid grid-cols-[minmax(0,112px)_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px] leading-[1.5] max-sm:grid-cols-[minmax(0,88px)_minmax(0,1fr)] max-sm:gap-x-3">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className={`pt-px [overflow-wrap:anywhere] ${field}`}>{k}</dt>
            <dd className={`m-0 min-w-0 break-words tabular-nums ${k === "Alert" ? "font-medium text-white" : k === "Severity" ? sevInk(v!) : ""}`}>{v}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (b.type === "table" || b.type === "log") {
    const body = b.type === "table" ? <TableBody b={b} /> : <LogBody b={b} />;
    const id = b.chart ? JSON.stringify([b.title, b.chart]) : "";
    return b.chart ? <Charted key={id} id={id} chart={b.chart} title={blockTitle(b)} raw={b.type === "table" ? "Table" : "Log"}>{body}</Charted> : body;
  }
  return <div className="max-w-[86ch] text-[13px] leading-[1.65]"><Md md={b.md} /></div>;
}

/** A block alone in a floating window: the console surface, edge to edge. */
export const EvidencePane = ({ b }: { b: Block }) => <div data-block={b.type} className="desk-console min-h-full min-w-fit bg-[var(--stage)] px-4 py-3.5 font-mono text-[color:var(--stage-text)]"><BlockBody b={b} /></div>;

/** One piece of evidence in the step: a console block with a quiet header (what it is, and the way to a window). */
export function DataBlock({ b, action }: { b: Block; action?: ReactNode }) {
  const title = b.type === "alert" ? b.alert.id : b.title;
  return (
    <section aria-label={blockTitle(b)} data-block={b.type} className="desk-console overflow-hidden rounded-lg bg-[var(--stage)] font-mono text-[color:var(--stage-text)]">
      <header className="flex items-start gap-3 border-b border-[var(--stage-hair)] py-2 pl-4 pr-2">
        <p className="m-0 min-w-0 flex-1 py-0.5 text-[13px] leading-[1.45] [text-wrap:pretty]">
          <span className={`mr-2.5 ${field}`}>{KIND[b.type]}</span>
          {title && <span className="font-medium text-white">{title}</span>}
        </p>
        {action}
      </header>
      <div className="px-4 py-3.5"><BlockBody b={b} /></div>
    </section>
  );
}

const box = "flex min-h-10 cursor-pointer items-start gap-2.5 rounded-md border border-slate-200 bg-white px-3 py-2.5 text-[14px] leading-[1.45] text-slate-800 transition-colors duration-150 has-[:checked]:border-sky-600 has-[:checked]:bg-sky-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sky-600 has-[:disabled]:cursor-not-allowed max-sm:min-h-11 [@media(hover:hover)_and_(pointer:fine)]:hover:border-slate-300";
const mark = "mt-[3px] h-4 w-4 shrink-0 accent-sky-700";
const legend = "mb-2 p-0 text-[13px] font-medium text-slate-700";
const input = "desk-input focus-ring rounded-md border border-slate-300 bg-white text-[14px] font-normal text-slate-900";

const FIRST_ANSWER = "Your first answer is the one recorded. You see the key and the reason straight away.";
const left = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

/**
 * The answer form: the one thing in the step window the learner writes on. No frame of its own; the panel is its
 * frame. Each kind says in one line how to answer it, beside the control the rule applies to. The button is not here:
 * it sits in the panel's foot (`form=`), which never scrolls away, and `onState` tells that foot whether the form can
 * be checked yet and, if not, why.
 */
export function AnswerSheet({ step: s, id, onSubmit, onState, run }: { step: Step; /** The form's id, for the button in the foot. */ id: string; onSubmit: (a: Answer) => void; onState: (st: { ready: boolean; why: string }) => void; /** Runs a typed search on a query step (lib/soc `runQuery`). */ run?: (q: string) => Promise<QueryRun> }) {
  const [pick, setPick] = useState<number | null>(null);
  const [ticks, setTicks] = useState<number[]>([]);
  // What was typed here before a reload or an ended session (lib/soc.ts stepDraft). `id` ends in "<chapter>-<n>".
  const at = id.replace("answer-form-", "");
  const [was] = useState(() => stepDraft(at).get());
  const [vals, setVals] = useState<string[]>(() => (s.fields ?? []).map((_, i) => String(was.vals?.[i] ?? "")));
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [escalate, setEscalate] = useState<boolean | null>(null);
  const [techs, setTechs] = useState<string[]>([]);
  // "None of these", said out loud: the techniques are part of the answer, so an untouched group is not an answer.
  // It is sent as an empty list, which the key scores as it always did (backend/app/soc.py, `t_frac`).
  const [noTech, setNoTech] = useState(false);
  const techDone = !s.techOpt?.length || techs.length > 0 || noTech;
  const min = s.minWords ?? 0;
  const [text, setText] = useState(String(was.text ?? ""));
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const empty = vals.filter((v) => !v.trim()).length;
  // A typed search: what is in the bar, and what the last run of it returned. Only a search that has just been run,
  // was read and returned something can be checked, so a typing slip never becomes the recorded answer.
  const table = s.kind === "query" ? querySource(s) : undefined;
  const [q, setQ] = useState(String(was.q ?? ""));
  useEffect(() => { if (s.kind === "write" || s.kind === "fill" || s.kind === "query") stepDraft(at).set({ text, vals, q }); }, [at, s.kind, text, vals, q]);
  const help = useRef<HTMLDetailsElement>(null);
  const toHelp = <button type="button" data-query-help-link onClick={() => { const d = help.current; if (d) { d.open = true; d.querySelector("summary")?.focus(); d.scrollIntoView({ block: "nearest" }); } }} className="focus-ring-stage rounded font-medium text-sky-300 underline underline-offset-2">What you can type</button>;
  const [ran, setRan] = useState<(QueryRun & { q: string }) | null>(null);
  const [running, setRunning] = useState(false);
  const [siem, setSiem] = useState(false);
  const siemButton = useRef<HTMLButtonElement>(null);
  const closeSiem = () => { setSiem(false); siemButton.current?.focus(); };
  const typed = q.trim().replace(/\s+/g, " ");
  const current = !!ran && ran.q === typed;
  const search = async () => {
    if (!typed || !run || running) return;
    setRunning(true);
    try { setRan({ ...(await run(typed)), q: typed }); }
    catch (e) { setRan({ q: typed, rows: [], total: table?.r.length ?? 0, error: e instanceof Error ? e.message : "Could not run that search." }); }
    finally { setRunning(false); }
  };

  const answer: Answer | undefined =
    s.kind === "read" ? null
      : s.kind === "pick" ? pick ?? undefined
        : s.kind === "multi" ? (ticks.length ? ticks : undefined)
          : s.kind === "fill" ? (empty === 0 ? vals : undefined)
            : s.kind === "verdict" ? (verdict && escalate !== null && techDone ? { verdict, escalate, techniques: techs } : undefined)
              : s.kind === "query" ? (current && !ran.error && ran.rows.length > 0 ? typed : undefined)
                : words >= Math.max(min, 1) ? text : undefined;
  // Why the button is grey, in the words of the kind of answer.
  const why = answer !== undefined ? (s.kind === "read" ? "" : FIRST_ANSWER)
    : s.kind === "pick" ? "Choose one option."
      : s.kind === "multi" ? "Tick at least one."
        : s.kind === "fill" ? (empty === vals.length ? "Fill every box first." : `${left(empty, "box", "boxes")} left.`)
          : s.kind === "verdict" ? (verdict && escalate !== null ? "Techniques: tick the ones the evidence shows, or None of these."
            : `Choose a verdict${techDone ? " and" : ","} say whether you escalate${techDone ? "" : ", and tick the techniques or None of these"}.`)
            : s.kind === "query" ? (!typed ? "Type a search and run it." : !current ? (ran ? "You changed the search. Run it again before you check it." : "Run your search first.")
              : ran.error ? "Fix the search and run it again." : "No rows match. Change the search and run it again.")
              : `${left(Math.max(min, 1) - words, "more word", "more words")}.`;
  const tell = useRef(onState);
  useEffect(() => { tell.current = onState; });
  useEffect(() => { tell.current({ ready: answer !== undefined, why }); }, [answer !== undefined, why]); // eslint-disable-line react-hooks/exhaustive-deps -- the two values the foot shows

  const note = "m-0 text-[13px] leading-[1.5] text-slate-600";
  return (
    <section aria-labelledby={`answer-${s.n}`}>
      <h3 id={`answer-${s.n}`} className="m-0 mb-2.5 text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{s.kind === "read" ? "Confirm" : s.kind === "verdict" ? "Your verdict" : "Your answer"}</h3>
      <form id={id} onSubmit={(e) => { e.preventDefault(); if (answer !== undefined) onSubmit(answer); }} className="grid gap-4">
        {s.kind === "read" && <p className="m-0 text-[14px] leading-[1.55] text-slate-600">Nothing to produce on this step. Read the material, then continue.</p>}
        {s.kind === "pick" && (
          <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0"><legend className={legend}>Choose one.</legend>
            {s.opt?.map((o, i) => <label key={i} className={box}><input type="radio" name={`s${s.n}`} checked={pick === i} onChange={() => setPick(i)} className={mark} />{o}</label>)}
          </fieldset>
        )}
        {s.kind === "multi" && (
          <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0"><legend className={legend}>Tick every one that applies. A wrong tick cancels a right one.</legend>
            {s.opt?.map((o, i) => <label key={i} className={box}><input type="checkbox" checked={ticks.includes(i)} onChange={() => setTicks(toggle(ticks, i))} className={mark} />{o}</label>)}
          </fieldset>
        )}
        {s.kind === "fill" && (
          <>
            <p data-fill-rule className={note}>Copy each value as the evidence prints it. Capitals and extra spaces are ignored.</p>
            {s.fields?.map((f, i) => (
              <label key={i} className="grid gap-1.5 text-[13px] font-medium text-slate-700">{f.label}
                <input value={vals[i]} onChange={(e) => setVals(vals.map((v, j) => (j === i ? e.target.value : v)))} maxLength={200} autoComplete="off" spellCheck={false}
                  placeholder={f.hint ?? ""} aria-describedby={f.hint ? `hint-${s.n}-${i}` : undefined}
                  className={`${input} h-10 px-3 font-mono placeholder:text-slate-500 max-sm:h-11`} />
                {f.hint && <span id={`hint-${s.n}-${i}`} className="sr-only">Format: {f.hint}</span>}
              </label>
            ))}
          </>
        )}
        {s.kind === "verdict" && (
          <>
            <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0"><legend className={legend}>Verdict</legend>
              {VERDICTS.map(([v, name]) => <label key={v} className={box}><input type="radio" name={`v${s.n}`} checked={verdict === v} onChange={() => setVerdict(v)} className={mark} /><span>{name}<span className="mt-0.5 block text-[13px] leading-[1.4] text-slate-600">{VERDICT_MEANS[v]}</span></span></label>)}
            </fieldset>
            <fieldset className="m-0 grid min-w-0 grid-cols-2 gap-2 border-0 p-0"><legend className={`${legend} leading-[1.5]`}>Escalate to L2? <span className="font-normal text-slate-600">L1 escalates every true positive, except one a control already stopped with no user action and nothing left to contain. L1 closes that one with a ticket that says what stopped it.</span></legend>
              {([[true, "Yes, escalate"], [false, "No, close it at L1"]] as const).map(([v, name]) => <label key={name} className={box}><input type="radio" name={`e${s.n}`} checked={escalate === v} onChange={() => setEscalate(v)} className={mark} />{name}</label>)}
            </fieldset>
            <fieldset data-tech className="m-0 grid min-w-0 gap-2 border-0 p-0"><legend className={`${legend} leading-[1.5]`}>ATT&amp;CK techniques. Tick each one the evidence shows, whatever your verdict. Choose None of these only when the activity matches no technique. A wrong extra tick lowers this part. Look an ID up in Threat Intel › ATT&amp;CK reference.</legend>
              {s.techOpt?.map((o) => <label key={o} className={box}><input type="checkbox" checked={techs.includes(techId(o))} onChange={() => { setTechs(toggle(techs, techId(o))); setNoTech(false); }} className={mark} />{o}</label>)}
              {!!s.techOpt?.length && <label className={box}><input type="checkbox" data-tech-none checked={noTech} onChange={() => { setNoTech(!noTech); setTechs([]); }} className={mark} />None of these</label>}
            </fieldset>
          </>
        )}
        {s.kind === "query" && table && (
          <div data-query className="grid gap-3">
            <p className={note}>Type a search over <span className="font-medium text-slate-900">{table.title ?? "the table"}</span>, run it and read the rows it returns. Run as many as you like. Only the search you check is recorded.</p>
            <div className="desk-console grid gap-2.5 rounded-lg bg-[var(--stage)] px-3.5 py-3 font-mono text-[color:var(--stage-text)]">
              <label htmlFor={`q-${s.n}`} className={field}>Search</label>
              <div className="flex items-start gap-2">
                <textarea id={`q-${s.n}`} data-query-bar value={q} onChange={(e) => setQ(e.target.value.replace(/[\r\n]+/g, " "))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }}
                  rows={2} maxLength={300} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" placeholder="field:value AND field:value" aria-describedby={`q-fields-${s.n} q-out-${s.n}`}
                  className="desk-input min-w-0 flex-1 resize-none rounded-md [font-variant-ligatures:none] border border-[var(--stage-hair)] bg-[var(--stage-well)] px-2.5 py-1.5 text-[13px] leading-[1.5] text-[color:var(--stage-text)] outline-none placeholder:text-[color:var(--stage-muted)] focus:border-sky-400 focus:ring-1 focus:ring-sky-400" />
                <button type="button" data-run onClick={search} disabled={!typed || running} className="desk-btn desk-btn-secondary focus-ring font-sans disabled:opacity-60">{running ? "Running…" : "Run"}</button>
              </div>
              <button type="button" data-open-siem ref={siemButton} onClick={() => setSiem(true)} className="focus-ring-stage inline-flex min-h-7 items-center gap-1.5 justify-self-start rounded font-sans text-[13px] font-medium text-[color:var(--stage-text)] underline decoration-[color:var(--stage-muted)] underline-offset-[3px] max-sm:min-h-11"><Icon name="search" size={13} />Open in the SIEM</button>
              <p id={`q-fields-${s.n}`} className={`m-0 text-[12px] leading-[1.6] ${dim}`}>Fields: <span className="text-[color:var(--stage-text)]">{table.h.join("  ")}</span>. Enter runs the search.</p>
              <div id={`q-out-${s.n}`} data-query-out aria-live="polite" className="grid gap-2 border-t border-[var(--stage-hair)] pt-2.5">
                {!ran ? <p className={`m-0 text-[13px] ${dim}`}>No search run yet. {table.r.length} rows in the table.</p>
                  : ran.error ? <p role="alert" data-query-error className="m-0 font-sans text-[13px] leading-[1.5] text-amber-300 [overflow-wrap:anywhere]"><span className="font-semibold">Not run. </span>{ran.error} {toHelp}</p>
                    : (
                      <>
                        <p data-query-count className={`m-0 text-[13px] tabular-nums ${current ? "text-white" : dim}`}>{ran.rows.length} of {ran.total} {ran.total === 1 ? "row" : "rows"} match{ran.rows.length === 1 ? "es" : ""}{current ? "" : " the search you ran before this change"}</p>
                        {ran.hint && <p data-query-hint className="m-0 font-sans text-[13px] leading-[1.5] text-amber-300 [overflow-wrap:anywhere]">{ran.hint} {toHelp}</p>}
                        {ran.rows.length > 0 && <div className={`max-h-[300px] overflow-y-auto overscroll-contain px-2 ${current ? "" : "opacity-60"}`}><Rows h={table.h} rows={ran.rows.map((i) => table.r[i]).filter(Boolean)} /></div>}
                      </>
                    )}
              </div>
            </div>
            <details ref={help} data-query-help className="rounded-md border border-slate-200 px-3 py-2 text-[13px] leading-[1.5] text-slate-700">
              <summary className="focus-ring cursor-pointer rounded font-medium text-slate-900 max-sm:py-2">What you can type</summary>
              <dl className="m-0 mt-2 grid gap-2">
                {QUERY_HELP.map(([code, means]) => <div key={code}><dt className="font-mono text-[13px] text-slate-900 [font-variant-ligatures:none]">{code}</dt><dd className="m-0 text-slate-600">{means}</dd></div>)}
              </dl>
              <p className="m-0 mt-2.5 border-t border-slate-200 pt-2 text-slate-600">This is a practice search over this step&rsquo;s table, not a live SIEM. It reads like the Wazuh dashboard&rsquo;s query language (DQL) from the home lab, and supports only what is listed here. In the real one capitals count in most fields, you write <span className="font-mono">and</span> between every two terms, a star inside double quotes is not a wildcard, and <span className="font-mono">field=value</span> is not accepted.</p>
            </details>
          </div>
        )}
        {s.kind === "write" && (
          <label className="grid gap-1.5 text-[13px] font-medium text-slate-700">Write it here
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} maxLength={6000}
              placeholder={s.eg} aria-describedby={s.eg ? `eg-${s.n}` : undefined} className={`${input} p-3 leading-[1.6] placeholder:text-slate-500`} />
            {s.eg && <span id={`eg-${s.n}`} className="sr-only">{s.eg}</span>}
            <span className="text-[12px] font-normal tabular-nums text-slate-500">{words} {words === 1 ? "word" : "words"}{min ? `, at least ${min}` : ""}</span>
            <span className={`${note} font-normal`}>Write it in your own words. An answer copied from the evidence or the example scores nothing.</span>
          </label>
        )}
      </form>
      {/* Outside the form: a search typed in the window must not send this step's answer. */}
      {siem && table && <StepSiem table={table} question={s.t} q={typed} onClose={closeSiem} onUse={(x) => { setQ(x); setSiem(false); requestAnimationFrame(() => document.getElementById(`q-${s.n}`)?.focus()); }} />}
    </section>
  );
}

/**
 * A query step's table in the SIEM screen, in a large window over the step. It is for looking round: the step is still
 * run and marked from its own search bar, and "Use this search" only writes there. It reads searches exactly as the
 * server does (lib/siem.ts `exact`). The table's times stay text, so a time is part of the search and never of the chart.
 */
function StepSiem({ table, question, q, onClose, onUse }: { table: Table; question: string; q: string; onClose: () => void; onUse: (q: string) => void }) {
  const [docs] = useState<SiemDoc[]>(() => table.r.map((r, i) => ({ id: `row ${i + 1}`, at: null, fields: Object.fromEntries(table.h.map((h, j) => [h, r[j]])), index: "table", ticketable: false })));
  const [seen, setSeen] = useState({ q, filters: [] as SiemFilter[] });
  const use = asSearch(seen.q, seen.filters);
  const [wide] = useState(() => matchMedia("(min-width: 1040px)").matches);
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[66]">
      <FloatWindow title="SIEM" eyebrow={table.title} width={1500} height={900} cover onClose={onClose}>
        <div className="flex h-full flex-col">
          {/* The window covers the step, so it brings the question along. */}
          <details data-siem-question open={wide} className="group/q shrink-0 border-b border-slate-200 bg-white text-[13px] leading-[1.5] text-slate-800">
            <summary className="focus-ring flex min-h-9 cursor-pointer list-none items-center gap-2 px-3 [outline-offset:-2px] max-sm:min-h-11 [&::-webkit-details-marker]:hidden"><Icon name="chevronRight" size={14} className="shrink-0 text-slate-500 group-open/q:rotate-90" /><span className="shrink-0 font-semibold text-slate-900">What the step asks</span><span className="min-w-0 flex-1 truncate text-slate-600 group-open/q:hidden">{question}</span></summary>
            <p className="m-0 max-h-[40vh] max-w-[110ch] overflow-y-auto px-3 pb-2.5 pl-[34px]">{question}</p>
          </details>
          <div className="min-h-0 flex-1 max-[980px]:overflow-y-auto"><Siem docs={docs} indices={[{ id: "table", label: "This step\u2019s table" }]} columns={table.h} exact seed={{ q, n: 1 }} onView={setSeen} /></div>
          <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 bg-white px-3 py-2">
            <p className="m-0 min-w-0 flex-1 basis-[220px] text-[13px] leading-[1.45] text-slate-600">
              {use === null ? "A filter here holds a double quote, which a typed search cannot. Remove it and search for a part of the value instead."
                : use.length > 300 ? "This search is over 300 characters, the most the step accepts."
                  : use ? <span className="block truncate font-mono text-[12.5px] text-slate-900 [font-variant-ligatures:none]" title={use}>{use}</span> : "Run a search or add a filter. The step is marked from its own search bar."}
            </p>
            <button type="button" data-use-search disabled={!use || use.length > 300} onClick={() => use && onUse(use)} className="desk-btn desk-btn-primary focus-ring">Use this search</button>
          </div>
        </div>
      </FloatWindow>
    </div>, document.body);
}

/** The table a typed search runs over: the step's first table block, as backend/app/soc.py `step_table` picks it. */
const querySource = (s: Step) => s.data?.find((b): b is Table => b.type === "table");
/** What the search bar reads, as backend/app/query.py reads it. Placeholders only: never a field or a value of a step. */
const QUERY_HELP: [string, string][] = [
  ["field:value", "The field is exactly that value. Capitals are ignored. field=value means the same."],
  ['field:"two words"', "Double quotes keep spaces, or a colon, inside one value."],
  ["field:abc*   field:*abc   field:*abc*", "Starts with, ends with, holds."],
  ["field>=10   field<10", "Larger or smaller, with >, >=, < and <=. Numbers are compared as numbers, times as they are written."],
  ["AND   OR   NOT   ( )", "Join terms. NOT is read first, then AND, then OR. Brackets change the order. Two terms side by side mean AND."],
  ["value", "With no field, the rows where any field is exactly that value."],
];

/** The rule of each kind of answer, in one line. It is what backend/app/soc.py `grade` does, whatever the step's own card adds. */
const ruleOf = (s: Step) => (s.kind === "pick" ? "All of the step's points for the right option, none for any other."
  : s.kind === "multi" ? "Each right tick earns an equal share. Each wrong tick cancels one right tick."
    : s.kind === "fill" ? "Each box is checked on its own and earns an equal share."
      : s.kind === "verdict" ? "The verdict is worth half the step, the escalation decision a fifth and the techniques the rest."
        : s.kind === "query" ? "Your search is run and its rows are compared with the rows the key expects. Exactly those rows earn all of the step's points, however the search is written. Any other set earns none."
        : s.kind === "write" ? "Each of these earns an equal share of the points." : "");

/** The rubric of a written answer, before it is given: what is looked for, and never which facts. backend/app/soc.py `grade` and RUBRIC_EXTRA. */
const WRITE_RUBRIC = [
  "The facts a right answer has to state, one by one. Any wording that says the same counts.",
  "It is clear to the person it is written for. Only the AI model marks this.",
  "It does what the question asks for. Only the AI model marks this.",
];
const writeLimits = (s: Step) => `An idea that goes against the method caps the step at half its points. ${s.minWords ? `Under ${s.minWords} words, or copied` : "An answer copied"} from the evidence or the example, it earns nothing.`;

/**
 * How the answer will be judged, above the form so it is read before the answer is given: the rule of the kind in one
 * line, and the automatic fail on the step it applies to and on no other.
 * ponytail: `critical` is in the answer key today and the API does not send it with the step, so the line prints
 * nowhere until it does (backend/scripts/build_soc.py KEY_FIELDS; `Step` in lib/soc.ts).
 */
export function CheckRule({ step: s }: { step: Step }) {
  if (s.kind === "read") return null;
  const critical = !!(s as Step & { critical?: boolean }).critical && (s.kind === "verdict" || s.kind === "pick");
  return (
    <div data-check-rule className="grid gap-1.5 text-[13px] leading-[1.5] text-slate-700">
      <p className="m-0"><span className="font-semibold text-slate-900">How this is checked: </span>{ruleOf(s)}</p>
      {s.kind === "write" && (
        <>
          <ul data-write-rubric className="m-0 grid list-disc gap-0.5 pl-5 marker:text-slate-400">{WRITE_RUBRIC.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="m-0">{writeLimits(s)}</p>
        </>
      )}
      {critical && (
        <p data-autofail className="m-0 flex gap-2 text-slate-900"><Icon name="alertTriangle" size={15} className="mt-0.5 shrink-0 text-rose-600" /><span>Automatic fail on this step: {s.kind === "verdict" ? "a wrong verdict or a wrong escalation decision" : "a wrong option"} here fails the task whatever the total.</span></p>
      )}
    </div>
  );
}

/** Under the form, the rest of it: the step's own `check` card when it has one, who marks it, and the way to the full rules. */
export function CheckedHow({ step: s, onRules }: { step: Step; onRules: () => void }) {
  const own = s.how?.cards?.find((c) => c.k === "check")?.x;
  if (s.kind === "read") return null;
  return (
    <section data-checked-how aria-label="More on how this is checked" className="grid gap-1.5 rounded-md border border-dotted border-slate-400 px-3 py-2.5 text-[13px] leading-[1.5] text-slate-700">
      {own && <><h3 className="m-0 text-[13px] font-semibold text-slate-900">On this step</h3><p className="m-0">{own}</p></>}
      <p className="m-0">{s.kind === "write"
        ? "Marked after you submit, never before. An AI model marks it against a rubric when the model can be reached; the platform's keyword check marks it when it cannot. The result says which of the two it was. No person marks it."
        : "Checked by the platform against an answer key. No person and no AI model marks it."}</p>
      <button type="button" onClick={onRules} className="focus-ring w-fit rounded text-left font-medium text-sky-700 underline underline-offset-2 max-sm:min-h-11">How a task is marked</button>
    </section>
  );
}

/**
 * The word of `text` that a key word of the write check begins: the check reads stems ("hypothes"), and a learner
 * reads words ("hypothesis"). Shown only; the marking is the server's. A key word starts a word, as in soc.py.
 */
export function wordFor(stem: string, text: string) {
  const p = stem.trim().replace(/\s+/g, " ");
  if (!p) return null;
  const m = new RegExp((/^[a-z0-9]/i.test(p) ? "(?<!\\w)" : "") + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\w*", "i").exec(text.replace(/\s+/g, " "));
  return m ? m[0] : null;
}
/**
 * The key words of one fact as a learner can read them: each as the whole word the model answer uses. A stem the model
 * answer does not hold ("hypothes") is left out when another reads whole, so the line says "such as".
 */
export function looked(group: string[], model: string) {
  const whole = group.map((p) => wordFor(p, model)).filter((w): w is string => !!w);
  return (whole.length ? whole : group).filter((w, i, all) => all.findIndex((x) => x.toLowerCase() === w.toLowerCase()) === i);
}
const quoted = (ws: string[]) => ws.map((w) => `\u201c${w}\u201d`).join(ws.length > 2 ? ", " : " or ").replace(/, ([^,]*)$/, " or $1");

/** One fact of the key as a learner reads it: at most three of its words, spelt as the model answer spells them. */
const factWords = (g: string[], model: string) => quoted(looked(g, model).slice(0, 3));
/** The two lines an AI mark adds after the key's facts, in the order of backend/app/soc.py RUBRIC_EXTRA. */
const RUBRIC_EXTRA = ["It is clear on a first reading", "It does what the question asks for"];
const sub = "m-0 text-[13px] font-semibold text-slate-900";

/**
 * The self-check of a written answer: up to four yes/no questions made from the facts the key asks for, ticked by the
 * learner for themselves with the model answer beside their own. For learning only: nothing is sent, nothing is saved
 * and no score moves.
 * ponytail: the key's first four facts, not a chosen four.
 */
function SelfCheck({ must, model }: { must: string[][]; model: string }) {
  const id = useId();
  const qs = must.slice(0, 4).map((g) => (g.every((p) => !/[a-z0-9]/i.test(p)) ? "Did you ask a question?" : `Did you name ${factWords(g, model)}?`));
  const [yes, setYes] = useState<boolean[]>(() => qs.map(() => false));
  const k = yes.filter(Boolean).length;
  return (
    <section data-self-check aria-labelledby={id} className="mt-4 grid gap-2 border-t border-slate-200 pt-3.5">
      <h3 id={id} className="m-0 text-[14px] font-semibold text-slate-900">Check it yourself</h3>
      <p className="m-0 text-[13px] leading-[1.5] text-slate-600">Read the model answer against your own, then tick each one your answer does. The ticks are yours: they change no score and are not saved.</p>
      {qs.map((q, i) => <label key={i} className={box}><input type="checkbox" checked={yes[i]} onChange={() => setYes(yes.map((v, j) => (j === i ? !v : v)))} className={mark} />{q}</label>)}
      <p aria-live="polite" className="m-0 text-[13px] leading-[1.5] text-slate-600">{k} of {qs.length} ticked.{k < qs.length ? " For each one left, find it in the model answer and see how it is said." : " Read the model answer once more for how it says each one."}</p>
    </section>
  );
}

/**
 * A written answer once it is recorded: which of the two marked it (the AI model or the keyword check), the answer
 * with the model answer beside it, the self-check, then the mark line by line. The AI model's lines wear the dotted
 * violet outline of machine output (components/app/page-bits MachineTag) and say that no person read the answer.
 * Nothing here is drawn before the step has a result.
 */
function WriteOutcome({ step: s, r }: { step: Step; r: Result }) {
  const d: Result["detail"] & WriteMark = r.detail;
  const text = (d.answer as string) ?? "", model = r.reveal.model ?? "", must = r.reveal.must ?? [];
  const by = d.copied ? "Refused by the copy check · no AI model was asked"
    : d.short ? "Too short to mark · no AI model was asked"
      : d.markedBy === "ai" ? "Marked by an AI model · not a person\u2019s judgement"
        : `Marked by the keyword check${d.aiWhy === "off" ? " · the AI model is not switched on" : d.aiWhy === "down" ? " · the AI model could not be reached" : ""}`;
  return (
    <>
      <p data-marked-by={d.copied ? "copy" : d.short ? "short" : d.markedBy ?? "keywords"} className="m-0 mt-2.5"><MachineTag>{by}</MachineTag></p>
      {d.short && <p className="m-0 mt-2 text-slate-700">Too short to check: {d.words} words{s.minWords ? `, and this step needs ${s.minWords}` : ""}.</p>}
      {d.copied && <p data-copied className="m-0 mt-2 text-slate-700">Most of this answer is copied word for word from the {d.copied === "model" ? "model answer" : d.copied === "example" ? "example in the box" : "evidence"}, so it scores nothing. Saying it in your own words is the skill this step practises.</p>}
      {!!d.contradicts?.length && (
        <section data-contradicts aria-label="Against the method" className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-slate-800">
          <h3 className="m-0 flex items-center gap-2 text-[13px] font-semibold text-amber-900"><Icon name="alertTriangle" size={14} className="shrink-0" />Part of your answer goes against the method</h3>
          <ul className="m-0 mt-1.5 grid list-none gap-1.5 p-0">{d.contradicts.map((say, i) => <li key={i} className="[overflow-wrap:anywhere]">{say}</li>)}</ul>
          <p className="m-0 mt-1.5 text-[13px] leading-[1.5] text-slate-700">For that, the step earns at most half its points and does not pass, whatever else the answer names. {d.markedBy === "ai" ? "Software found it, and software can be wrong." : "The keyword check found it by its wording."} If you meant the opposite, the model answer shows how to say it plainly.</p>
        </section>
      )}
      <div className="@container mt-3">
        <div className="grid gap-3 @[520px]:grid-cols-2">
          <div><h3 className={sub}>Your answer</h3><p className="m-0 mt-1 whitespace-pre-wrap text-slate-700 [overflow-wrap:anywhere]">{text}</p></div>
          {model && <div data-model-answer><h3 className={sub}>Model answer</h3><p className="m-0 mt-1 whitespace-pre-wrap text-slate-700 [overflow-wrap:anywhere]">{model}</p></div>}
        </div>
      </div>
      {must.length > 0 && model && <SelfCheck must={must} model={model} />}
      {!d.short && !d.copied && must.length > 0 && (d.markedBy === "ai" ? (
        <section data-ai-mark aria-label="The AI model's mark" className="mt-4 rounded-lg border border-dashed border-violet-300 px-3.5 py-3">
          <h3 className={sub}>The AI model&rsquo;s mark, line by line</h3>
          <ul className="m-0 mt-2 grid list-none gap-2 p-0">
            {(d.covered ?? []).map((met, i) => (
              <li key={i} data-line={met ? "met" : "not"} className="text-slate-700">
                <span className={`font-medium ${met ? "text-emerald-700" : "text-amber-800"}`}>{met ? "Met" : "Not met"}</span>: <span className="font-medium text-slate-900">{i < must.length ? `Names ${factWords(must[i], model)}` : RUBRIC_EXTRA[i - must.length] ?? `Line ${i + 1}`}</span>
                {d.ai?.notes[i] && <span className="block [overflow-wrap:anywhere]">{d.ai.notes[i]}</span>}
              </li>
            ))}
          </ul>
          <p className="m-0 mt-2.5 text-[13px] leading-[1.5] text-slate-600">Generated by an AI model from this step&rsquo;s rubric. Each line met earns an equal share of the points. It can be wrong, and no person has read your answer, so weigh it against the model answer.</p>
        </section>
      ) : (
        <section data-keyword-mark aria-label="The keyword check" className="mt-4 border-t border-slate-200 pt-3.5">
          <h3 className={sub}>The keyword check, fact by fact</h3>
          <ul className="m-0 mt-2 grid list-none gap-0.5 p-0">
            {must.map((g, i) => (
              <li key={i} data-fact={d.covered?.[i] ? "covered" : "missing"} className="text-slate-700">
                {d.covered?.[i]
                  ? <><span className="font-medium text-emerald-700">Covered</span>: {(([w]) => (w ? <>your answer says {quoted([w])}</> : "found in your answer"))(g.map((p) => wordFor(p, text)).filter(Boolean) as string[])}</>
                  : <><span className="font-medium text-amber-800">Missing</span>: the check looked for a word such as {quoted(looked(g, model))}</>}
              </li>
            ))}
          </ul>
          <p className="m-0 mt-2 text-[13px] leading-[1.5] text-slate-600">This check looks for the facts a correct answer has to name. It does not judge how well you wrote it, so compare yours with the model answer.</p>
        </section>
      ))}
    </>
  );
}

/**
 * A typed search once it is recorded: the search, the rows it returned set against the rows the key expects (right,
 * missed or extra), one search that returns them, and why. A result stored while the step was another kind of
 * question has no rows: its mark is kept and said to be from before, and the rest is shown the same way.
 */
function QueryOutcome({ step: s, r }: { step: Step; r: Result }) {
  const d: Result["detail"] & QueryMark = r.detail;
  const table = querySource(s);
  const want = Array.isArray(r.reveal.ans) ? (r.reveal.ans as number[]) : [];
  const got = d.rows;
  const all = [...new Set([...want, ...(got ?? [])])].sort((a, b) => a - b);
  const state = (i: number) => (!got ? "expected" : !want.includes(i) ? "extra" : got.includes(i) ? "right" : "missed");
  const extra = got ? got.filter((i) => !want.includes(i)).length : 0, missed = got ? want.filter((i) => !got.includes(i)).length : 0;
  const ink = { right: "text-emerald-300", missed: "text-amber-300", extra: "text-[color:var(--stage-muted)]", expected: "" };
  const code = "font-mono text-[13px] text-slate-900 [font-variant-ligatures:none] [overflow-wrap:anywhere]";
  return (
    <>
      {got ? (
        <>
          <p className="m-0 mt-2.5 text-slate-700"><span className="font-semibold text-slate-900">Your search: </span><span data-query-yours className={code}>{String(d.answer ?? "")}</span></p>
          <p data-query-diff className="m-0 mt-1 text-slate-700">It returned {left(got.length, "row", "rows")} and the key expects {want.length}.{extra || missed ? ` ${[missed && `${left(missed, "expected row is", "expected rows are")} missing`, extra && `${left(extra, "row", "rows")} should not be there`].filter(Boolean).join(" and ")}.` : " They are the same rows."}</p>
        </>
      ) : <p data-query-before className="m-0 mt-2.5 text-slate-700">You answered this step before it became a typed search. Your mark is kept as it was. The search and the rows below are what the step asks for now.</p>}
      {r.reveal.model && <p className="m-0 mt-2 text-slate-700"><span className="font-semibold text-slate-900">One search that returns the expected rows: </span><span data-query-model className={code}>{r.reveal.model}</span></p>}
      {table && all.length > 0 && (
        <div data-query-rows className="desk-console mt-3 max-h-[320px] overflow-y-auto overscroll-contain rounded-lg bg-[var(--stage)] px-5 py-2.5 font-mono text-[color:var(--stage-text)]">
          <Rows h={[got ? "check" : "", ...table.h]} rows={all.filter((i) => table.r[i]).map((i) => [got ? state(i) : "expected", ...table.r[i]])} tone={(i) => ink[state(all.filter((x) => table.r[x])[i])]} />
        </div>
      )}
      {r.reveal.why && <p className="mt-2.5 text-slate-700" style={{ textWrap: "pretty" }}><span className="font-semibold text-slate-900">Why: </span>{r.reveal.why}</p>}
    </>
  );
}

/** What the check said. Green only on full marks, amber when any point was lost, with the key and the part that lost it. The programme's check, not a person's; a written answer says under its score whether an AI model or the keyword check marked it. */
export function Outcome({ step: s, r }: { step: Step; r: Result }) {
  if (s.kind === "read") return null;
  const a = r.detail.answer;
  const key = r.reveal.ans;
  const opt = (i: number) => s.opt?.[i] ?? String(i);
  const verdictName = (v: Verdict) => VERDICTS.find(([k]) => k === v)?.[1] ?? v;
  const techName = (id: string) => s.techOpt?.find((o) => techId(o) === id) ?? id;
  const techs = (t: string[]) => t.map(techName).join("; ") || "None of these";
  const esc = (e: boolean) => (e ? "Yes, escalate" : "No, close it at L1");
  // Full marks or not: a step can count as met (verdict and escalation right) and still have lost points.
  const full = r.score >= s.pts;
  const yours = s.kind === "pick" ? opt(a as number) : s.kind === "multi" ? (a as number[]).map(opt).join("; ") : null;
  const keyText = s.kind === "pick" ? opt(key as number) : s.kind === "multi" ? (key as number[]).map(opt).join("; ") : null;
  // Judged as it was marked: a key can change after the answer, and full marks never read as wrong beside it.
  // An answer in parts is shown part by part: which was right, and the key for each that was not.
  const va = a as VerdictAnswer, vk = key as VerdictAnswer;
  const parts: { label: string; yours: string; ok: boolean; key?: string; note?: string }[] =
    s.kind === "fill" ? (a as string[]).map((v, i) => ({ label: s.fields?.[i]?.label ?? `Box ${i + 1}`, yours: v, ok: r.detail.right?.[i] ?? r.passed, key: (key as string[] | undefined)?.[i] }))
      : s.kind === "verdict" && vk ? [
        { label: "Verdict", yours: verdictName(va.verdict), ok: full || (r.detail.verdictRight ?? va.verdict === vk.verdict), key: verdictName(vk.verdict) },
        { label: "Escalate to L2", yours: esc(va.escalate), ok: full || (r.detail.escalateRight ?? va.escalate === vk.escalate), key: esc(vk.escalate) },
        // A technique in `also` is accepted and not asked for: ticked or not, it changes no mark.
        { label: "Techniques", yours: techs(va.techniques), ok: full || va.techniques.filter((t) => !vk.also?.includes(t)).sort().join() === [...(vk.techniques ?? [])].sort().join(), key: techs(vk.techniques ?? []), note: vk.also?.length ? `Also accepted, with or without it: ${techs(vk.also)}.` : undefined },
      ] : [];
  const tone = full ? "text-emerald-700" : "text-amber-800";
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-4 py-3.5 text-[14px] leading-[1.55] text-slate-700">
      <p data-outcome={full ? "met" : r.score > 0 ? "partly" : "not"} className={`m-0 flex items-start gap-2 font-semibold ${tone}`}>
        <span className={`desk-tick mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full text-white ${full ? "bg-emerald-600" : "bg-amber-600"}`}><Icon name={full ? "check" : "minus"} size={10} strokeWidth={3.5} /></span>
        <span>
          {full ? "Met" : r.score > 0 ? "Partly met" : "Not met"}, {r.score} of {s.pts}
          {r.detail.missedCritical && (s.kind === "verdict" ? ". This was a high-severity true positive: closing it, or not escalating it, fails the task whatever the total" : ". This was a critical choice: the wrong option fails the task whatever the total")}
        </span>
      </p>
      {s.kind === "write" ? <WriteOutcome key={`${s.n}:${s.t}`} step={s} r={r} />
      : s.kind === "query" ? <QueryOutcome step={s} r={r} />
      : (
        <>
          {parts.length ? (
            <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
              {parts.map((p) => (
                <li key={p.label} data-part={p.ok ? "right" : "wrong"} className="text-slate-700">
                  <span className={`font-medium ${p.ok ? "text-emerald-700" : "text-amber-800"}`}>{p.ok ? "Right" : "Wrong"}</span>, <span className="font-semibold text-slate-900">{p.label}: </span><span className="[overflow-wrap:anywhere]">{p.yours}</span>
                  {!p.ok && p.key !== undefined && <span className="block"><span className="font-semibold text-slate-900">The key: </span><span className="[overflow-wrap:anywhere]">{p.key}</span></span>}
                  {p.note && <span data-also className="block text-slate-600 [overflow-wrap:anywhere]">{p.note}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p className="mt-2 text-slate-700"><span className="font-semibold text-slate-900">You answered: </span>{yours}</p>
              {!full && <p className="mt-1 text-slate-700"><span className="font-semibold text-slate-900">The key: </span>{keyText}</p>}
            </>
          )}
          {r.reveal.why && <p className="mt-2 text-slate-700" style={{ textWrap: "pretty" }}><span className="font-semibold text-slate-900">Why: </span>{r.reveal.why}</p>}
        </>
      )}
      {r.reveal.revealChart && (
        <figure data-reveal-chart className="desk-console m-0 mt-3.5 rounded-lg bg-[var(--stage)] px-4 py-3.5 text-[color:var(--stage-text)]">
          <figcaption className="mb-3 font-sans text-[13px] font-medium text-white">What you worked out, drawn</figcaption>
          <EvidenceChart chart={r.reveal.revealChart} label="What you worked out" />
        </figure>
      )}
    </div>
  );
}
