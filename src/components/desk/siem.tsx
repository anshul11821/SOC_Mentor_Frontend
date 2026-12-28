"use client";

import { Fragment, useCallback, useDeferredValue, useEffect, useEffectEvent, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { Drawer } from "@/components/ui/drawer";
import { dayName, kindOf } from "@/lib/alerts";
import { QueryError, fieldTypes, hint, histogram, marked, parse, passes, topValues, valuesOf, type FieldType, type Filter, type SiemDoc, type Term } from "@/lib/siem";

/*
 * The SIEM: a search screen that works like the Discover page of the Wazuh dashboard, over records the platform already
 * sent (docs/upgrade/TOOLS_SPEC.md section 4). Nothing here is marked, nothing is sent anywhere, and no word may hint
 * at an answer: it shows what the alert holds and how often a value occurs, never whether it is good or bad.
 * The search language, counts and time bars are lib/siem.ts. All state is React state, so a parent that hides this
 * with CSS keeps the search, the filters and the open rows; unmounting it loses them.
 * Wide means the container (1040px), not the window: the field list stands on the left there and is a sheet below that.
 */
export interface SiemSeed { q?: string; filters?: Filter[]; /** Expand this doc. */ open?: string; /** Changes on each jump. A jump replaces the search, the filters and the time range. */ n: number }
export interface SiemProps {
  docs: SiemDoc[]; /** The first is shown first. An id that ends in * holds every index that starts with it. */ indices: { id: string; label: string }[]; columns: string[]; /** Named when a doc has a time of its own. The screen adds "UTC" to it. */ timeLabel?: string;
  exact?: boolean; seed?: SiemSeed;
  /** Present on a queue only. `active` is the ticket evidence goes to. `pin` opens a ticket for `from` when none is active, and gives false when the ticket is full. */
  tickets?: { has: (ref: string) => boolean; active: string | null; open: (ref: string) => void; pin: (from: string, field: string, value: string) => boolean; /** Asks Lookup whose an address, host or account is. */ lookUp: (value: string, from: string) => void };
  /** The guided look reads what is on screen. */ onView?: (v: { q: string; filters: Filter[]; hits: number; openDoc: string | null; columns: string[]; /** The time is narrowed. */ timed: boolean }) => void;
}

const line = "border-[var(--frame-hair)]", dim = "text-[#586688]", mono = "font-mono text-[12.5px] leading-[1.5]";
const input = `desk-input focus-ring h-9 min-w-0 rounded-md border border-[#c3cee6] bg-white px-2.5 text-[13px] text-[#0d1526] placeholder:text-[#64748b] max-sm:h-11 pointer-coarse:h-11`;
const small = `focus-ring inline-flex h-7 shrink-0 items-center gap-1.5 rounded px-2 text-[12px] font-medium text-sky-800 hover:bg-[var(--frame-hover)] max-sm:h-11 pointer-coarse:h-11`;
const square = `focus-ring grid h-7 w-7 shrink-0 place-items-center rounded ${dim} hover:bg-[var(--frame-hover)] hover:text-[var(--frame-ink)] max-sm:h-11 max-sm:w-11 pointer-coarse:h-11 pointer-coarse:w-11`;
const TYPES: Record<FieldType, [string, string]> = { text: ["t", "Text"], number: ["#", "Number"], date: ["d", "Date"], boolean: ["b", "True or false"], ip: ["ip", "IP address"] };

/** "2027-01-11 00:35:48.217": the log's own order, so it can be read beside `timestamp` and typed back into a search. */
const stamp = (at: number) => new Date(at).toISOString().replace("T", " ").slice(0, -1);
const hm = (at: number, sec = false) => new Date(at).toISOString().slice(11, sec ? 19 : 16);
/** A short name or value never breaks over two lines in the wide table. */
const brief = (t: string) => (t.length <= 26 ? "@[720px]:whitespace-nowrap" : "");
const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);
const shortDay = (at: number) => dayName(dayOf(at)).replace(/ \d{4}$/, "");
const DAY = 864e5;
interface Range { /** Included. */ from: number; /** Not included. */ to: number }
const rangeText = ({ from, to }: Range) => { const sec = from % 6e4 !== 0 || to % 6e4 !== 0; return to - from === DAY && from % DAY === 0 ? dayName(dayOf(from)) : `${shortDay(from)}, ${hm(from, sec)} to ${dayOf(from) === dayOf(to) ? "" : `${shortDay(to)}, `}${hm(to, sec)}`; };

function TypeMark({ t = "text" }: { t?: FieldType }) {
  return <span title={TYPES[t][1]} className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[3px] bg-white font-mono text-[11px] leading-none shadow-[inset_0_0_0_1px_#c3cee6] ${dim}`}><span className="sr-only">{TYPES[t][1]} field </span><span aria-hidden="true">{TYPES[t][0]}</span></span>;
}
/** A field name breaks after a dot or before a capital letter, never inside a word while there is another place. */
const FieldName = ({ f }: { f: string }) => <span className="min-w-0 [overflow-wrap:anywhere]">{f.split(/(?<=[._])|(?<=[a-z])(?=[A-Z])/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>)}</span>;
const Marked = ({ parts }: { parts: [string, boolean][] }) => <>{parts.map(([t, hit], i) => (hit ? <mark key={i} className="rounded-[2px] bg-[#c6d5fb] text-inherit">{t}</mark> : t))}</>;

/** The search bar keeps what is being typed to itself, so a keystroke draws this and nothing else. */
function SearchBar({ first, err, exact, onRun, onHelp }: { first: string; err: string; exact: boolean; onRun: (q: string) => void; onHelp: () => void }) {
  const [q, setQ] = useState(first), id = useId();
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); onRun(q); }} className="flex min-w-0 flex-1 basis-[300px] flex-wrap items-center gap-2">
      <label htmlFor={id} className="sr-only">Search</label>
      <span className="relative flex min-w-0 flex-1">
        <Icon name="search" size={15} className={`pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${dim}`} />
        <input id={id} data-siem-q type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={exact ? 300 : 2000} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
          placeholder={exact ? "field:value AND field:value" : "rule.level>=7 and agent.name:web-01"} aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined} className={`${input} w-full !pl-8 font-mono [font-variant-ligatures:none]`} />
      </span>
      <button type="submit" data-siem-run className="desk-btn desk-btn-primary focus-ring">Search</button>
      {err && <p id={`${id}-err`} role="alert" data-siem-error className="m-0 basis-full text-[13px] leading-[1.5] text-amber-900 [overflow-wrap:anywhere]"><span className="font-semibold">Not run. </span>{err} The results below are from the last search. <HelpLink onClick={onHelp} /></p>}
    </form>
  );
}

