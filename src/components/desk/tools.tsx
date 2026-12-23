"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { Md } from "@/components/md";
import { sealed, taskCode } from "@/lib/soc";
import { evidenceOf, evidenceOpen, type Evidence } from "@/lib/desk";
import { placeName, toolOf, type SourceKey } from "@/lib/desk-tools";
import { defang, gap, refang, toUtc } from "@/lib/desk-helpers";
import { PLAYBOOKS } from "@/lib/playbooks";
import { SECTIONS } from "@/lib/guide";
import { userKey } from "@/lib/use-query";
import ATTACK from "@/lib/attack-ref.json";
import { useChapter, useDesk, useDeskUi } from "./desk-context";
import { EvidencePane, blockTitle } from "./lab-step";
import { ReadingText } from "./step-modal";
import { queueBest } from "./queue-screen";

/**
 * What the toolbar's tools open (docs/desk-parity/SPEC.md S27 to S33), each the body of one floating window.
 *
 * One rule runs through the evidence tools: they show the blocks whose step the learner has reached and never name
 * the rest, because a block's title ("Alert ALR-2102", "Sandbox report for invoice.iso") is itself evidence. What is
 * still to come is a count.
 *
 * The three links to this site's own pages open a new tab with `rel="opener"`, never `noreferrer` or `noopener`: a
 * learner signed in without "Remember me" has the sign-in in sessionStorage (lib/api.ts), and a browser hands a new
 * tab a copy of that only when the tab keeps its opener. Without it the new tab is a Sign in page. Same site, our own
 * pages, so the opener gives nothing away. Links that leave the site (attack.mitre.org) keep `noreferrer`.
 */
interface Piece extends Evidence { tool: SourceKey; open: boolean }
/** The task in hand's evidence, each block once, with its tool and whether its step is reached. A locked task has none. */
function useEvidence(): { pieces: Piece[]; hereBlocks: Set<string> } {
  const { chapters } = useDesk();
  const { chapterId, here } = useDeskUi();
  const data = chapters[chapterId];
  if (!data || data.open === false) return { pieces: [], hereBlocks: new Set() };
  const pieces = evidenceOf(data.chapter).map((e) => ({ ...e, tool: toolOf(chapterId, blockTitle(e.block), e.block), open: evidenceOpen(data.lab, e) }));
  // A later step repeats the block it is still working, so the step in hand is matched by content, not by step number.
  const hereBlocks = new Set((here ? data.chapter.lab.steps[here - 1]?.data ?? [] : []).map((b) => JSON.stringify(b)));
  return { pieces, hereBlocks };
}

const note = "m-0 text-[13px] leading-[1.5] text-slate-600";
/** "3 more open": "more" only when some are here already, since more than nothing is not more. */
const later = (n: number, some: boolean, one: string, many: string) => `${n}${some ? " more" : ""} ${n === 1 ? one : many}`;
const tabClass = (on: boolean) => `focus-ring inline-flex h-8 max-w-[min(260px,100%)] shrink-0 items-center gap-2 rounded-md border px-2.5 text-[13px] font-medium transition-colors duration-150 max-sm:h-11 ${on ? "border-[var(--stage)] bg-[var(--stage)] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`;

