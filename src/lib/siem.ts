import type { QueueAlert } from "./soc";
import { leaves, utc } from "./alerts.ts"; // the extension lets node run demo() below without a bundler

/*
 * The SIEM's search, counts and time bars, with no React in it (docs/upgrade/TOOLS_SPEC.md section 4). The search is
 * backend/app/query.py carried over, so a search means the same on a typed-search step and here:
 *   exact       query.py to the letter: the same rows and the same error sentences, for the typed-search steps
 *   otherwise   the same language plus what alerts need: - @ and [0] in a field name, a quoted field name, field:(a OR b),
 *               a list field matched by any one of its values, and a value found as a whole word inside a longer text
 * It is a filter over records in memory: no eval, and no regular expression built from the learner's text.
 *
 * ponytail: a date is compared as text, which is right while every alert is written in +0000 (all of them are). Parse
 * dates if a feed ever mixes offsets.
 */
export type FieldType = "text" | "number" | "date" | "boolean" | "ip";
export interface SiemDoc { /** The alert's reference, or "row 12". */ id: string; /** Epoch ms, UTC. */ at: number | null; fields: Record<string, string>; /** For the JSON view, and for which fields are lists. */ raw?: unknown; index: string; ticketable: boolean }
export interface Filter { field: string; /** "*": the field exists. */ value: string; not: boolean }

/** An alert as a searchable record. `_id` is its reference, so TQ1-07 can be searched for. The fields stand by name, as in the real one: what the alert holds (data, full_log) comes before what the rule says. */
export const docOf = (a: QueueAlert, index: string, ticketable: boolean): SiemDoc => {
  const at = Date.parse(utc(a.alert.timestamp) ?? "");
  return { id: a.ref, at: Number.isNaN(at) ? null : at, fields: { _id: a.ref, ...Object.fromEntries(leaves(a.alert).sort(([x], [y]) => x.localeCompare(y))) }, raw: a.alert, index, ticketable };
};

/** What `fields` flattens away, read back from `raw`: the lists, and which values were a real number or true/false. */
interface Shape { lists: Map<string, string[]>; kinds: Map<string, string> }
const shapes = new WeakMap<SiemDoc, Shape>();
function shapeOf(d: SiemDoc): Shape {
  let s = shapes.get(d);
  if (!s) {
    const lists: Shape["lists"] = new Map(), kinds: Shape["kinds"] = new Map();
    const walk = (v: unknown, path: string): void => {
      if (v === null || v === undefined) return;
      if (Array.isArray(v)) { if (v.every((x) => typeof x !== "object")) lists.set(path, v.map(String)); else v.forEach((x, i) => walk(x, `${path}[${i}]`)); }
      else if (typeof v === "object") Object.entries(v).forEach(([k, x]) => walk(x, path ? `${path}.${k}` : k));
      else kinds.set(path, typeof v);
    };
    walk(d.raw, "");
    shapes.set(d, (s = { lists, kinds }));
  }
  return s;
}
/** A field's values: each item of a list, the one value otherwise, none when the record has no such field. */
export const valuesOf = (d: SiemDoc, field: string): string[] => shapeOf(d).lists.get(field) ?? (d.fields[field] === undefined ? [] : [d.fields[field]]);

// ── The search language ──
/** The search could not be read. The message is one plain sentence or two for the learner. */
export class QueryError extends Error {}