const HelpLink = ({ onClick }: { onClick: () => void }) => <button type="button" data-siem-help-link onClick={onClick} className="focus-ring rounded font-medium text-sky-700 underline underline-offset-2">What you can type</button>;

const HELP: [string, string][] = [
  ["field:value", "The field is that value, or holds it as a whole word or phrase. Capitals are ignored."],
  ['field:"two words"', "Double quotes keep spaces and colons in one value. A field name with a space goes in quotes too."],
  ["field:start*", "A star stands for anything. Put one on each side to look inside a longer text: field:*part*. field:* finds every record that has the field."],
  ["field>=7", "Also > < and <=. Numbers are compared as numbers, times as text: timestamp>=2027-01-11T08:00"],
  ["and, or, not, ( )", "not is read first, then and, then or. Use brackets to group."],
  ["field:(a or b)", "One field, several values."],
  ["value", "No field: looks in every field."],
];
const HELP_EXACT: [string, string][] = [
  ["field:value", "The field is exactly that value. Capitals are ignored. field=value means the same."],
  HELP[1].map((t) => t.replace(" A field name with a space goes in quotes too.", "")) as [string, string],
  ["field:start*", "A star at the start or the end stands for anything. One on each side looks inside: field:*part*. field:* is any value."],
  ["field>=7", "Also > < and <=. Numbers are compared as numbers, times as text."],
  HELP[4], ["value", "No field: any field that is exactly that value."],
];
function Help({ exact }: { exact: boolean }) {
  return (
    <div data-siem-help className={`rounded-md border ${line} bg-white px-3.5 py-3 text-[13px] leading-[1.5]`}>
      <h3 className="m-0 mb-2 text-[13px] font-semibold text-[#0d1526]">What you can type</h3>
      <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-1.5 @[720px]:grid-cols-[max-content_minmax(0,1fr)]">
        {(exact ? HELP_EXACT : HELP).map(([code, means]) => <div key={code} className="contents"><dt className="font-mono text-[#0d1526] [font-variant-ligatures:none]">{code}</dt><dd className="m-0 text-slate-700 @max-[720px]:mb-1.5">{means}</dd></div>)}
      </dl>
      <p className={`m-0 mt-2.5 border-t ${line} pt-2 text-slate-600`}>It reads like the Wazuh dashboard&rsquo;s query language (DQL), and forgives more. {exact ? "There, capitals count in most fields." : <>There, most fields match only the whole value with the same capitals, so <span className="font-mono">rule.description:powershell</span> can find nothing. <span className="font-mono">rule.description:*Powershell*</span>, with the capitals as the alert has them, works in both.</>} There you also write <span className="font-mono">and</span> between every two terms, a star inside double quotes is not a wildcard, and <span className="font-mono">field=value</span> is not accepted.</p>
    </div>
  );
}

// ── The field list ──
interface FieldActs { cols: string[]; onCol: (f: string) => void; onFilter: (f: string, v: string, not: boolean) => void }
/** The commonest values among the hits, as bars. It counts and never judges. */
function Top({ field, hits, noun, cols, onCol, onFilter }: { field: string; hits: SiemDoc[]; noun: string } & FieldActs) {
  const have = hits.filter((d) => d.fields[field] !== undefined).length, top = topValues(hits, field);
  return (
    <div data-siem-top={field} className={`mb-1 grid gap-2 border-l-2 border-[var(--accent)] bg-white py-2 pl-2.5 pr-1.5`}>
      <p className={`m-0 text-[12px] leading-[1.4] ${dim}`}>{have === 0 ? `No ${noun} found has this field.` : `Top ${top.length === 1 ? "value" : `${top.length} values`}, in ${have} of ${hits.length} ${noun}s found`}</p>
      {top.map(({ value, count }) => (
        <div key={value} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1">
          <div className="min-w-0">
            <p className="m-0 flex items-baseline gap-2 font-mono text-[12px] leading-[1.4] text-[#0d1526]"><span title={value} className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">{value || "(empty)"}</span><span className="tabular-nums">{count}</span></p>
            <span aria-hidden="true" className="mt-1 block h-1 rounded-full bg-[var(--frame)]"><span className="block h-1 rounded-full bg-[var(--accent)]" style={{ width: `${(100 * count) / have}%` }} /></span>
          </div>
          <span className="flex">
            <button type="button" onClick={() => onFilter(field, value, false)} title="Filter for this value" aria-label={`Filter for ${field} is ${value}`} className={square}><Icon name="plus" size={14} /></button>
            <button type="button" onClick={() => onFilter(field, value, true)} title="Filter out this value" aria-label={`Filter out ${field} is ${value}`} className={square}><Icon name="minus" size={14} /></button>
          </span>
        </div>
      ))}
      <button type="button" onClick={() => onCol(field)} className={`${small} justify-self-start !px-1.5`}><Icon name="table" size={13} />{cols.includes(field) ? "Remove column" : "Add as column"}</button>
    </div>
  );
}
function Fields({ names, types, hits, noun, cols, ...acts }: { names: string[]; types: Record<string, FieldType>; hits: SiemDoc[]; noun: string } & FieldActs) {
  const [q, setQ] = useState(""), [type, setType] = useState(""), [open, setOpen] = useState<string | null>(null);
  const find = useDeferredValue(q.trim().toLowerCase()), id = useId();
  const keep = (f: string) => f.toLowerCase().includes(find) && (!type || types[f] === type);
  const group = (title: string, list: string[]) => (
    <section aria-label={title} className="pb-2">
      <h3 className={`m-0 flex items-baseline justify-between px-2 pb-1 pt-2 text-[12px] font-semibold text-[var(--frame-ink)]`}>{title}<span className={`font-mono font-normal tabular-nums ${dim}`}>{list.length}</span></h3>
      <ul className="m-0 list-none p-0">
        {list.map((f) => (
          <li key={f} className="[contain-intrinsic-size:auto_28px] [content-visibility:auto]">
            <button type="button" data-siem-field={f} aria-expanded={open === f} onClick={() => setOpen(open === f ? null : f)} title={f}
              className={`focus-ring flex min-h-7 w-full items-center gap-2 rounded px-2 py-1 text-left text-[12.5px] leading-[1.35] [outline-offset:-2px] hover:bg-[var(--frame-hover)] max-sm:min-h-11 pointer-coarse:min-h-11 ${open === f ? "font-medium text-[var(--frame-ink)]" : "text-[var(--frame-dim)]"}`}>
              <TypeMark t={types[f]} /><FieldName f={f} />
            </button>
            {open === f && <Top field={f} hits={hits} noun={noun} cols={cols} {...acts} />}
          </li>
        ))}
      </ul>
    </section>
  );
  const picked = cols.filter(keep), rest = names.filter((f) => !cols.includes(f) && keep(f));
  return (
    <div data-siem-fields>
      <div className="flex gap-1.5 pb-1">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search field names" placeholder="Search field names" autoComplete="off" autoCapitalize="off" spellCheck={false} className={`${input} flex-1`} />
        <label htmlFor={id} className="sr-only">Field type</label>
        <select id={id} value={type} onChange={(e) => setType(e.target.value)} className={`${input} w-[92px] !px-1.5`}><option value="">All types</option>{Object.entries(TYPES).map(([k, [, name]]) => <option key={k} value={k}>{name}</option>)}</select>
      </div>
      {picked.length > 0 && group("Selected fields", picked)}
      {group("Available fields", rest)}
      {picked.length + rest.length === 0 && <p className={`m-0 px-2 text-[12.5px] ${dim}`}>No field name matches.</p>}
    </div>
  );
}