/** `src:<tool>`: the task's blocks of one source that have been reached, as tabs over one pane. */
export function SourceWindow({ tool }: { tool: SourceKey }) {
  const { pieces, hereBlocks } = useEvidence();
  const mine = pieces.filter((p) => p.tool === tool);
  const got = mine.filter((p) => p.open);
  const wait = mine.length - got.length;
  // It opens on the block the step in hand reads, when there is one.
  const [at, setAt] = useState(() => Math.max(0, got.findIndex((p) => hereBlocks.has(JSON.stringify(p.block)))));
  const cur = got[Math.min(at, got.length - 1)];
  return (
    <div data-source={tool} className="flex min-h-full flex-col bg-white">
      {/* One column no wider than the window: a long title is cut (its full text is the tooltip and the pane's own
          heading), and the strip scrolls sideways by itself instead of pushing the window wide. Not the class
          `overflow-x-auto`: inside a window globals.css turns that one off. */}
      <div className="grid grid-cols-1 gap-2 px-4 py-3 empty:hidden">
        {got.length > 1 && (
          <div role="tablist" aria-label="Pieces from this source" className="desk-scroll -mx-1 flex gap-1.5 px-1 py-1 [overflow-x:auto] [scrollbar-width:thin]">
            {got.map((p, i) => (
              <button key={i} type="button" role="tab" aria-selected={cur === p} onClick={() => setAt(i)} title={blockTitle(p.block)} className={tabClass(cur === p)}>
                <span className={`font-mono text-[12px] tabular-nums ${cur === p ? "text-[var(--stage-muted)]" : "text-slate-500"}`}>{i + 1}</span><span className="truncate">{blockTitle(p.block)}</span>
              </button>
            ))}
          </div>
        )}
        {cur && <p data-source-title className="m-0 text-[13px] font-medium text-slate-900 [overflow-wrap:anywhere]">{blockTitle(cur.block)}</p>}
        {!mine.length && <p className={note}>Nothing from this source in this task.</p>}
        {mine.length > 0 && !got.length && <p className={note}>Nothing from this source has reached you yet.</p>}
        {wait > 0 && <p data-later className={note}>{later(wait, got.length > 0, "opens", "open")} later in this task.</p>}
      </div>
      {cur && <div className="min-h-0 flex-1 overflow-auto bg-[var(--stage)]"><EvidencePane key={`${cur.step}:${cur.i}`} b={cur.block} /></div>}
    </div>
  );
}

/** `src:alerts`: every alert reached so far, side by side as a queue shows them. A row opens that alert. */
export function AlertQueue() {
  const { pieces } = useEvidence();
  const { openWin } = useDeskUi();
  const mine = pieces.filter((p) => p.block.type === "alert");
  const got = mine.filter((p) => p.open);
  const wait = mine.length - got.length;
  // One grid, seven columns, from 800px of window; each row is a subgrid so the columns line up under the head. Narrower
  // (a phone, a small window) a row is three lines: id, severity and time; the title; host, user and source.
  // A timestamp is never broken. The host, user and source each take one line while the window has room: an `auto`
  // column grows to its text before the title gets the rest. When room runs out they break between words, never
  // inside one, and the title keeps 16 characters.
  // ponytail: 800px is where the longest unbreakable values in the pack (T9.1's mailbox host) still fit beside the
  // title. A longer one would make the window scroll sideways; raise the figure, or cap that column, if one arrives.
  const cols = "@[800px]:grid @[800px]:grid-cols-[auto_auto_auto_minmax(16ch,1fr)_auto_auto_auto] @[800px]:gap-x-3";
  const sub = "@[800px]:col-span-full @[800px]:grid @[800px]:grid-cols-subgrid";
  const wrap = "min-w-0 [overflow-wrap:break-word]";
  return (
    <div data-source="alerts" className="desk-console @container flex min-h-full flex-col bg-[var(--stage)] font-mono text-[var(--stage-text)]">
      {got.length > 0 ? (
        <div className={`px-2 pt-2 text-[13px] leading-[1.5] ${cols}`}>
          <div data-alert-head aria-hidden className={`hidden border-b border-[var(--stage-hair)] px-2 pb-1.5 text-[var(--stage-muted)] ${sub}`}>
            {["ID", "Time", "Severity", "Title", "Host", "User", "Source"].map((h) => <span key={h}>{h}</span>)}
          </div>
          {got.map((p) => {
            const a = p.block.type === "alert" ? p.block.alert : null;
            const tone = /crit|high/i.test(a?.severity ?? "") ? "text-rose-300" : /med/i.test(a?.severity ?? "") ? "text-amber-300" : "";
            return a && (
              // The whole row opens its alert: one target, not an id to aim at.
              <button key={a.id} type="button" data-alert-row onClick={() => openWin(`ev:${p.step}:${p.i}`)} title={`Open ${a.id} in a window`}
                className={`focus-ring flex w-full flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-[var(--stage-hair)]/70 px-2 py-2 text-left [outline-offset:-2px] last:border-b-0 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/5 @[800px]:py-1.5 ${sub}`}>
                <span data-alert-id className="whitespace-nowrap font-medium text-white underline decoration-[var(--stage-muted)] underline-offset-2">{a.id}</span>
                <span className="order-2 whitespace-nowrap tabular-nums text-[var(--stage-muted)] @[800px]:order-none @[800px]:text-inherit">{a.time}</span>
                <span className={`whitespace-nowrap ${tone}`}>{a.severity}</span>
                <span className={`order-3 basis-full @[800px]:order-none ${wrap}`}>{a.title}</span>
                {[a.host, a.user, a.source].map((v, i) => <span key={i} className={`order-4 text-[var(--stage-muted)] @[800px]:order-none @[800px]:text-inherit ${wrap}`}>{v}</span>)}
              </button>
            );
          })}
        </div>
      ) : <p className="m-0 px-4 py-4 font-sans text-[14px] leading-[1.55]">{mine.length ? "No alert has reached you yet." : "This task has no alerts."}</p>}
      {wait > 0 && <p data-later className="m-0 mt-auto border-t border-[var(--stage-hair)] px-4 py-2.5 font-sans text-[13px] text-[var(--stage-muted)]">{later(wait, got.length > 0, "alert arrives", "alerts arrive")} later in this task.</p>}
    </div>
  );
}