const MAX_LEN = 300, MAX_LEN_ALERTS = 2000, MAX_DEPTH = 8;
const EXACT = /\s*(?:([()])|([A-Za-z_][\p{L}\p{N}_.]*)\s*(>=|<=|>|<|:|=)\s*("[^"]*"|[^\s()"]+)?|("[^"]*"|[^\s()"]+))/uy;
const ALERTS = /\s*(?:([()])|("[^"]+"|[\p{L}_@][\p{L}\p{N}_.@[\]-]*)\s*(>=|<=|>|<|:|=)\s*("[^"]*"|[^\s()"]+)?|("[^"]*"|[^\s()"]+))/uy;
type Token = { k: "(" } | { k: ")" } | { k: "kw"; v: string } | { k: "group"; field: string } | { k: "term"; field: string | null; op: string; v: string };
/** A term that was asked for (not one under NOT): what to mark in the results. `keys` null = any field. */
export interface Term { keys: string[] | null; op: string; v: string }
type Test = (d: SiemDoc) => boolean;

const unquote = (s: string) => s.replace(/^"+|"+$/g, "");
/** Python's float(): NaN is the number "nan" (it matches nothing), null is not a number. */
const num = (s: string): number | null => {
  const t = s.trim();
  if (/^[+-]?(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:e[+-]?\d+)?$/i.test(t)) return Number(t.replaceAll("_", ""));
  return /^[+-]?inf(inity)?$/i.test(t) ? (t[0] === "-" ? -Infinity : Infinity) : /^[+-]?nan$/i.test(t) ? NaN : null;
};
const cmp = <T,>(op: string, a: T, b: T) => (op === ">" ? a > b : op === ">=" ? a >= b : op === "<" ? a < b : a <= b);
/** A number in the search is compared as a number, and a cell that is not one never matches it. */
const compare = (op: string, cell: string, v: string) => { const want = num(v); if (want === null) return cmp(op, cell.toLowerCase(), v.toLowerCase()); const got = num(cell); return got !== null && cmp(op, got, want); };
/** query.py `_like`: a star at an end means "anything here". Both are lower case. */
const like = (cell: string, v: string) => { const core = v.replace(/^\*+|\*+$/g, ""), a = v.startsWith("*"), z = v.endsWith("*"); return a && z ? cell.includes(core) : a ? cell.endsWith(core) : z ? cell.startsWith(core) : cell === v; };
/** The same for alerts, where a star may stand in the middle too, as in the real one (ber-*-01). */
function glob(cell: string, v: string): boolean {
  const mid = v.split("*"), first = mid.shift()!, last = mid.pop()!;
  if (!cell.startsWith(first) || !cell.endsWith(last)) return false;
  let at = first.length;
  for (const m of mid) { const i = cell.indexOf(m, at); if (i < 0) return false; at = i + m.length; }
  return at <= cell.length - last.length;
}
const isWord = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}_]/u.test(c), isDigit = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";
/** Where `v` stands in `cell` as whole words, from `from` on, or -1. 10.1.5 is not a whole word of 10.1.5.23. */
function phraseAt(cell: string, v: string, from = 0): number {
  if (!v) return -1;
  const z = v[v.length - 1];
  for (let i = cell.indexOf(v, from); i >= 0; i = cell.indexOf(v, i + 1)) {
    const b = cell[i - 1], e = i + v.length, a = cell[e];
    const before = isWord(v[0]) && (isWord(b) || (b === "." && isDigit(v[0]) && isDigit(cell[i - 2])));
    const after = isWord(z) && (isWord(a) || (a === "." && isDigit(z) && isDigit(cell[e + 1])));
    if (!before && !after) return i;
  }
  return -1;
}
const holds = (cell: string, v: string) => { const c = cell.toLowerCase(); return v.includes("*") ? glob(c, v) : c === v || phraseAt(c, v) >= 0; };

/**
 * What other search languages write and this one does not read: it would find nothing, which looks like proof that nothing
 * is there. The sentence with the form to use, or null. `value` is unquoted text; anything in double quotes is only looked for.
 * query.py `_foreign` is the same, word for word, so a typed-search step is refused here and there alike. In `exact` a "-"
 * on its own stays a value, because those tables print it for an empty cell.
 * ponytail: the forms people bring from Lucene, KQL and Splunk, not every one there is.
 */
function foreign(field: string | null, value: string, rest: string, exact: boolean): string | null {
  const f = field === null ? "" : /\s/.test(field) ? `"${field}"` : field, text = " To look for the text itself, put it in double quotes.";
  const range = field !== null && rest.match(/^[[{]\s*([^\s\]}]+)\s+to\s+([^\s\]}]+)\s*[\]}]/i);
  if (range) return `A range in brackets is not read here. Write ${[range[1] !== "*" && `${f}>=${range[1]}`, range[2] !== "*" && `${f}<=${range[2]}`].filter(Boolean).join(" and ") || `${f}:*`}.`;
  const sign = field !== null && rest.match(/^([<>]=?)(?:\s+(?=\d))?("[^"]*"|[^\s()"=][^\s()"]*)/);
  if (sign) return `Leave out the colon: write ${f}${sign[1]}${sign[2]}.`;
  const cidr = value.match(/^((?:\d{1,3}\.){3}\d{1,3})\/(\d{1,2})$/);
  if (cidr && +cidr[2] >= 8 && +cidr[2] < 32) return `An address range with a slash is not read here. Write ${f && `${f}:`}${cidr[1].split(".").slice(0, Math.floor(+cidr[2] / 8)).join(".")}.*${+cidr[2] % 8 ? ", which is a wider range" : ""}.${text}`;
  const join = value.match(/&&|\|\|/);
  if (join) return `"${join[0]}" is not read here. Write ${join[0] === "&&" ? "and" : "or"} between the two terms.${text}`;
  if (field !== null) return null;
  const unequal = value.match(/^([^!]+)!=(.*)$/);
  if (unequal) return `"!=" is not read here. Write not ${unequal[1]}:${unequal[2] || "value"}.${text}`;
  return /^!|^-[\p{L}_@][^\s:<>=]*[:<>=]/u.test(value) || (value === "-" && !exact) ? `"${value[0]}" for "not" is not read here. Write not ${value.slice(1) || "before the term"}.${text}` : null;
}