// ── Time ──
/** Where the time labels may fall: round times only. */
const TICKS = [1, 5, 10, 30, 60, 300, 600, 1800, 3600, 7200, 10800, 21600, 43200, 86400].map((s) => s * 1000);
/** Counts over time. A click, or Enter on a bar, narrows the time to it; the arrow keys move between bars. */
function Histogram({ docs, range, noun, onPick }: { docs: SiemDoc[]; range: Range; noun: string; onPick: (r: Range) => void }) {
  const { step, bars } = useMemo(() => histogram(docs, range.from, range.to), [docs, range]);
  const [on, setOn] = useState<number | null>(null), box = useRef<HTMLDivElement>(null);
  const full = bars.flatMap((b, i) => (b.count ? [i] : [])), max = Math.max(1, ...bars.map((b) => b.count)), sec = step < 6e4;
  const tab = on !== null && bars[on]?.count ? on : full[0];
  const near = (e: MouseEvent) => { const r = box.current!.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * bars.length; return full.reduce<number | null>((a, i) => (a === null || Math.abs(i + 0.5 - x) < Math.abs(a + 0.5 - x) ? i : a), null); };
  const pick = (i: number | null) => { if (i !== null) { setOn(null); onPick({ from: bars[i].at, to: bars[i].at + step }); } };
  const key = (e: KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); const n = full[full.indexOf(tab) + d]; if (n !== undefined) { setOn(n); box.current?.querySelector<HTMLElement>(`[data-bar="${n}"]`)?.focus(); } };
  const days = bars.length * step > 36 * 36e5, total = bars.length * step, tick = TICKS.find((t) => t % step === 0 && total / t <= (days ? 4 : 7)) ?? DAY * Math.ceil(total / DAY / 4);
  const span = (i: number) => `${days ? `${shortDay(bars[i].at)}, ` : ""}${hm(bars[i].at, sec)} to ${hm(bars[i].at + step, sec)}`;
  const per = step >= DAY ? (step === DAY ? "day" : `${step / DAY} days`) : step >= 36e5 ? (step === 36e5 ? "hour" : `${step / 36e5} hours`) : step >= 6e4 ? (step === 6e4 ? "minute" : `${step / 6e4} minutes`) : step === 1000 ? "second" : `${step / 1000} seconds`;
  return (
    <div data-siem-bars>
      <p className={`m-0 mb-2 text-[12px] tabular-nums ${dim}`}>{on !== null && bars[on] ? <><span className="font-medium text-[var(--frame-ink)]">{span(on)}</span>, {bars[on].count} {bars[on].count === 1 ? noun : `${noun}s`}</> : `Count per ${per}, UTC.${full.length ? " Choose a bar to look at that time only." : ""}`}</p>
      <div className="grid grid-cols-[24px_minmax(0,1fr)] font-mono text-[11px] tabular-nums leading-none text-[#586688]">
        <div aria-hidden="true" className="relative">{(max > 1 && max % 2 === 0 ? [max, max / 2, 0] : [max, 0]).map((n) => <span key={n} className="absolute right-1.5 -translate-y-1/2" style={{ top: `${100 - (100 * n) / max}%` }}>{n}</span>)}</div>
        <div ref={box} role="group" aria-label={`Count of ${noun}s per ${per}`} onKeyDown={key} onMouseMove={(e) => setOn(near(e))} onMouseLeave={() => setOn(null)} onClick={(e) => pick(near(e))}
          className={`flex h-11 @[720px]:h-[84px] items-end gap-[2px] border-b border-t border-b-[#aab7d6] border-t-[var(--frame-hair)] bg-[linear-gradient(var(--frame-hair),var(--frame-hair))] bg-[length:100%_1px] bg-[position:0_50%] bg-no-repeat ${full.length ? "cursor-pointer" : ""}`}>
          {bars.map((b, i) => (b.count ? (
            <button key={b.at} type="button" data-bar={i} tabIndex={i === tab ? 0 : -1} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={(e) => { e.stopPropagation(); pick(e.detail ? near(e) : i); }} aria-label={`${span(i)}, ${b.count} ${b.count === 1 ? noun : `${noun}s`}. Look at this time only.`}
              className={`focus-ring min-w-0 flex-1 rounded-t-[2px] p-0 ${on === i ? "bg-[#223b87]" : "bg-[var(--accent)]"}`} style={{ height: `${(100 * b.count) / max}%` }} />
          ) : <span key={b.at} className="min-w-0 flex-1" />))}
        </div>
        <div aria-hidden="true" className="relative col-start-2 mt-1.5 h-3">
          {bars.map((b, i) => (b.at % tick === 0 && i / bars.length < 0.9 ? <span key={b.at} className="absolute whitespace-nowrap" style={{ left: `${(100 * i) / bars.length}%` }}>{days ? shortDay(b.at) : ""}{days && b.at % DAY === 0 ? "" : ` ${hm(b.at, sec)}`}</span> : null))}
        </div>
      </div>
    </div>
  );
}
/** Native date fields, read as UTC. */
function TimeForm({ whole, range, onSet }: { whole: Range; range: Range | null; onSet: (r: Range | null) => void }) {
  const [why, setWhy] = useState(""), r = range ?? whole;
  const local = (at: number, up = false) => new Date((up ? Math.ceil(at / 1000) : Math.floor(at / 1000)) * 1000).toISOString().slice(0, 19);
  const first = Math.floor(whole.from / DAY) * DAY, days = Array.from({ length: Math.ceil((whole.to - first) / DAY) }, (_, i) => first + i * DAY);
  return (
    <form data-siem-time onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), from = Date.parse(`${f.get("from")}Z`), to = Date.parse(`${f.get("to")}Z`); if (!(from < to)) setWhy("Give a start that is before the end."); else onSet({ from, to }); }}
      className={`flex flex-wrap items-end gap-2 rounded-md border ${line} bg-white px-3 py-2.5 text-[12px] font-medium text-[var(--frame-dim)]`}>
      <label className="grid gap-1 max-sm:w-full">From, UTC<input name="from" type="datetime-local" step={1} required defaultValue={local(r.from)} className={`${input} font-mono font-normal`} /></label>
      <label className="grid gap-1 max-sm:w-full">Until, UTC<input name="to" type="datetime-local" step={1} required defaultValue={local(r.to, true)} className={`${input} font-mono font-normal`} /></label>
      <button type="submit" className="desk-btn desk-btn-primary focus-ring">Apply</button>
      {days.length > 1 && days.length <= 7 && days.map((d) => <button key={d} type="button" onClick={() => onSet({ from: d, to: d + DAY })} className="desk-btn desk-btn-secondary focus-ring">{dayName(dayOf(d))}</button>)}
      <button type="button" onClick={() => onSet(null)} className="desk-btn desk-btn-secondary focus-ring">All of it</button>
      {why && <p role="alert" className="m-0 basis-full text-[13px] font-normal text-amber-900">{why}</p>}
    </form>
  );
}