/** Every line of a block as text: a table row, a log line, an alert field, a line of a note. */
function linesOf(p: Piece): string[] {
  const b = p.block;
  if (b.type === "table") return b.r.map((r) => r.join("  |  "));
  if (b.type === "log") return b.lines;
  // A note is markdown and is drawn without its marks, so it is found without them too (list marks, headings, quotes, table bars, bold, code).
  if (b.type === "text") return b.md.split("\n").map((l) => l.replace(/^\s*(?:[-*]|#{1,6}|>)\s+/, "").replace(/\*\*|`/g, "").replace(/^\s*\|\s*|\s*\|\s*$/g, "").replace(/\s*\|\s*/g, "  |  ")).filter((l) => /[^\s|:-]/.test(l));
  const a = b.alert;
  return ([["Alert", a.title], ["Severity", a.severity], ["Time", a.time], ["Source", a.source], ["Host", a.host], ["User", a.user], ["Tenant", a.tenant], ...(a.fields ?? [])] as [string, string | undefined][]).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
}
/** Not a name: "none", "unknown", "-", "n/a ...", "multiple ...". */
const NOT_A_NAME = /^(none|unknown|-+|n\/a\b.*|multiple\b.*)$/i;

/** `find`: one name followed across every block reached so far. It matches text and links nothing. */
export function FindInEvidence() {
  const { pieces } = useEvidence();
  const { openWin } = useDeskUi();
  const [q, setQ] = useState("");
  const got = pieces.filter((p) => p.open);
  const names = [...new Set(got.flatMap((p) => (p.block.type === "alert" ? [p.block.alert.host, p.block.alert.user] : [])).map((v) => v?.trim()).filter((v): v is string => !!v && !NOT_A_NAME.test(v)))];
  const needle = q.trim().toLowerCase();
  const groups = needle ? got.map((p) => ({ p, lines: linesOf(p).filter((l) => l.toLowerCase().includes(needle)) })).filter((g) => g.lines.length) : [];
  return (
    <div data-find className="flex min-h-full flex-col bg-white">
      <div className="grid gap-3 p-4">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="A host, user, IP, domain or process ID" aria-label="Find in the evidence you have opened so far" autoComplete="off" spellCheck={false}
          className="desk-input focus-ring h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-[14px] placeholder:font-sans placeholder:text-slate-500 max-sm:h-11" />
        {names.length > 0 && (
          <div>
            <p className={note}>Named in the alerts you have opened:</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {names.map((n) => <button key={n} type="button" data-find-chip onClick={() => setQ(n)} className="focus-ring rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-[13px] text-slate-800 hover:bg-slate-50 max-sm:min-h-11">{n}</button>)}
            </div>
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 border-t border-slate-200 px-4 py-3" aria-live="polite">
        {!needle ? <p className="m-0 text-[14px] leading-[1.55] text-slate-600">Type a name or an address to see every place it appears in the evidence you have opened so far.</p>
          : !groups.length ? <p data-find-none className="m-0 text-[14px] leading-[1.55] text-slate-600">Nothing in the evidence you have opened so far contains this.</p>
            : (
              <ul className="m-0 grid list-none gap-4 p-0">
                {groups.map(({ p, lines }) => (
                  <li key={`${p.step}:${p.i}`} data-find-group>
                    <button type="button" onClick={() => openWin(`ev:${p.step}:${p.i}`)} title="Open this piece in a window" className="focus-ring -mx-1 rounded px-1 text-left max-sm:min-h-11">
                      <span className="text-[14px] font-medium text-slate-900 underline decoration-slate-300 underline-offset-2">{blockTitle(p.block)}</span>
                      <span className="ml-2 text-[12px] text-slate-500">{placeName(p.tool)} · {lines.length} {lines.length === 1 ? "line" : "lines"}</span>
                    </button>
                    <ul className="m-0 mt-1 list-none rounded-md bg-[var(--stage)] p-0 px-3 py-2 font-mono text-[12px] leading-[1.6] text-[var(--stage-text)]">
                      {lines.map((l, i) => <li key={i} className="whitespace-pre-wrap [overflow-wrap:anywhere]">{l}</li>)}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
      </div>
      <p className="m-0 border-t border-slate-200 px-4 py-2.5 text-[12px] leading-[1.5] text-slate-500">This matches text. It does not tie an address to a machine or an account to a person: that link is yours to make.</p>
    </div>
  );
}

const box = "desk-input focus-ring h-10 w-full min-w-0 rounded-md border border-slate-300 px-3 font-mono text-[14px] placeholder:font-sans placeholder:text-slate-500 max-sm:h-11";
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1 text-[13px] text-slate-700">{label}{children}</label>;
}
const Result = ({ name, v, ask }: { name: string; v: string | null; ask: string }) => (
  <p data-result={name} aria-live="polite" className={`m-0 mt-2 min-h-[21px] text-[14px] ${v ? "font-mono font-medium text-slate-900" : "text-slate-500"}`}>{v ?? ask}</p>
);

/** `time`: a local time to UTC, and the gap between two times. The learner types both; nothing is read from the evidence. */
export function TimeHelper() {
  const [t, setT] = useState(""), [off, setOff] = useState(""), [a, setA] = useState(""), [b, setB] = useState("");
  return (
    <div data-time className="grid gap-4 bg-white p-4">
      <section aria-label="Convert to UTC">
        <h3 className="m-0 mb-2 text-[14px] font-semibold text-slate-900">Convert to UTC</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Time"><input value={t} onChange={(e) => setT(e.target.value)} placeholder="hh:mm or hh:mm:ss" autoComplete="off" className={box} /></Field>
          <Field label="Its UTC offset"><input value={off} onChange={(e) => setOff(e.target.value)} placeholder="+02:00 or UTC+2" autoComplete="off" className={box} /></Field>
        </div>
        <Result name="utc" v={toUtc(t, off)} ask={t || off ? "A 24-hour time such as 03:41 or 03:41:09, and an offset between -12:00 and +14:00 such as +02:00 or UTC+2." : "The UTC time shows here."} />
      </section>
      <section aria-label="Gap between two times" className="border-t border-slate-200 pt-4">
        <h3 className="m-0 mb-2 text-[14px] font-semibold text-slate-900">Gap between two times</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From"><input value={a} onChange={(e) => setA(e.target.value)} placeholder="hh:mm" autoComplete="off" className={box} /></Field>
          <Field label="To"><input value={b} onChange={(e) => setB(e.target.value)} placeholder="hh:mm" autoComplete="off" className={box} /></Field>
        </div>
        <Result name="gap" v={gap(a, b)} ask={a || b ? "Two 24-hour times such as 05:49 and 06:00, with or without seconds." : "The gap shows here."} />
      </section>
      <p className="m-0 text-[12px] text-slate-500">Type the times yourself; nothing is read from the evidence.</p>
    </div>
  );
}

/** `defang`: a link or an address made safe to paste into a ticket, and back. */
export function DefangHelper() {
  const [text, setText] = useState(""), [out, setOut] = useState(""), [copied, setCopied] = useState(false);
  const area = "desk-input focus-ring min-h-[72px] w-full resize-y rounded-md border border-slate-300 px-3 py-2 font-mono text-[14px] leading-[1.5]";
  const run = (f: (s: string) => string) => { setOut(f(text)); setCopied(false); };
  return (
    <div data-defang className="grid gap-3 bg-white p-4">
      <Field label="Paste a link, a domain or an address"><textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} className={area} /></Field>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => run(defang)} disabled={!text.trim()} className="desk-btn desk-btn-primary focus-ring">Defang</button>
        <button type="button" onClick={() => run(refang)} disabled={!text.trim()} className="desk-btn desk-btn-secondary focus-ring">Refang</button>
      </div>
      <Field label="Result"><textarea data-defang-out value={out} readOnly spellCheck={false} className={`${area} bg-slate-50`} /></Field>
      <div className="flex items-center gap-3">
        <button type="button" disabled={!out} onClick={() => navigator.clipboard?.writeText(out).then(() => setCopied(true), () => {})} className="desk-btn desk-btn-secondary focus-ring">Copy</button>
        <span aria-live="polite" className="text-[13px] text-slate-600">{copied ? "Copied." : ""}</span>
      </div>
      <p className="m-0 text-[12px] leading-[1.5] text-slate-500">Defanged, a link reads hxxps://evil[.]example[.]com and cannot be clicked by accident. The answer check reads both forms as the same value.</p>
    </div>
  );
}

/** `notes`: the learner's own scratchpad for the task in hand, kept in this browser as typed. */
export function MyNotes() {
  const { chapterId } = useDeskUi();
  const key = `soc:notes:${userKey()}:${chapterId}`;
  // ponytail: this browser only, so notes do not follow the learner to another device; move to the API if asked for.
  const [text, setText] = useState(() => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } });
  const save = (v: string) => { setText(v); try { localStorage.setItem(key, v); } catch { /* storage blocked: the notes last as long as the window */ } };
  return (
    <div data-notes className="flex min-h-full flex-col gap-2 bg-white p-4">
      <p className="m-0 text-[13px] leading-[1.5] text-slate-600">Your own notes. Not sent, not marked, kept in this browser only.</p>
      <textarea value={text} onChange={(e) => save(e.target.value)} aria-label="My notes for this task" placeholder="A time, a process ID, a half-formed thought"
        className="desk-input focus-ring min-h-[200px] w-full flex-1 resize-none rounded-md border border-slate-300 px-3 py-2 text-[14px] leading-[1.6] placeholder:text-slate-500" />
    </div>
  );
}

/** `scores`: one row per submitted task. A row opens that task's sheet, whose footer has the full breakdown. */
export function MyScores() {
  const { rec, rows, checks, queues } = useDesk();
  const { openChapter, openCheck, openQueue } = useDeskUi();
  const triaged = queues.filter((q) => q.attempts.length > 0); // triage queues, the capstone and the L1 triage exam with a marked attempt
  const taken = checks.filter((c) => c.bestScore !== null); // knowledge checks and exams with a marked attempt
  const code = (c: { id: string; taskId?: string; n: number }) => taskCode({ taskId: rows[c.id]?.taskId ?? c.taskId, n: c.n });
  const done = (rec?.chapters ?? []).filter((c) => sealed(c.lab));
  const first = rec?.chapters.find((c) => !sealed(c.lab)) ?? rec?.chapters[0];
  return (
    <div data-scores className="flex min-h-full flex-col bg-white">
      {done.length === 0 ? <p className="m-0 p-4 text-[14px] leading-[1.55] text-slate-600">No task submitted yet. Your first score appears here when you submit {first ? code(first) : "a task"}.</p> : (
        <ul className="m-0 list-none divide-y divide-slate-200 p-0">
          {done.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => openChapter(c.id)} title="Open this task's sheet" className="focus-ring flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left text-[14px] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50">
                <span className="w-12 shrink-0 font-mono text-[13px] text-slate-500">{code(c)}</span>
                <span title={c.taskTitle || c.labTitle} className="min-w-0 flex-1 truncate text-slate-900">{c.taskTitle || c.labTitle}</span>
                <span className="shrink-0 tabular-nums text-slate-900">{c.lab.score} / {c.lab.max}</span>
                <span className={`w-[76px] shrink-0 text-right text-[13px] font-medium ${c.lab.passed ? "text-emerald-700" : "text-slate-600"}`}>{c.lab.passed ? "Passed" : "Not passed"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {taken.length > 0 && (
        <>
          <h3 className="m-0 border-y border-slate-200 bg-[var(--sheet)] px-4 py-1.5 text-[12px] font-semibold text-[#586688]">Knowledge checks and exams, best score</h3>
          <ul data-scores-checks className="m-0 list-none divide-y divide-slate-200 p-0">
            {taken.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => openCheck(c.id)} title="Open its attempts and reviews" className="focus-ring flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left text-[14px] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50">
                  <span className="w-12 shrink-0 font-mono text-[13px] text-slate-500">{c.kind === "exam" ? "Exam" : c.id}</span>
                  <span className="min-w-0 flex-1 truncate text-slate-900">{c.title}</span>
                  <span className="shrink-0 tabular-nums text-slate-900">{c.bestScore}%</span>
                  <span className={`w-[76px] shrink-0 text-right text-[13px] font-medium ${c.passed ? "text-emerald-700" : "text-slate-600"}`}>{c.passed ? "Passed" : "Not passed"}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {triaged.length > 0 && (
        <>
          <h3 className="m-0 border-y border-slate-200 bg-[var(--sheet)] px-4 py-1.5 text-[12px] font-semibold text-[#586688]">Alert triage, best attempt</h3>
          <ul data-scores-queues className="m-0 list-none divide-y divide-slate-200 p-0">
            {triaged.map((q) => (
              <li key={q.id}>
                <button type="button" onClick={() => openQueue(q.id)} title="Open its attempts and reviews" className="focus-ring flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left text-[14px] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50">
                  <span className="w-12 shrink-0 font-mono text-[13px] text-slate-500">{q.id}</span>
                  <span className="min-w-0 flex-1 truncate text-slate-900">{q.title}</span>
                  <span className="shrink-0 tabular-nums text-slate-900" title={q.kind === "capstone" ? "Points score" : q.kind === "exam" && q.bestHostile !== null ? "Right on hostile or not" : "Verdicts right"}>{queueBest(q)}%</span>
                  <span className={`w-[76px] shrink-0 text-right text-[13px] font-medium ${q.passed ? "text-emerald-700" : "text-slate-600"}`}>{q.passed ? "Passed" : "Not passed"}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="m-0 mt-auto border-t border-slate-200 px-4 py-2.5 text-[13px]"><a href="/app/submissions" target="_blank" rel="opener" className="focus-ring rounded text-slate-700 underline underline-offset-2">Open My Submissions in a new tab</a></p>
    </div>
  );
}

/** `attackref`: every technique the programme offers in any verdict step. The same list on every task, so it gives no task's answer away. */
export function AttackRef() {
  return (
    <div data-attack-ref className="bg-white p-4">
      <p className={note}>Every technique the programme uses. It is the same list on every task.</p>
      <ul className="m-0 mt-3 list-none divide-y divide-slate-200 border-y border-slate-200 p-0">
        {ATTACK.map((t) => (
          <li key={t.id}>
            <a href={`https://attack.mitre.org/techniques/${t.id.replace(".", "/")}/`} target="_blank" rel="noreferrer" title="Opens attack.mitre.org in a new tab" className="focus-ring flex min-h-9 items-center gap-3 py-1.5 text-[14px] no-underline max-sm:min-h-11 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50">
              <span className="w-[84px] shrink-0 font-mono text-[13px] text-slate-600">{t.id}</span>
              <span className="min-w-0 flex-1 text-slate-900">{t.name}</span>
              <Icon name="arrowUpRight" size={14} className="shrink-0 text-slate-400" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The playbooks of one tier whose task is open, in programme order. */
export function usePlaybooks(tier: string | undefined) {
  const { rec, rows } = useDesk();
  const all = PLAYBOOKS.flatMap((p) => { const c = rec?.chapters.find((x) => x.id === p.chapterId); return c && c.tier === tier ? [{ ...p, code: taskCode({ taskId: rows[c.id]?.taskId ?? c.taskId, n: c.n }), open: (rows[c.id]?.open ?? true) || !!rows[c.id]?.lab.browse }] : []; });
  return { all, open: all.filter((p) => p.open) };
}

/** `playbooks`: the working sections of the chapters reached so far. An entry opens that section of the chapter's own reading. */
export function Playbooks() {
  const { rec } = useDesk();
  const { chapterId, openWin } = useDeskUi();
  const { all, open } = usePlaybooks(rec?.chapters.find((c) => c.id === chapterId)?.tier);
  const wait = all.length - open.length;
  return (
    <div data-playbooks className="flex min-h-full flex-col bg-white">
      <p className={`${note} px-4 pt-3`}>The working section of each chapter you have reached. Each opens that part of the chapter&rsquo;s own reading.</p>
      <ul className="m-0 mt-2 list-none divide-y divide-slate-200 border-y border-slate-200 p-0 empty:hidden">
        {open.map((p) => (
          <li key={p.chapterId}>
            <button type="button" data-playbook={p.chapterId} onClick={() => openWin(`play:${p.chapterId}:${p.section}`)} className="focus-ring flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left text-[14px] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50">
              <span className="w-12 shrink-0 font-mono text-[13px] text-slate-500">{p.code}</span>
              <span className="min-w-0 flex-1 text-slate-900">{p.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {!open.length && <p className="m-0 px-4 py-3 text-[14px] text-slate-600">None yet.</p>}
      {wait > 0 && <p data-later className={`${note} px-4 py-2.5`}>{later(wait, open.length > 0, "opens", "open")} as you reach the tasks they belong to.</p>}
    </div>
  );
}

/** `play:<chapter>:<section>`: one section of another chapter's reading, fetched when asked for. */
export function PlayReading({ id, section }: { id: string; section: string }) {
  const { data, error } = useChapter(id);
  const sec = data?.chapter.read.find((r) => r.h === section);
  if (error) return <p role="alert" className="m-0 p-4 text-[14px] text-slate-700">{error}</p>;
  if (!data) return <p className="m-0 p-4 text-[14px] text-slate-600" aria-busy="true">Opening the reading.</p>;
  if (!sec) return <p className="m-0 p-4 text-[14px] text-slate-600">This section is not in the chapter&rsquo;s reading.</p>;
  return <div className="grid grid-cols-1 bg-white px-5 py-4"><ReadingText read={[sec]} /></div>;
}

/** `guide` or `guide:<section>`: the User Guide beside the work, one section open at a time. */
export function GuideWindow({ at = "desk" }: { at?: string }) {
  const { closeWin } = useDeskUi();
  const [shut, setShut] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector("details[open]")?.scrollIntoView({ block: "start" }); }, []);
  return (
    <div ref={ref} data-guide-win className="flex min-h-full flex-col bg-white">
      <div className="divide-y divide-slate-200">
        {/* One open at a time is the browser's own: <details> that share a name. */}
        {SECTIONS.map((s) => (
          <details key={s.id} name="desk-guide" data-guide-sec={s.id} open={s.id === at} className="group scroll-mt-0">
            <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 text-[14px] font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
              <Icon name="chevronRight" size={14} className="shrink-0 text-slate-500 transition-transform duration-150 group-open:rotate-90" />{s.title}
            </summary>
            <div className="desk-reading px-4 pb-4 pl-10 text-[14px] leading-[1.65] text-slate-700 max-sm:pl-4"><Md md={s.md} /></div>
          </details>
        ))}
      </div>
      <p className="m-0 mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-slate-200 px-4 py-2.5 text-[13px]">
        <a href="/app/guide" target="_blank" rel="opener" className="focus-ring rounded text-slate-700 underline underline-offset-2">Open the full guide in a new tab</a>
        {/* desk-intro.tsx listens for this; the guide gets out of the tour's way first. */}
        <button type="button" data-tour-again onClick={() => {
          // The tour is of the task page and waits while a step is open, so say so instead of doing nothing.
          if (document.querySelector("[data-desk-modal]")?.getClientRects().length) { setShut(true); return; }
          closeWin("guide"); closeWin(`guide:${at}`); window.dispatchEvent(new Event("desk:tour"));
        }} className="focus-ring rounded text-slate-700 underline underline-offset-2 max-sm:min-h-11">Show the tour again</button>
        {shut && <span role="status" className="order-first basis-full text-slate-600">The tour is of the task page. Close the step, then press this again.</span>}
      </p>
    </div>
  );
}