function tokens(q: string, exact: boolean): Token[] {
  if ((q.split('"').length - 1) % 2) throw new QueryError('A double quote (") is opened and never closed.');
  const re = exact ? EXACT : ALERTS, out: Token[] = [];
  let pos = 0;
  for (;;) {
    re.lastIndex = pos;
    const m = re.exec(q);
    if (!m) return out;
    pos = re.lastIndex;
    const [, paren, name, rawOp, val, word] = m, bare = val ?? word;
    if (bare && bare[0] !== '"') { const why = foreign(name === undefined ? null : unquote(name), bare, q.slice(pos - bare.length), exact); if (why) throw new QueryError(why); }
    if (paren) { out.push({ k: paren } as Token); continue; }
    if (name !== undefined) {
      const field = unquote(name), op = rawOp === "=" ? ":" : rawOp;
      if (val !== undefined) out.push({ k: "term", field, op, v: unquote(val) });
      else if (!exact && q[pos] === "(") { if (op !== ":") throw new QueryError(`"${field}${rawOp}" takes one value, not a bracket.`); out.push({ k: "group", field }); }
      else throw new QueryError(`"${field}${rawOp}" has no value after it.`);
    } else out.push(/^(and|or|not)$/i.test(word) ? { k: "kw", v: word.toUpperCase() } : { k: "term", field: null, op: ":", v: unquote(word) });
  }
}