// ── Filters ──
const OPS = ["is", "is not", "exists", "does not exist"];
function AddFilter({ names, docs, onAdd, onClose }: { names: string[]; docs: SiemDoc[]; onAdd: (f: Filter) => void; onClose: () => void }) {
  const [field, setField] = useState(""), [op, setOp] = useState(0), [value, setValue] = useState(""), [why, setWhy] = useState(""), id = useId();
  const real = names.find((n) => n.toLowerCase() === field.trim().toLowerCase());
  const values = useMemo(() => (real ? topValues(docs, real, 50) : []), [docs, real]);
  const add = () => { if (!real) return setWhy("Choose a field from the list."); if (op < 2 && !value.trim()) return setWhy("Give a value."); if (op < 2 && value.includes("*") && !docs.some((d) => valuesOf(d, real).includes(value.trim()))) return setWhy("A filter takes the whole value. Use the search bar for a star."); onAdd({ field: real, value: op < 2 ? value.trim() : "*", not: op % 2 === 1 }); };
  return (
    <form data-siem-add onSubmit={(e) => { e.preventDefault(); add(); }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}
      className={`flex basis-full flex-wrap items-end gap-2 rounded-md border ${line} bg-white px-3 py-2.5 text-[12px] font-medium text-[var(--frame-dim)]`}>
      <label className="grid min-w-0 flex-1 basis-[200px] gap-1">Field<input autoFocus list={`${id}-f`} value={field} onChange={(e) => setField(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} className={`${input} font-mono font-normal`} /></label>
      <datalist id={`${id}-f`}>{names.map((n) => <option key={n} value={n} />)}</datalist>
      <label className="grid gap-1">Test<select value={op} onChange={(e) => setOp(+e.target.value)} className={`${input} font-normal`}>{OPS.map((o, i) => <option key={o} value={i}>{o}</option>)}</select></label>
      {op < 2 && <label className="grid min-w-0 flex-1 basis-[200px] gap-1">Whole value<input list={`${id}-v`} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} className={`${input} font-mono font-normal`} /></label>}
      <datalist id={`${id}-v`}>{values.map((v) => <option key={v.value} value={v.value} />)}</datalist>
      <button type="submit" className="desk-btn desk-btn-primary focus-ring">Add</button>
      <button type="button" onClick={onClose} className="desk-btn desk-btn-secondary focus-ring">Cancel</button>
      {why && <p role="alert" className="m-0 basis-full text-[13px] font-normal text-amber-900">{why}</p>}
    </form>
  );
}
function Pill({ f, onFlip, onDrop }: { f: Filter; onFlip: () => void; onDrop: () => void }) {
  const any = f.value === "*", op = OPS[(any ? 2 : 0) + (f.not ? 1 : 0)];
  return (
    <span data-siem-pill className="inline-flex min-h-7 max-w-full items-center rounded bg-[#e1e9fc] pl-2 font-mono text-[12px] leading-[1.35] text-[var(--frame-ink)] max-sm:min-h-11 pointer-coarse:min-h-11">
      <span className="min-w-0 truncate" title={any ? f.field : `${f.field}: ${f.value}`}>{f.field}</span>
      <button type="button" onClick={onFlip} title={`Switch to "${OPS[(any ? 2 : 0) + (f.not ? 0 : 1)]}"`} className="focus-ring shrink-0 self-stretch rounded px-1.5 font-sans font-semibold text-sky-800 underline decoration-dotted underline-offset-[3px] hover:bg-[var(--frame-active)]">{op}</button>
      {!any && <span className="min-w-0 max-w-[280px] truncate" title={f.value}>{f.value || "(empty)"}</span>}
      <button type="button" onClick={onDrop} aria-label={`Remove the filter ${f.field} ${op} ${any ? "" : f.value}`} className={`${square} ml-0.5 !text-[var(--frame-dim)]`}><Icon name="x" size={13} /></button>
    </span>
  );
}