/** Single-letter edits between two words. */
function edits(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
/** The three field names closest to one that does not exist: srcip finds data.srcip, agent.nam finds agent.name. */
export function nearest(field: string, names: string[]): string[] {
  const f = field.toLowerCase();
  const far = (n: string) => { const l = n.toLowerCase(); return l.endsWith(`.${f}`) ? 0 : Math.min(edits(f, l), edits(f, l.split(".").pop()!) + 1, l.includes(f) ? 2 : Infinity); };
  return names.map((n) => [far(n), n] as const).sort((a, b) => a[0] - b[0] || a[1].length - b[1].length || (a[1] < b[1] ? -1 : 1)).slice(0, 3).map(([, n]) => n);
}

/** For a search that is accepted but written in Splunk's way, so its 0 results are not read as proof. Never refuses.
 * query.py `hint`, word for word. A pipe inside double quotes is text somebody is looking for. */
export const hint = (q: string): string | null => (q.replace(/"[^"]*"/g, "").includes("|") ? "A pipe (|) is Splunk's form and is not read here: it was searched for as text. Take out the pipe and what follows it." : null);

/** Reads a search once: the test for a record, and the terms to mark in what it finds. Throws QueryError. */
export function parse(q: string, names: string[], { exact = false }: { exact?: boolean } = {}): { test: Test; terms: Term[] } {
  if (!q.trim()) throw new QueryError("Type a search first.");
  const max = exact ? MAX_LEN : MAX_LEN_ALERTS;
  if ([...q].length > max) throw new QueryError(`That search is too long: ${max} characters at most.`);
  const keysOf = new Map<string, string[]>();
  for (const n of names) { const l = n.toLowerCase(); keysOf.set(l, exact ? [n] : [...(keysOf.get(l) ?? []), n]); }
  const toks = tokens(q, exact), terms: Term[] = [];
  let pos = 0;
  const isKw = (t: Token | undefined, v: string) => t?.k === "kw" && t.v === v;
  const lookup = (field: string): string[] => {
    const keys = keysOf.get(field.toLowerCase());
    if (keys) return keys;
    const all = [...keysOf.values()].flat(), near = nearest(field, names);
    const splunk = /^(index|sourcetype)$/i.test(field) && "Index and sourcetype are already chosen for this search, so leave that part out. ";
    const said = !all.length ? "" : exact ? `${splunk || `The nearest is ${near[0]}. `}This table has: ${all.join(", ")}. ` : splunk || `The nearest are: ${near.join(", ")}. `;
    throw new QueryError(`There is no field called "${field}". ${said}To search for a value with a colon or an equals sign in it, put it in double quotes.`);
  };
  const leaf = (keys: string[] | null, op: string, value: string): Test => {
    const v = value.toLowerCase();
    terms.push({ keys, op, v });
    const ok = op !== ":" ? (c: string) => compare(op, c, value) : exact ? (c: string) => like(c.toLowerCase(), v) : (c: string) => holds(c, v);
    if (exact) return keys ? (d) => ok(d.fields[keys[0]] ?? "") : (d) => Object.values(d.fields).some(ok);
    return (d) => (keys ?? Object.keys(d.fields)).some((k) => valuesOf(d, k).some(ok));
  };
  /** `scope`: the field of the field:( ) bracket this term stands in. */
  const term = (depth: number, scope: string | null): Test => {
    const t = toks[pos];
    if (!t) throw new QueryError("The search stops where a term was expected. Finish it or remove the last word.");
    pos++;
    if (isKw(t, "NOT")) { const n = terms.length, inner = term(depth, scope); terms.length = n; return (d) => !inner(d); }
    if (t.k === "group") { if (scope) throw new QueryError(`Inside ${scope}:( ) write only values, such as (a OR b).`); pos++; } // past its "("
    if (t.k === "(" || t.k === "group") {
      if (depth >= MAX_DEPTH) throw new QueryError("Too many brackets inside brackets.");
      const inner = either(depth + 1, t.k === "group" ? t.field : scope);
      if (toks[pos]?.k !== ")") throw new QueryError("A bracket is opened and never closed.");
      pos++;
      return inner;
    }
    if (t.k === ")") throw new QueryError("A closing bracket has no opening bracket.");
    if (t.k === "kw") throw new QueryError(`${t.v} needs a term on each side of it.`);
    if (scope && t.field !== null) throw new QueryError(`Inside ${scope}:( ) write only values, such as (a OR b).`);
    const field = t.field ?? scope;
    return leaf(field === null ? null : lookup(field), t.op, t.v);
  };
  const both = (depth: number, scope: string | null): Test => {
    let left = term(depth, scope);
    for (let t = toks[pos]; t && t.k !== ")" && !isKw(t, "OR"); t = toks[pos]) { if (isKw(t, "AND")) pos++; const a = left, b = term(depth, scope); left = (d) => a(d) && b(d); }
    return left;
  };
  const either = (depth: number, scope: string | null): Test => {
    let left = both(depth, scope);
    while (isKw(toks[pos], "OR")) { pos++; const a = left, b = both(depth, scope); left = (d) => a(d) || b(d); }
    return left;
  };
  const test = either(0, null);
  if (toks[pos]) throw new QueryError("A closing bracket has no opening bracket.");
  return { test, terms };
}
export const compile = (q: string, names: string[], opts?: { exact?: boolean }): Test => parse(q, names, opts).test;

/** A filter compares the whole value (one item of a list is enough), so it always agrees with the counts of `topValues`. */
export const passes = (d: SiemDoc, f: Filter): boolean => {
  const v = f.value.toLowerCase(), is = (c: string) => c.toLowerCase() === v;
  return (f.value === "*" ? d.fields[f.field] !== undefined : valuesOf(d, f.field).some(is) || is(d.fields[f.field] ?? "\0")) !== f.not;
};

/** A cell's text cut into plain and matching pieces, for marking what the search found. */
export function marked(text: string, field: string, terms: Term[], exact = false): [string, boolean][] {
  const low = text.toLowerCase(), hit: [number, number][] = [];
  for (const { keys, op, v } of terms) {
    if (keys && !keys.includes(field)) continue;
    const core = v.replace(/^\*+|\*+$/g, "");
    if (op !== ":") { if (compare(op, text, v)) hit.push([0, text.length]); }
    else if (!core) continue;
    else if (v === core && !v.includes("*")) { if (exact) { if (low === v) hit.push([0, text.length]); } else for (let i = phraseAt(low, v); i >= 0; i = phraseAt(low, v, i + v.length)) hit.push([i, i + v.length]); }
    else if (exact ? like(low, v) : glob(low, v)) { const i = core.includes("*") ? 0 : v.startsWith("*") && !v.endsWith("*") ? low.length - core.length : low.indexOf(core); hit.push(core.includes("*") ? [0, text.length] : [i, i + core.length]); }
  }
  const out: [string, boolean][] = [];
  let at = 0;
  for (const [a, b] of hit.sort((x, y) => x[0] - y[0])) { if (b <= at) continue; const s = Math.max(a, at); if (s > at) out.push([text.slice(at, s), false]); out.push([text.slice(s, b), true]); at = b; }
  if (at < text.length || !out.length) out.push([text.slice(at), false]);
  return out;
}

// ── Counts, types, time ──
/** The commonest values of a field, capitals ignored, each item of a list counted on its own. */
export function topValues(docs: SiemDoc[], field: string, n = 5): { value: string; count: number }[] {
  const by = new Map<string, { value: string; count: number }>();
  for (const d of docs) for (const value of new Map(valuesOf(d, field).map((v) => [v.toLowerCase(), v])).values()) { const k = value.toLowerCase(), e = by.get(k); if (e) e.count++; else by.set(k, { value, count: 1 }); }
  return [...by.values()].sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : 1)).slice(0, n);
}

const IP = /^(?:(?:\d{1,3}\.){3}\d{1,3}|(?=.*:.*:)[\da-f:.]+)$/i, DATE = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:[.,]\d+)?)?\s*(?:Z|UTC|[+-]\d\d:?\d\d)?$/i, BOOL = /^(true|false)$/i;
/** A field's type over all the records. A number written as text in the alert (rule.id "5716") stays text, as in the real one. */
export function fieldTypes(docs: SiemDoc[]): Record<string, FieldType> {
  const out: Record<string, FieldType> = {};
  for (const d of docs) {
    const { kinds } = shapeOf(d);
    for (const [f, v] of Object.entries(d.fields)) {
      if (out[f] === "text" || !v.trim() || v === "-") continue;
      const kind = kinds.get(f);
      const t: FieldType = IP.test(v) ? "ip" : DATE.test(v) ? "date" : BOOL.test(v) ? "boolean" : kind === "number" || (kind === undefined && num(v) !== null) ? "number" : "text";
      out[f] = out[f] && out[f] !== t ? "text" : t;
    }
  }
  for (const d of docs) for (const f of Object.keys(d.fields)) out[f] ??= "text"; // blank everywhere
  return out;
}

const S = 1000, STEPS = [1, 5, 10, 30, 60, 300, 600, 1800, 3600, 7200, 10800, 43200, 86400].map((s) => s * S);
/** Counts per step of time over [from, to), empty steps included: at most 50 bars, cut at round times in UTC. */
export function histogram(docs: SiemDoc[], from: number, to: number): { step: number; bars: { at: number; count: number }[] } {
  const step = STEPS.find((s) => (to - from) / s <= 50) ?? Math.ceil((to - from) / 50 / 864e5) * 864e5, start = Math.floor(from / step) * step;
  const bars = Array.from({ length: Math.max(1, Math.ceil((to - start) / step)) }, (_, i) => ({ at: start + i * step, count: 0 }));
  for (const { at } of docs) if (at !== null && at >= from && at < to) bars[Math.floor((at - start) / step)].count++;
  return { step, bars };
}