// ── One record, open ──
function DocView({ d, types, terms, exact, cols, tickets, onCol, onFilter }: { d: SiemDoc; types: Record<string, FieldType>; terms: Term[]; exact: boolean; tickets: SiemProps["tickets"] } & FieldActs) {
  const [json, setJson] = useState(false), [act, setAct] = useState<string | null>(null);
  const [copied, setCopied] = useState(""), [pinned, setPinned] = useState<string[]>([]), [full, setFull] = useState("");
  const copy = (what: string, text: string) => { navigator.clipboard?.writeText(text).then(() => setCopied(what), () => setCopied("")); };
  const active = tickets?.active ?? null, target = active ?? (d.ticketable ? d.id : null);
  const fresh = !!target && !tickets?.has(target); // evidence opens the ticket as well
  const pin = (f: string, v: string) => { if (!tickets || !target) return; const ok = tickets.pin(d.id, f, v); setFull(ok ? "" : target); if (ok) setPinned((p) => [...p, `${target} ${f}`]); };
  const text = useMemo(() => (json ? JSON.stringify(d.raw ?? d.fields, null, 2) : ""), [json, d]);
  const seg = (on: boolean) => `focus-ring h-7 rounded px-2.5 text-[12px] font-medium max-sm:h-11 pointer-coarse:h-11 ${on ? "bg-[var(--frame-active)] text-[var(--frame-ink)]" : "text-[var(--frame-dim)] hover:bg-[var(--frame-hover)]"}`;
  return (
    <div data-siem-doc={d.id} className="border-l-[3px] border-[var(--accent)] bg-white">
      <div className={`flex flex-wrap items-center gap-1 border-b ${line} px-2 py-1`}>
        <span role="group" aria-label="Show as" className="flex gap-1"><button type="button" aria-pressed={!json} onClick={() => setJson(false)} className={seg(!json)}>Table</button><button type="button" data-siem-json aria-pressed={json} onClick={() => setJson(true)} className={seg(json)}>JSON</button></span>
        {json && <button type="button" onClick={() => copy("{}", text)} className={small}><Icon name={copied === "{}" ? "check" : "clipboard"} size={13} />{copied === "{}" ? "Copied" : "Copy JSON"}</button>}
        <span className="flex flex-wrap items-center gap-x-2 text-[12px] @[720px]:ml-auto">
          {tickets && (d.ticketable ? <button type="button" data-siem-ticket onClick={() => tickets.open(d.id)} className={small}><Icon name="clipboard" size={13} />{tickets.has(d.id) ? "Go to ticket" : "Open a ticket for"} {d.id}</button>
              : <span className={`px-2 ${dim}`}>From an earlier day{target ? "" : ". Open a ticket on one of today\u2019s alerts to add evidence from here"}</span>)}
        </span>
      </div>
      <p aria-live="polite" className="sr-only">{copied && "Copied."} {pinned.length > 0 && `Added ${pinned.at(-1)!.split(" ").slice(1).join(" ")} to ${pinned.at(-1)!.split(" ")[0]}.`}</p>
      {full && <p role="alert" className={`m-0 border-b ${line} px-4 py-2 text-[13px] text-amber-900`}>Not added. Ticket {full} is full. Remove a note or a piece of evidence from it first.</p>}
      {json ? <pre tabIndex={0} aria-label={`${d.id} as JSON`} className={`focus-ring m-0 max-h-[520px] overflow-auto whitespace-pre-wrap px-4 py-3 [outline-offset:-2px] [overflow-wrap:anywhere] ${mono} text-[#0d1526]`}>{text}</pre> : (
        <ul className="m-0 list-none p-0">
          {Object.entries(d.fields).map(([f, v]) => {
            const items = valuesOf(d, f), known = tickets && kindOf(f, v), one = items.length === 1 ? items[0] : v, done = !!target && pinned.includes(`${target} ${f}`);
            return (
              <li key={f} data-siem-row={f} className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 border-b ${line} px-3 py-1 last:border-b-0 hover:bg-[#f7f9fe] max-sm:pr-1 @[720px]:grid-cols-[minmax(150px,230px)_minmax(0,1fr)_auto] @[960px]:grid-cols-[280px_minmax(0,1fr)_auto] @[720px]:gap-x-3`}>
                <span className={`flex min-w-0 items-center gap-2 self-start text-[12.5px] leading-[1.35] @[720px]:py-[5px] ${dim}`}><TypeMark t={types[f]} /><FieldName f={f} /></span>
                <button type="button" aria-expanded={act === f} onClick={() => setAct(act === f ? null : f)} aria-label={`Actions for ${f}`} className={`${small} row-span-2 self-center @[720px]:hidden`}>{act === f ? "Close" : done ? "Added" : "Actions"}</button>
                <span className={`min-w-0 self-center whitespace-pre-wrap [overflow-wrap:anywhere] ${mono} text-[#0d1526] @[720px]:py-1`}><Marked parts={marked(v, f, terms, exact)} /></span>
                <span className={`${act === f ? "flex" : "hidden"} col-span-2 flex-wrap items-center self-start @[720px]:col-span-1 @[720px]:flex @[720px]:flex-nowrap`}>
                  <button type="button" onClick={() => onFilter(f, one, false)} title="Filter for this value" aria-label={`Filter for ${f} is ${v}`} className={square}><Icon name="plus" size={14} /></button>
                  <button type="button" onClick={() => onFilter(f, one, true)} title="Filter out this value" aria-label={`Filter out ${f} is ${v}`} className={square}><Icon name="minus" size={14} /></button>
                  <button type="button" aria-pressed={cols.includes(f)} onClick={() => onCol(f)} title={cols.includes(f) ? "Remove this column from the table" : "Show this field as a column"} aria-label={`${f} as a column`} className={`${square} aria-pressed:bg-[var(--frame-active)] aria-pressed:text-sky-800`}><Icon name="table" size={14} /></button>
                  <button type="button" onClick={() => copy(f, v)} title={copied === f ? "Copied" : "Copy the value"} aria-label={`Copy ${f}`} className={square}><Icon name={copied === f ? "check" : "clipboard"} size={14} /></button>
                  {known ? <button type="button" data-siem-lookup={f} onClick={() => tickets.lookUp(v, d.id)} title="Look this up in the client&rsquo;s records" aria-label={`Look up ${v}`} className={square}><Icon name="users" size={14} /></button> : tickets && <span className="hidden w-7 @[720px]:block pointer-coarse:w-11" />}
                  {tickets && target && <button type="button" data-siem-pin={f} onClick={() => pin(f, v)} className={`${small} justify-start @[720px]:min-w-[134px]`}><Icon name={done ? "check" : "paperclip"} size={13} />{done ? `Added to ${target}` : fresh ? "Add to a new ticket" : `Add to ${target}`}</button>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ── The screen ──
const inIndex = (id: string, d: SiemDoc) => (id.endsWith("*") ? d.index.startsWith(id.slice(0, -1)) : d.index === id);
const nothing = { test: () => true, terms: [] as Term[] };

export function Siem({ docs, indices, columns, timeLabel = "Time", exact = false, seed, tickets, onView }: SiemProps): ReactNode {
  const uid = useId();
  const [bar, setBar] = useState({ n: 0, q: "" }); // what the search box is set to from outside; it keeps its own text otherwise
  const [q, setQ] = useState(""), [err, setErr] = useState("");
  const [filters, setFilters] = useState<Filter[]>([]), [range, setRange] = useState<Range | null>(null), [index, setIndex] = useState(indices[0]?.id ?? "");
  const [cols, setCols] = useState(columns), [open, setOpen] = useState<string[]>([]), [oldest, setOldest] = useState(false);
  const [panel, setPanel] = useState<"help" | "time" | "add" | "fields" | null>(null);

  const names = useMemo(() => { const all = [...new Set(docs.flatMap((d) => Object.keys(d.fields)))]; return exact ? all : all.sort((a, b) => a.localeCompare(b)); }, [docs, exact]); // a table keeps its own order, which its error sentence repeats
  const types = useMemo(() => fieldTypes(docs), [docs]);
  // Only a search that could be read is ever stored in `q`; a day that lacks one of its fields finds nothing.
  const { test, terms } = useMemo(() => { try { return q ? parse(q, names, { exact }) : nothing; } catch { return { test: () => false, terms: [] }; } }, [q, names, exact]);
  const marks = useMemo(() => [...terms, ...filters.filter((f) => !f.not && f.value !== "*").map((f): Term => ({ keys: [f.field], op: ":", v: f.value.toLowerCase() }))], [terms, filters]);

  const read = (text: string): boolean => {
    try { if (text.trim()) parse(text, names, { exact }); setQ(text.trim()); setErr(""); return true; }
    catch (e) { if (!(e instanceof QueryError)) throw e; setErr(e.message); return false; }
  };
  const [seen, setSeen] = useState<number | null>(null);
  if (seed && seed.n !== seen) { // a jump from another tab: the screen becomes that search
    setSeen(seed.n); setBar({ n: bar.n + 1, q: seed.q ?? "" }); read(seed.q ?? ""); setFilters(seed.filters ?? []); setRange(null); setPanel(null); setOpen(seed.open ? [seed.open] : []);
    const at = docs.find((d) => d.id === seed.open);
    setIndex((at && indices.find((x) => inIndex(x.id, at))?.id) ?? indices[0]?.id ?? "");
  }
  const goto = seed?.open, jump = seed?.n;
  useEffect(() => { if (goto) { const row = document.getElementById(`${uid}-${goto}`); row?.scrollIntoView({ block: "start" }); row?.querySelector("button")?.focus({ preventScroll: true }); } }, [goto, jump, uid]);

  const pool = useMemo(() => docs.filter((d) => inIndex(index, d)), [docs, index]);
  const whole = useMemo<Range | null>(() => { const t = pool.flatMap((d) => (d.at === null ? [] : [d.at])); return t.length ? { from: Math.min(...t), to: Math.max(...t) + 1 } : null; }, [pool]);
  const hits = useMemo(() => {
    const got = pool.filter((d) => (!range || (d.at !== null && d.at >= range.from && d.at < range.to)) && filters.every((f) => passes(d, f)) && test(d));
    return whole ? got.sort((a, b) => ((a.at ?? 0) - (b.at ?? 0)) * (oldest ? 1 : -1)) : got;
  }, [pool, range, filters, test, whole, oldest]);
  const shownFields = useMemo(() => { if (!hits.length) return names; const has = new Set(hits.flatMap((d) => Object.keys(d.fields))); return names.filter((n) => has.has(n)); }, [hits, names]);
  const here = open.filter((id) => hits.some((d) => d.id === id)).at(-1) ?? null;
  const tell = useEffectEvent(() => onView?.({ q, filters, hits: hits.length, openDoc: here, columns: cols, timed: !!range }));
  useEffect(() => tell(), [q, filters, hits, here, cols, range]);

  const noun = exact ? "row" : "alert", plural = (n: number) => `${n} ${n === 1 ? noun : `${noun}s`}`;
  const clear = () => { setBar({ n: bar.n + 1, q: "" }); read(""); setFilters([]); setRange(null); };
  const addFilter = useCallback((f: Filter) => { setFilters((all) => [...all.filter((x) => !(x.field === f.field && x.value.toLowerCase() === f.value.toLowerCase())), f]); setPanel(null);
    requestAnimationFrame(() => document.getElementById(`${uid}-hits`)?.scrollIntoView({ block: "center" })); // from deep in an open record: the count and the new pill show what the filter did
  }, [uid]);
  const acts = useMemo<FieldActs>(() => ({ cols, onCol: (f) => setCols((c) => (c.includes(f) ? c.filter((x) => x !== f) : [...c, f])), onFilter: (field, value, not) => addFilter({ field, value, not }) }), [cols, addFilter]);
  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const flip = (p: typeof panel) => setPanel(panel === p ? null : p);
  const isNum = (c: string) => types[c] === "number", lead = cols.find((c) => !isNum(c));
  const dirty = !!q || filters.length > 0 || !!range;
  // One element, kept while nothing in it changed: the list can hold 500 names, and opening a row should not draw it again.
  const fields = useMemo(() => <Fields names={shownFields} types={types} hits={hits} noun={noun} {...acts} />, [shownFields, types, hits, noun, acts]);
  const tool = "desk-btn desk-btn-secondary focus-ring aria-expanded:!bg-[var(--frame-active)]";

  return (
    <section aria-label="SIEM" data-siem className="@container h-full min-w-0">
      <div className="bg-[var(--sheet)] @[1040px]:grid @[1040px]:h-full @[1040px]:min-h-0 @[1040px]:grid-cols-[272px_minmax(0,1fr)]">
        {/* `relative` on both columns: a screen reader's text in a row is placed absolutely, and without it stretches the page behind them. */}
        <aside aria-label="Fields" className={`desk-scroll relative hidden min-h-0 overflow-y-auto border-r ${line} p-2 pb-[96px] @[1040px]:block`}>
          <IndexPick indices={indices} index={index} onIndex={setIndex} />
          {fields}
        </aside>
        <div className="desk-scroll relative min-h-0 min-w-0 @[1040px]:overflow-y-auto">
          <div className={`grid grid-cols-1 gap-2 border-b bg-[var(--sheet)] px-3 pb-2 pt-2.5 ${line} @[1040px]:sticky @[1040px]:top-0 @[1040px]:z-10`}>
            <div className="@[1040px]:hidden"><IndexPick indices={indices} index={index} onIndex={setIndex} /></div>
            <div className="flex flex-wrap items-start gap-2">
              <SearchBar key={bar.n} first={bar.q} err={err} exact={exact} onRun={read} onHelp={() => setPanel("help")} />
              <div className="flex flex-wrap gap-2">
                <button type="button" data-siem-fields-open onClick={() => flip("fields")} className={`${tool} @[1040px]:hidden`}>Fields</button>
                {whole && <button type="button" data-siem-time-open aria-expanded={panel === "time"} onClick={() => flip("time")} className={tool}><Icon name="clock" size={14} className="max-sm:hidden" />{range ? rangeText(range) : "All times"}<span className="sr-only">, UTC</span></button>}
                <button type="button" data-siem-add-open aria-expanded={panel === "add"} onClick={() => flip("add")} className={tool}><Icon name="filter" size={14} className="max-sm:hidden" />Add filter</button>
                <button type="button" data-siem-help-open aria-expanded={panel === "help"} onClick={() => flip("help")} className={tool}><span className="max-sm:hidden">Search help</span><span className="sm:hidden">Help</span></button>
              </div>
            </div>
            {(dirty || panel === "add") && <div className="flex flex-wrap items-center gap-1.5">
              {filters.map((f, i) => <Pill key={`${f.field} ${f.value}`} f={f} onFlip={() => setFilters(filters.map((x, j) => (j === i ? { ...x, not: !x.not } : x)))} onDrop={() => setFilters(filters.filter((_, j) => j !== i))} />)}
              {dirty && <button type="button" data-siem-clear onClick={clear} className={small}>Clear all</button>}
              {panel === "add" && <AddFilter names={names} docs={pool} onAdd={addFilter} onClose={() => setPanel(null)} />}
            </div>}
          </div>
          {(panel === "help" || (panel === "time" && whole)) && (
            <div className={`border-b ${line} px-3 py-2`}>
              {panel === "help" ? <Help exact={exact} /> : whole && <TimeForm whole={whole} range={range} onSet={(r) => { setRange(r); setPanel(null); }} />}
            </div>
          )}

          <div className={`border-b ${line} bg-white px-3 py-2`}>
            <div id={`${uid}-hits`} className="flex min-h-7 flex-wrap items-center gap-x-3">
              <p role="status" data-siem-hits className={`m-0 text-[13px] tabular-nums ${dim}`}><span className="text-[15px] font-semibold text-[var(--frame-ink)]">{hits.length} {hits.length === 1 ? "hit" : "hits"}</span> of {plural(pool.length)}</p>
              {range && <button type="button" data-siem-whole onClick={() => setRange(null)} className={small}><Icon name="arrowLeft" size={13} />Back to all times</button>}
              {whole && <button type="button" onClick={() => setOldest(!oldest)} className={`${small} ml-auto @[720px]:hidden`}>{oldest ? "Oldest first" : "Newest first"}</button>}
            </div>
            {whole && <Histogram docs={hits} range={range ?? whole} noun={noun} onPick={setRange} />}
          </div>

          {hits.length === 0 ? (
            <div className="px-3 py-5 text-[13px] leading-[1.5] text-slate-700">
              <p className="m-0 font-medium text-[var(--frame-ink)]">No {noun} matches.</p>
              {hint(q) && <p data-siem-hint className="m-0 mt-1 max-w-[60ch] text-amber-900">{hint(q)} <HelpLink onClick={() => setPanel("help")} /></p>}
              <p className="m-0 mt-1 max-w-[60ch]">Check the spelling of the value, take away a filter, or widen the time. A star on each side looks inside a longer text: <span className="font-mono">field:*part*</span>.</p>
              {dirty && <button type="button" onClick={clear} className="desk-btn desk-btn-secondary focus-ring mt-3">Clear the search and the filters</button>}
            </div>
          ) : (
            <div className="overflow-x-auto pb-[calc(96px+env(safe-area-inset-bottom,0px))]">
              <table data-siem-table className="block w-full border-collapse bg-white text-left @[720px]:table">
                <thead className={`hidden border-b ${line} text-[12px] text-[var(--frame-dim)] @[720px]:table-header-group`}>
                  <tr>
                    <th scope="col" className="w-px py-1.5 pl-8 pr-2 font-semibold">{exact ? "Row" : "Alert"}</th>
                    {whole && <th scope="col" aria-sort={oldest ? "ascending" : "descending"} className="w-px whitespace-nowrap px-2 py-0 font-semibold"><button type="button" data-siem-sort onClick={() => setOldest(!oldest)} title={oldest ? "Oldest first. Turn the order." : "Newest first. Turn the order."} className="focus-ring inline-flex h-7 items-center gap-1 rounded font-semibold text-[var(--frame-ink)]">{timeLabel}, UTC<Icon name="arrowDown" size={12} className={oldest ? "rotate-180" : ""} /></button></th>}
                    {cols.map((c) => <th key={c} scope="col" className={`px-2 py-1.5 font-mono font-semibold ${brief(c)}`}><span className="inline-flex items-center gap-1 [overflow-wrap:anywhere]">{c}{!columns.includes(c) && <button type="button" onClick={() => acts.onCol(c)} aria-label={`Remove the column ${c}`} title="Remove this column" className={`${square} !h-5 !w-5`}><Icon name="x" size={12} /></button>}</span></th>)}
                  </tr>
                </thead>
                {hits.map((d) => {
                  const on = open.includes(d.id);
                  return (
                    <tbody key={d.id} id={`${uid}-${d.id}`} data-siem-hit={d.id} className={`block border-b scroll-mt-[84px] ${dirty ? "@[1040px]:scroll-mt-[96px]" : "@[1040px]:scroll-mt-[56px]"} ${line} @[720px]:table-row-group`}>
                      <tr onClick={(e) => { if (!(e.target as Element).closest("button") && !getSelection()?.toString()) toggle(d.id); }} className={`flex cursor-pointer flex-wrap items-center gap-x-2.5 px-2 py-1.5 align-top hover:bg-[#f1f5fd] @[720px]:table-row ${on ? "bg-[#f1f5fd]" : ""}`}>
                        <td className="block whitespace-nowrap @[720px]:table-cell @[720px]:py-1 @[720px]:pl-1.5 @[720px]:pr-2">
                          <button type="button" aria-expanded={on} onClick={() => toggle(d.id)} className="focus-ring inline-flex min-h-6 items-center gap-1.5 rounded pr-1 font-mono text-[12.5px] font-medium text-sky-800"><Icon name="chevronRight" size={14} className={on ? "rotate-90" : ""} />{d.id}{tickets?.has(d.id) && <span title="It has a ticket" className={`h-1.5 w-1.5 rounded-full ${tickets.active === d.id ? "bg-[var(--accent)]" : "bg-[#8ea3d6]"}`}><span className="sr-only">, has a ticket</span></span>}</button>
                        </td>
                        {whole && <td className={`block whitespace-nowrap tabular-nums @[720px]:table-cell @[720px]:px-2 @[720px]:py-1.5 ${mono} text-[var(--frame-dim)]`}>{d.at === null ? "" : stamp(d.at).replace(exact ? /\.000$/ : "", "")}</td>}
                        {cols.map((c) => {
                          // On a phone a row is two lines: the id, time and numbers, then the first text column. A column the learner added gets a line of its own, with its name.
                          const v = d.fields[c], extra = !isNum(c) && c !== lead, hide = v === undefined || (extra && !exact && columns.includes(c));
                          return (
                            <td key={c} className={`${hide ? "hidden" : isNum(c) ? "block" : "order-1 block basis-full pl-5"} @[720px]:table-cell @[720px]:px-2 @[720px]:py-1.5 ${mono} text-[#0d1526] ${isNum(c) ? "tabular-nums" : c === lead ? "@[720px]:min-w-[220px]" : "@[720px]:min-w-[110px]"}`}>
                              {v === undefined ? <span className={dim}>-</span> : <span className={`line-clamp-3 [overflow-wrap:anywhere] ${brief(v)}`}>{(isNum(c) || extra) && <span className={`@[720px]:hidden ${dim}`}>{isNum(c) ? c.split(".").pop() : c} </span>}<Marked parts={marked(v, c, marks, exact)} /></span>}
                            </td>
                          );
                        })}
                      </tr>
                      {on && <tr className="block @[720px]:table-row"><td colSpan={cols.length + 2} className={`block border-t ${line} p-0 @[720px]:table-cell`}><DocView d={d} types={types} terms={marks} exact={exact} tickets={tickets} {...acts} /></td></tr>}
                    </tbody>
                  );
                })}
              </table>
            </div>
          )}
        </div>
      </div>
      <Drawer open={panel === "fields"} onClose={() => setPanel(null)} title="Fields" eyebrow={`In the ${plural(hits.length)} found`}>{panel === "fields" && fields}</Drawer>
    </section>
  );
}

function IndexPick({ indices, index, onIndex }: { indices: SiemProps["indices"]; index: string; onIndex: (id: string) => void }) {
  if (indices.length < 2) return <p className={`m-0 truncate font-mono text-[12.5px] text-[var(--frame-ink)] @[1040px]:px-1 @[1040px]:pb-2 @[1040px]:pt-1`}><span className="sr-only">Index </span>{indices[0]?.label}</p>;
  return <select aria-label="Index" data-siem-index value={index} onChange={(e) => onIndex(e.target.value)} className={`${input} w-full font-mono @[1040px]:mb-2`}>{indices.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>;
}