/** A search and the filters beside it as one typed search, or null when a filter's value holds a double quote, which a typed search cannot. */
export const asSearch = (q: string, filters: Filter[]): string | null => {
  if (filters.some((f) => f.value.includes('"'))) return null;
  const terms = filters.map((f) => `${f.not ? "NOT " : ""}${f.field}:${f.value === "*" ? "*" : `"${f.value}"`}`);
  return [q && terms.length ? `(${q})` : q, ...terms].filter(Boolean).join(" AND ");
};

/** Run: node --experimental-strip-types -e "import('./src/lib/siem.ts').then((m) => m.demo())" from web/. */
export function demo(): void {
  const alert = { timestamp: "2027-01-11T02:10:00.000+0000", id: "9.1", rule: { level: 10, id: "5716", description: "Failed sign-in", groups: ["sshd", "authentication_failed"] }, agent: { name: "ber-dc-01", ip: "10.1.5.23" }, full_log: 'sshd: "whoami" run by CORP\\j.doe from 10.1.5.23.', data: { win: { eventdata: { "bM state": "On" } }, "ms-graph": { evidence: [{ "@odata.type": "#user" }] } } };
  const a = docOf({ ref: "TQ1-07", alert } as unknown as QueueAlert, "today", true), names = Object.keys(a.fields);
  const hit = (q: string, exact = false) => compile(q, names, { exact })(a), why = (q: string, exact = false) => { try { compile(q, names, { exact }); return ""; } catch (e) { return e instanceof QueryError ? e.message : `crash ${String(e)}`; } };
  const yes = (q: string) => console.assert(hit(q), `should match: ${q}`), no = (q: string) => console.assert(!hit(q), `should not match: ${q}`);
  console.assert(a.at === Date.UTC(2027, 0, 11, 2, 10) && a.fields["rule.groups"] === "sshd, authentication_failed", "docOf");
  ["full_log:whoami", "whoami", "rule.level>6 and agent.name:BER-DC-01", 'full_log:"run by"', "rule.groups:sshd", "rule.groups:auth*", "agent.name: ber-dc-01", "agent.name:(x OR ber-dc-01)", "NOT agent.name:(x or y)", '"data.win.eventdata.bM state":on', "data.ms-graph.evidence[0].@odata.type:#user", "full_log:j.doe", "agent.name:ber*01", "TQ1-07", "timestamp>=2027-01-11T02", "rule.level:*", "full_log:10.1.5.23"].forEach(yes);
  ["full_log:who", "agent.ip:10.1.5", "agent.ip:10.1.5.2", "10.1.5", "rule.groups:ssh", "rule.level:1", "rule.level>10", "agent.name>5", "agent.name:(x AND ber-dc-01)", "NOT whoami"].forEach(no);
  console.assert(!hit("full_log:whoami", true) && hit("agent.name:ber-dc-01", true), "exact: the whole cell");
  console.assert(why("agent.nam:x").includes("The nearest are: agent.name,") && why("groups:x").includes("rule.groups"), `nearest: ${why("groups:x")}`);
  console.assert(why("agnt.name:x", true).includes("The nearest is agent.name. This table has: _id,") && why("index=main").includes("already chosen") && !why("index=main").includes("nearest"), "splunk, exact nearest");
  console.assert(hint("whoami | stats count")!.startsWith("A pipe (|)") && hint('full_log:"a|b"') === null && hit("NOT whoami | stats") === false && why("whoami | stats") === "", "a pipe is read and hinted, never refused");
  console.assert(why("rule.level>(5)").includes("takes one value") && why("rule.id:(a:b)") !== "" && why("a (").length > 0 && why("rule.id:(agent.name:x)").startsWith("Inside rule.id"), "brackets");
  console.assert(JSON.stringify(marked(a.fields.full_log, "full_log", parse("full_log:whoami NOT sshd", names).terms).filter(([, m]) => m)) === '[["whoami",true]]', "marks, and none for NOT");
  const bad = (q: string, says: string) => console.assert(why(q).includes(says) && why(q, true) === why(q), `${q}: ${why(q)} | exact: ${why(q, true)}`);
  bad("rule.level:[10 TO 12]", "Write rule.level>=10 and rule.level<=12."); bad("rule.level:[10 TO *]", "Write rule.level>=10."); bad("rule.level:>=7", "write rule.level>=7."); bad("rule.level: > 7", "write rule.level>7."); bad("-rule.level>7", "Write not rule.level>7."); bad("!agent.name:x", "Write not agent.name:x."); bad("-agent.name:x", "Write not agent.name:x."); bad("!(a or b)", "Write not before the term.");
  bad("agent.name!=x", "Write not agent.name:x."); bad("whoami && sshd", "Write and between"); bad("rule.level:10||rule.level:3", "Write or between"); bad("agent.ip:10.1.5.0/24", "Write agent.ip:10.1.5.*."); bad("10.1.0.0/20", "Write 10.1.*, which is a wider range.");
  console.assert(why("- whoami").includes("before the term") && why("-", true) === "" && why('"!x" OR agent.name:"a||b" OR agent.name:x-1', true) === "", "exact: a lone - is a cell's text, and quotes are never refused");
  ["agent.ip:10.1.5.*", "NOT -enc", 'NOT "a && b"', 'NOT "!x"', "NOT full_log:[UFW"].forEach(yes);
  console.assert(Object.keys(a.fields).join().startsWith("_id,agent.ip,agent.name,data.") && names.indexOf("full_log") < names.indexOf("rule.id"), "fields by name");
  const b = { ...a, id: "TQ1-08", at: a.at! + 45 * 6e4 };
  console.assert(topValues([a, b], "rule.groups")[0].count === 2 && topValues([a, b], "rule.groups").length === 2, "top values of a list");
  console.assert(passes(a, { field: "rule.groups", value: "SSHD", not: false }) && !passes(a, { field: "full_log", value: "whoami", not: false }) && passes(a, { field: "nope", value: "*", not: true }), "filters");
  const fs: Filter[] = [{ field: "agent.name", value: "ber-dc-01", not: false }, { field: "rule.id", value: "9", not: true }], one = asSearch("rule.level:10 OR rule.level:3", fs)!;
  console.assert(one === '(rule.level:10 OR rule.level:3) AND agent.name:"ber-dc-01" AND NOT rule.id:"9"' && hit(one, true) && !hit(asSearch("", [{ ...fs[0], not: true }])!, true) && asSearch("", [{ ...fs[0], value: 'a"b' }]) === null && asSearch("", []) === "", `one search: ${one}`);
  const t = fieldTypes([a, b]);
  console.assert(t["rule.level"] === "number" && t["rule.id"] === "text" && t["agent.ip"] === "ip" && t.timestamp === "date" && fieldTypes([{ ...a, fields: { x: "2027-01-11 02:10:00 sshd: failed" } }]).x === "text", "types");
  const h = histogram([a, b], a.at!, b.at! + 1);
  console.assert(h.step === 6e4 && h.bars.length === 46 && h.bars[0].count === 1 && h.bars.at(-1)!.count === 1 && histogram([a], a.at!, a.at! + 1).bars.length === 1, "histogram");
  console.info("siem demo: ran");
}
