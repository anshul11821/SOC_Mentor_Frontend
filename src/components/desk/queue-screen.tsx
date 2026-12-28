"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CountUp } from "@/components/app/count-up";
import { Icon } from "@/components/icon";
import { MachineTag } from "@/components/app/page-bits";
import { AttackStory } from "@/components/charts/attack-story";
import { QueueStrip } from "@/components/charts/queue-strip";
import { OrgBadge } from "@/components/org-badge";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { VERDICTS, VERDICT_MEANS, draftQueue, getQueue, getQueueAttempt, startQueue, submitQueue, type LabSummary, type QAnswer, type Verdict, type QueueAlert, type QueueClient, type QueueCondition, type QueueNote, type QueuePaper, type QueueReview, type QueueReviewAlert, type QueueSend, type QueueSet, type QueueSummary, type WazuhAlert } from "@/lib/soc";
import { PIVOT_LABEL, dayName, dayOf, fieldsOf, hms, hostOf, leaves, pivotsOf, utc, type PivotKind } from "@/lib/alerts";
import { fmtDate } from "@/lib/record";
import type { Ticket, Tickets } from "@/lib/tickets";
import { CaseFile, Fact, StageBand } from "./case-file";
import { useDesk } from "./desk-context";
import depth from "./desk-depth.module.css";
import { QueueTools, TicketRecord } from "./queue-tools";

/*
 * An alert triage queue in the sheet's place: TQ1 and TQ2 (graded practice), CAP (the capstone, three days with a
 * handover note each) and L1 (the timed triage exam). Rules and payloads: docs/range/QUEUE_SPEC.md, docs/API.md
 * "Triage queues". Three views, as check-screen.tsx: the rules and the attempts, the queue, the review.
 * The alerts are AI-written training data, stored (nothing is generated when a learner triages). The server marks
 * against an answer key: no word here may suggest a person or a model marks it. No result changes a task mark. The
 * practice queues gate nothing; the SOC 101 certificate needs CAP and L1 passed (QUEUE_SPEC.md J, rules of 22 Dec 2026).
 * The rules, the days between and the result open with the desk's band (DESK_DEPTH.md); the working screen has none.
 * Colours (APP_PATTERN.md section 8): cobalt is the action or your pick, green is right or passed, amber is marks
 * lost, red is not passed: on an attempt's own result, and in the list of them once none is left. A level is a number on a chip and never a row colour: it is not the verdict.
 * The server keeps the draft (POST …/draft), so nothing of a sitting lives in the browser's storage.
 * An open attempt has four tabs (queue-tools.tsx): the SIEM, the tickets, the lookup, and the queue view, which is
 * `Triage` below. A decision made in a ticket and one made here are the same `answers`.
 */

/** `#TQ1`, `#TQ2`, `#CAP` or `#L1` in the desk's address, else null. */
export const parseQueueLink = (hash: string) => hash.match(/^#?(TQ[12]|CAP|L1)$/)?.[1] ?? null;

/** The figure a queue is judged on: the points score on the capstone, the share right on hostile or not on the exam (verdict accuracy for a sitting marked before 22 Dec 2026), verdict accuracy on practice. */
export const queueBest = (q: QueueSummary) => (q.kind === "capstone" ? q.bestScore : q.kind === "exam" ? q.bestHostile ?? q.bestAccuracy : q.bestAccuracy);
const sittings = (n: number, q: QueueSummary) => `${n} ${q.kind === "exam" ? (n === 1 ? "sitting" : "sittings") : n === 1 ? "attempt" : "attempts"}`;
/** Where a queue stands, in the words the rail, the week's page and My Submissions all use. Red only when it is not passed and nothing is left to try. */
export function queueState(q: QueueSummary): { label: string; tone: "mute" | "steel" | "green" | "amber" | "rose"; locked: boolean } {
  const best = queueBest(q);
  if (!q.open) return { label: q.whyClosed ?? "Not open yet", tone: "mute", locked: true };
  if (q.live) return { label: q.kind === "capstone" ? `Day ${q.live.part} of ${q.parts} in progress` : q.kind === "exam" ? "Sitting in progress" : "In progress", tone: "steel", locked: false };
  if (q.passed) return { label: `Passed, best ${best}%`, tone: "green", locked: false };
  if (best !== null) return q.attemptsLeft === 0 ? { label: `Not passed, best ${best}%`, tone: "rose", locked: false } : { label: `Best ${best}%${q.attemptsLeft === null ? ", not passed yet" : `, ${sittings(q.attemptsLeft, q)} left`}`, tone: "amber", locked: false };
  return { label: "Not started", tone: "mute", locked: false };
}
/** A queue drawn with the tasks' own round mark (week-panel.tsx `Mark`): empty, a ring filled to the best figure, a green tick, or a red cross once no attempt is left. */
export const queueLab = (q: QueueSummary): LabSummary => {
  const over = !q.passed && q.attemptsLeft === 0 && !q.live && queueBest(q) !== null;
  const done = q.passed || over ? 100 : q.live || q.attemptsUsed ? Math.max(6, queueBest(q) ?? 0) : 0;
  return { steps: 100, done, score: 0, max: 100, complete: !!q.passed || over, autofail: false, passed: !!q.passed, passMark: 85, submitted: !!q.passed || over };
};
/** "20 alerts, pass at 85% of verdicts right, no time limit": the facts line of a queue's row. */
export const queueFacts = (q: QueueSummary) =>
  q.kind === "exam" ? `${q.alerts} alerts, ${q.minutes} minutes, ${q.attemptsAllowed} sittings`
    : q.kind === "capstone" ? `${q.alerts} alerts over ${q.parts} days, pass at 80% with no high-severity true positive missed, ${q.attemptsAllowed} attempts`
      : `${q.alerts} alerts, pass at 85% of verdicts right, no time limit`;
export const queueGlyph = (q: QueueSummary) => (q.kind === "practice" ? "list" : "clipboard");
/** "Triage queue 1" where there is no room for the client's name. */
export const queueShort = (q: QueueSummary) => (q.kind === "practice" ? `Triage queue ${q.id.slice(2)}` : q.kind === "capstone" ? "Capstone shift" : q.title);

/** The four priorities as the answer keys were written to them (QUEUE_SPEC.md H4). Platform-written; logged in WRITTEN.md. */
export const PRIORITY_MEANS: Record<string, string> = {
  P1: "Hostile, and succeeding now on something important.",
  P2: "Hostile and credible, but contained, early, or on a lesser system.",
  P3: "Needs a look within the shift.",
  P4: "Close, no action.",
};
// ponytail: the cause labels are also in every paper (`paper.causes`, backend queues.CAUSES), and the paper's win when
// there is one. A review carries none, so the ten are repeated here; serve them with the review if the list ever moves.
const CAUSES: [string, string][] = [
  ["hostile", "Hostile activity"], ["authorised_change", "Authorised admin, change or patch-window work"], ["scanner", "The approved vulnerability scanner"],
  ["service_password", "A service account with an expired or rotated password"], ["travel_vpn", "A known user travelling or on the VPN"],
  ["duplicate", "A duplicate of another alert, raised by a second sensor"], ["noisy_rule", "A known noisy rule firing on normal activity"],
  ["broken_rule", "A broken rule that fires on everything"], ["user_error", "An ordinary user mistake"], ["business_normal", "Normal business activity for this client"],
];
/** The one cause that goes with Indeterminate. Only a fresh practice set offers the pair (backend queues.UNSETTLED), so it is not among the ten. */
const UNSETTLED: [string, string] = ["unsettled", "Nothing on this screen settles it: escalate"];
/** As VERDICT_MEANS, but a practice queue is untimed: "in the time allowed" would not be true here. */
export const meansOf = (k: Verdict) => (k === "IND" ? "Nothing on this screen settles it: someone else has the missing fact." : VERDICT_MEANS[k]);
const verdictName = (v: string | null) => VERDICTS.find(([k]) => k === v)?.[1] ?? "Not decided";
const causeName = (c: string | null, list = [...CAUSES, UNSETTLED]) => list.find(([k]) => k === c)?.[1] ?? "Not decided";

const clock = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`);
const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

interface Entry { ref: string; alert: WazuhAlert; set: QueueSet; review?: QueueReviewAlert }
type RowMark = "empty" | "half" | "full" | "right" | "wrong";
type Pane = "list" | "alert" | "note";

const chip = "rounded px-1.5 py-0.5 font-mono text-[12px] font-medium leading-none bg-[#e1e9fc] text-sky-800";
const focusLabel = "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent)]";
const PAD = "px-4 @[640px]:px-6"; // the week page's own, so the band and what is under it line up
const sideLabel = "m-0 text-[12px] font-semibold text-[#586688]";
// Tailwind reads class names as written, so the two long prefixes are spelt out wherever they are used: `@[1040px]:` is the
// wide desk (three columns) and `pb-[calc(128px+env(safe-area-inset-bottom,0px))]` is the room for the desk's floating toolbar under a column's last line.

/** The level as Wazuh gives it: a mono number on a chip. 12 and up in amber ink, otherwise neutral. Never a verdict. */
export function Level({ n }: { n: number }) {
  return <span title={`Rule level ${n} of 15, as the rule's author set it. It is not the verdict.`} className={`inline-grid h-[18px] min-w-[26px] place-items-center rounded px-1 font-mono text-[12px] font-semibold leading-none tabular-nums ${n >= 12 ? "bg-amber-100 text-amber-900 shadow-[inset_0_0_0_1px_#fcd34d]" : "bg-slate-100 text-slate-700 shadow-[inset_0_0_0_1px_#cbd5e1]"}`}><span className="sr-only">level </span>{n}</span>;
}
/** A row's leading mark. Working: empty, half (one or two decisions), full cobalt (all three). Reviewed: green tick (verdict right) or amber. */
function Dot({ m }: { m: RowMark }) {
  if (m === "right" || m === "wrong") return <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-white ${m === "right" ? "bg-emerald-600" : "bg-amber-500"}`}><Icon name={m === "right" ? "check" : "minus"} size={10} strokeWidth={3.5} /><span className="sr-only">{m === "right" ? "verdict right" : "verdict not right"}</span></span>;
  return <span className={`relative block h-3.5 w-3.5 shrink-0 overflow-hidden rounded-full border-[1.5px] ${m === "empty" ? "border-[#aab7d6] bg-white" : "border-[var(--accent)] bg-white"}`}><span className={`absolute inset-y-0 left-0 bg-[var(--accent)] ${m === "full" ? "w-full" : m === "half" ? "w-1/2" : "w-0"}`} /><span className="sr-only">{m === "full" ? "decided" : m === "half" ? "partly decided" : "not decided"}</span></span>;
}

/** What the client's own systems say was planned, beside the alert it may or may not explain. Fresh practice sets only. */
export function ClientRecords({ r, id }: { r: NonNullable<QueueClient["records"]>; id: string }) {
  const lists: [string, { id: string; when: string; who: string; what?: string }[]][] = [
    ["Change calendar (UTC)", r.changes.map((x) => ({ id: x.ref, when: x.windowUtc, who: x.who, what: x.what }))],
    ["Travel notices", r.travel.map((x) => ({ id: x.ref, when: x.dates, who: x.who, what: x.where }))],
    ["Service accounts", r.serviceAccounts.map((x) => ({ id: x.name, when: "", who: x.runs, what: `From ${x.from}` }))],
    ["Approved scanners", r.scanners.map((x) => ({ id: x.name, when: x.address, who: x.schedule }))],
  ];
  return (
    <section data-q-records aria-labelledby={`${id}-rec`} className="mt-5">
      <h3 id={`${id}-rec`} className="m-0 text-[14px] font-semibold text-slate-900">Client records</h3>
      <p className="m-0 mt-0.5 text-[12px] leading-[1.5] text-slate-600">What the client planned or approved. Compare the time, the host and the person with the alert before you rely on a record.</p>
      <div className="mt-2 grid items-start gap-2 @[1160px]:grid-cols-2">
        {lists.map(([name, rows]) => (
          <details key={name} open className="group/r min-w-0 rounded-lg border border-slate-200 bg-white">
            <summary className="focus-ring flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-[13px] font-medium text-[#0d1526] max-md:min-h-11 [&::-webkit-details-marker]:hidden">
              {name}<span className="font-mono text-[12px] font-normal text-slate-600">{rows.length}</span>
              <Icon name="chevronDown" size={14} className="ml-auto shrink-0 text-[#586688] transition-transform duration-150 group-open/r:rotate-180" />
            </summary>
            <ul className="m-0 list-none border-t border-slate-200 px-3 py-0 text-[12.5px] leading-[1.45] text-slate-700">
              {rows.map((x) => (
                <li key={x.id} className="border-b border-slate-200 py-2 [overflow-wrap:anywhere] last:border-b-0">
                  <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-3 font-mono text-[12px] text-[#0d1526]"><span className="font-semibold">{x.id}</span>{x.when && <span>{x.when}</span>}</p>
                  <p className="m-0 mt-0.5 text-[#0d1526]">{x.who}</p>
                  {x.what && <p className="m-0">{x.what}</p>}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </section>
  );
}

/** The client, folded: the name and what it does are open, the rest is one click each. Only what the build may show (QUEUE_SPEC.md A3). */
/** `bare`: the opener says only what it does, for a page that already shows the badge, name and industry above it. */
export function ClientCard({ c, open = false, bare = false }: { c: QueueClient; open?: boolean; bare?: boolean }) {
  const sum = `focus-ring flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-md px-2 text-[13px] font-medium text-[var(--frame-ink)] max-md:min-h-11 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--frame-hover)] [&::-webkit-details-marker]:hidden`;
  const body = "m-0 grid list-none gap-1.5 px-2 pb-2.5 pt-1 text-[12px] leading-[1.45] text-slate-700";
  const mono = "font-mono text-[12px] text-[#0d1526]";
  const fold = (title: string, n: number | null, kids: React.ReactNode) => (
    <details className="group/f border-t border-[var(--frame-hair)]">
      <summary className={sum}><Icon name="chevronRight" size={13} className="shrink-0 text-[#586688] transition-transform duration-150 group-open/f:rotate-90" />{title}{n !== null && <span className="ml-auto font-mono text-[12px] font-normal tabular-nums text-[#586688]">{n}</span>}</summary>
      {kids}
    </details>
  );
  return (
    <details data-q-client open={open} className="group/c rounded-lg border border-[var(--frame-hair)] bg-white">
      <summary className={`${sum} !min-h-12 !px-2.5 py-2`}>
        {bare ? <span className="min-w-0 flex-1 text-[13px] font-semibold">Open the client card</span> : <>
          <OrgBadge name={c.name} size={24} />
          <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold leading-tight">{c.name}</span><span className="block truncate text-[12px] font-normal leading-tight text-[#586688]">Client card: {c.industry}</span></span></>}
        <Icon name="chevronDown" size={14} className="shrink-0 text-[#586688] transition-transform duration-150 group-open/c:rotate-180" />
      </summary>
      <p className="m-0 border-t border-[var(--frame-hair)] px-2.5 py-2 text-[12px] leading-[1.5] text-slate-700">{c.about}</p>
      {fold("Sites and hours (UTC)", c.sites.length, <ul className={body}>{c.sites.map((s) => <li key={s.code}><span className="font-medium text-[#0d1526]">{s.site}</span> <span className={mono}>{s.code}</span>, {s.role.toLowerCase()}<br />Office hours <span className={mono}>{s.officeHoursUtc}</span> UTC (local is UTC{s.utcOffset})</li>)}</ul>)}
      {fold("Network plan", c.sites.length, <ul className={body}>{c.sites.map((s) => <li key={s.code} className="grid grid-cols-[34px_minmax(0,1fr)] gap-x-2"><span className={mono}>{s.code}</span><span className={`${mono} break-words`}>{s.network}</span></li>)}</ul>)}
      {fold("Domains", 2, <dl className={body}><div><dt className="inline text-slate-500">Internal </dt><dd className={`m-0 inline break-all ${mono}`}>{c.domains.internal}</dd></div><div><dt className="inline text-slate-500">Public </dt><dd className={`m-0 inline break-all ${mono}`}>{c.domains.public}</dd></div></dl>)}
      {fold("Agents", c.agents.length, <ul className={body}>{c.agents.map((a) => <li key={a.id}><span className={mono}>{a.id} {a.name}</span> <span className={`${mono} text-slate-600`}>{a.ip}</span><br />{a.what}</li>)}</ul>)}
      {fold("Devices", c.devices.length, <ul className={body}>{c.devices.map((d) => <li key={d.host + d.ip}><span className={mono}>{d.host}</span> <span className={`${mono} text-slate-600`}>{d.ip}</span><br />{d.role}{d.product ? `, ${d.product}` : ""}</li>)}</ul>)}
      {fold("Systems, data and rules", null, (
        <dl className={body}>
          {([["On site", c.systemsOnSite], ["In the cloud", c.systemsCloud], ["Data it holds", c.data], ["Regulator", c.regulator], ["Regulator's rules", c.regulatorRules], ["Standards", c.standards]] as const).map(([k, v]) => <div key={k}><dt className="font-medium text-[#0d1526]">{k}</dt><dd className="m-0">{v}</dd></div>)}
        </dl>
      ))}
    </details>
  );
}

/**
 * The analyst's three columns, shared by a sitting and a review: the alert list, the alert in view with its evidence
 * and its related alerts, and a side column the caller fills (the decisions, or the key beside your answer).
 * Under 1040px of sheet it is one column and three states: the list, an alert, the handover note.
 */
function Triage({ id, sets, markOf, side, noteSide, listHead, noteLabel, foot }: {
  id: string; sets: QueueSet<QueueAlert | QueueReviewAlert>[]; markOf: (ref: string) => RowMark;
  side: (e: Entry, go: { prev?: () => void; next?: () => void; open: (ref: string) => void; note?: () => void }) => React.ReactNode;
  /** The handover note, in the side column's place. */
  noteSide?: (go: { open: (ref: string) => void; back: () => void }) => React.ReactNode; noteLabel?: string;
  listHead?: React.ReactNode;
  /** Under the list on a narrow desk only (the wide desk has it in the side column). */
  foot?: (go: { open: (ref: string) => void; note?: () => void }) => React.ReactNode;
}) {
  const all = useMemo<Entry[]>(() => sets.flatMap((s) => s.alerts.map((a) => ({ ref: a.ref, alert: a.alert, set: s as QueueSet, review: "key" in a ? a : undefined }))), [sets]);
  const index = useMemo(() => { const m = new Map<string, string[]>(); for (const e of all) for (const k of pivotsOf(e.alert)) m.set(k, [...(m.get(k) ?? []), e.ref]); return m; }, [all]);
  const [cur, setCur] = useState(all[0].ref);
  const [pane, setPane] = useState<Pane>("list");
  const [filter, setFilter] = useState<"all" | "open" | string>("all"); // a "host:<name>" pivot key filters to that host
  const [tab, setTab] = useState<"fields" | "raw" | "json">("fields");
  const [pivot, setPivot] = useState<string | null>(null);
  // The layout root is found by attribute, not a ref: these run in handlers handed to render props.
  const root = () => document.querySelector<HTMLElement>("[data-q-root]");
  const e = all.find((x) => x.ref === cur) ?? all[0];
  const mine = pivotsOf(e.alert);
  const hostKey = mine.find((k) => k.startsWith("host:"));
  const shown = filter === "all" ? all : filter === "open" ? all.filter((x) => { const m = markOf(x.ref); return m === "empty" || m === "half" || x.ref === cur; }) : all.filter((x) => index.get(filter)?.includes(x.ref));
  const at = shown.findIndex((x) => x.ref === cur);
  const multiDay = new Set(all.map((x) => dayOf(x.alert.timestamp))).size > 1;

  // The timeline's joined dots: the user the alert in view shares with the most others, else such an address. Never a host: "This host" is that.
  const link = (() => {
    const shared = mine.filter((k) => !k.startsWith("host:")).map((k) => ({ what: k, refs: index.get(k) ?? [] })).filter((s) => s.refs.length > 1);
    return shared.sort((p, q) => Number(q.what.startsWith("user:")) - Number(p.what.startsWith("user:")) || q.refs.length - p.refs.length)[0] ?? null;
  })();
  const dots = useMemo(() => all.map((x) => ({ ref: x.ref, at: (Date.parse(utc(x.alert.timestamp) ?? "") || 0) / 1000, level: x.alert.rule.level, title: x.alert.rule.description })), [all]);

  const toTop = () => root()?.closest("main")?.scrollTo(0, 0);
  const open = (ref: string, show = true) => {
    setCur(ref);
    if (!shown.some((x) => x.ref === ref)) setFilter("all");
    if (show) { setPane("alert"); if ((root()?.clientWidth ?? 0) < 1040) toTop(); }
    requestAnimationFrame(() => document.getElementById(`${id}-row-${ref}`)?.scrollIntoView({ block: "nearest" }));
  };
  /** A dot on the timeline: beside the list the alert opens; on a narrow desk it is marked in the list and the page stays where it is. */
  const pick = (ref: string) => { if ((root()?.clientWidth ?? 0) >= 1040) open(ref); else { setCur(ref); if (!shown.some((x) => x.ref === ref)) setFilter("all"); } };
  const step = (d: number) => { const n = shown[at + d]; if (n) open(n.ref, pane !== "list"); };
  const go = { prev: at > 0 ? () => step(-1) : undefined, next: at >= 0 && at < shown.length - 1 ? () => step(1) : undefined, open: (ref: string) => open(ref), note: noteSide ? () => { setPane("note"); toTop(); } : undefined };
  const onKey = (ev: React.KeyboardEvent) => {
    const k = ev.key;
    if (k === "j" || k === "ArrowDown") { ev.preventDefault(); step(1); }
    else if (k === "k" || k === "ArrowUp") { ev.preventDefault(); step(-1); }
    else if (k === "Home" && shown[0]) { ev.preventDefault(); open(shown[0].ref, false); }
    else if (k === "End" && shown.length) { ev.preventDefault(); open(shown[shown.length - 1].ref, false); }
    else if (k === "Enter") { ev.preventDefault(); open(cur); document.getElementById(`${id}-detail`)?.focus({ preventScroll: true }); }
  };

  const a = e.alert;
  const rows = fieldsOf(a);
  const tabs = [["fields", `Fields, ${rows.length}`], ["raw", "Raw log"], ["json", "JSON"]] as const;
  const pivots = (["host", "user", "address"] as PivotKind[]).flatMap((kind) => mine.filter((k) => k.startsWith(`${kind}:`)).map((k) => ({ k, kind, value: k.slice(kind.length + 1), others: (index.get(k) ?? []).filter((r) => r !== e.ref) })));
  const openPivot = pivots.find((p) => p.k === pivot && p.others.length > 0);
  const seg = (on: boolean) => `focus-ring h-7 rounded px-2 text-[12px] font-medium transition-colors duration-150 max-md:h-9 ${on ? "bg-white text-[var(--frame-ink)] shadow-[inset_0_0_0_1px_#9db6f3]" : `text-[var(--frame-dim)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--frame-hover)]`}`;
  const meta = "text-[12px] text-slate-500";

  return (
    // The three columns are `relative`: the words for a screen reader in them are placed absolutely, and would otherwise lengthen the page.
    // `data-q-pane`: on a narrow desk an alert or a note has the page to itself, and a review hides its result by this mark.
    <div data-q-root data-q-pane={pane === "list" ? undefined : pane} className="flex flex-col @[1040px]:h-full">
      {pane !== "list" && (
        <div className="sticky top-[var(--q-bar,0px)] z-10 flex items-center gap-2 border-b border-[var(--frame-hair)] bg-[var(--sheet)] px-2 py-1.5 @[1040px]:hidden">
          <button type="button" data-q-back onClick={() => { setPane("list"); toTop(); }} className="desk-btn desk-btn-secondary focus-ring !h-9 !px-2.5"><Icon name="arrowLeft" size={14} />Alerts</button>
          <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--frame-dim)]">{pane === "note" ? noteLabel : <><span className="font-mono font-medium text-[var(--frame-ink)]">{e.ref}</span>, {at + 1} of {shown.length}</>}</span>
        </div>
      )}

      <div data-q-work className="flex min-w-0 flex-col @[1040px]:min-h-0 @[1040px]:flex-1">
      <div className={pane === "list" ? "" : "hidden @[1040px]:block"}>
        <QueueStrip dots={dots.map((d) => ({ ...d, done: !!e.review || markOf(d.ref) === "full" }))} cur={cur} link={link} sitting={!e.review} onPick={pick} onOpen={(ref) => open(ref)} />
      </div>
      <div className={`min-w-0 @[1040px]:grid @[1040px]:min-h-0 @[1040px]:flex-1 @[1040px]:grid-cols-[420px_minmax(0,1fr)_264px]`}>
        {/* ── The alert list ── */}
        <section aria-label="Alerts" className={`${pane === "list" ? "flex" : "hidden @[1040px]:flex"} min-h-0 min-w-0 flex-col border-[var(--frame-hair)] bg-[var(--sheet)] pb-[calc(128px+env(safe-area-inset-bottom,0px))] @[1040px]:border-r @[1040px]:pb-0`}>
          <div className={`@[1040px]:hidden`}>{listHead}</div>
          <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[var(--frame-hair)] px-2 py-1.5">
            <span className="sr-only" id={`${id}-filter`}>Show</span>
            <div role="group" aria-labelledby={`${id}-filter`} className="flex flex-wrap items-center gap-1">
              <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")} className={seg(filter === "all")}>All {all.length}</button>
              {!e.review && <button type="button" data-q-filter="open" aria-pressed={filter === "open"} onClick={() => setFilter("open")} className={seg(filter === "open")}>Undecided {all.filter((x) => markOf(x.ref) !== "full").length}</button>}
              {hostKey && <button type="button" data-q-filter="host" aria-pressed={filter.startsWith("host:")} onClick={() => setFilter(filter.startsWith("host:") ? "all" : hostKey)} title="Only the alerts from the host of the alert in view" className={seg(filter.startsWith("host:"))}>{filter.startsWith("host:") ? `Host ${filter.slice(5)}` : "This host"}</button>}
            </div>
            <span className={`ml-auto hidden text-[12px] text-[#586688] @[1040px]:inline`} title="With the list in focus: j or the down arrow for the next alert, k or the up arrow for the one before">j / k to move</span>
          </div>
          <div role="listbox" tabIndex={0} aria-label={`Alerts, ${shown.length} shown, in the order they fired`} aria-activedescendant={`${id}-row-${cur}`} onKeyDown={onKey} data-q-list
            className={`desk-scroll focus-ring relative min-h-0 flex-1 [outline-offset:-2px] @[1040px]:overflow-y-auto @[1040px]:pb-[calc(128px+env(safe-area-inset-bottom,0px))]`}>
            {shown.length === 0 && <p className="m-0 px-3 py-4 text-[13px] text-slate-600">Every alert has its three decisions. Choose All to look again.</p>}
            {shown.map((x, i) => {
              const al = x.alert, here = x.ref === cur, prev = shown[i - 1];
              const newSet = sets.length > 1 && prev?.set.id !== x.set.id;
              const newDay = multiDay && (newSet || !prev || dayOf(prev.alert.timestamp) !== dayOf(al.timestamp));
              return (
                <div key={x.ref} role="presentation">
                  {newSet && <p role="presentation" className="m-0 flex items-center gap-2 border-b border-[var(--frame-hair)] bg-[#e9effd] px-3 py-1.5 text-[12px] font-semibold text-[var(--frame-ink)]"><OrgBadge name={x.set.client.name} size={16} />{x.set.client.name}<span className="ml-auto font-mono font-normal tabular-nums text-[#586688]">{x.set.alerts.length} alerts</span></p>}
                  {newDay && <p role="presentation" className="m-0 border-b border-[var(--frame-hair)] px-3 py-1 text-[12px] font-medium text-[#586688]">{dayName(dayOf(al.timestamp))}, UTC</p>}
                  <div role="option" id={`${id}-row-${x.ref}`} data-q-row={x.ref} aria-selected={here} onClick={() => open(x.ref)} title={al.rule.description}
                    className={`grid cursor-pointer select-none grid-cols-[16px_minmax(0,1fr)] items-start gap-x-2.5 border-b border-[var(--frame-hair)] px-3 py-2 @[1040px]:py-1.5 ${here ? "bg-white shadow-[inset_3px_0_0_var(--accent)]" : `[@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--frame-hover)]`}`}>
                    <span className="pt-[3px]"><Dot m={markOf(x.ref)} /></span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-[12px] leading-[18px]">
                        <span className={`font-mono font-semibold ${here ? "text-sky-800" : "text-[var(--frame-ink)]"}`}>{x.ref}</span>
                        <span className="font-mono tabular-nums text-[var(--frame-dim)]">{hms(al.timestamp)}</span>
                        <span className={`hidden items-center gap-2 @[1040px]:flex`}><Level n={al.rule.level} /><span className="font-mono text-[#586688]">{al.rule.id}</span></span>
                        <span className={`ml-auto hidden min-w-0 truncate font-mono text-[#586688] @[1040px]:block`}>{al.agent?.name}</span>
                      </span>
                      <span className={`mt-0.5 block truncate text-[13px] leading-[1.4] ${here ? "font-medium text-[#0d1526]" : "text-slate-800"}`}>{al.rule.description}</span>
                      <span className={`mt-1 flex items-center gap-2 text-[12px] max-sm:pr-12 @[1040px]:hidden`}><Level n={al.rule.level} /><span className="font-mono text-[#586688]">rule {al.rule.id}</span><span className="ml-auto min-w-0 truncate font-mono text-[#586688]">{al.agent?.name}</span></span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          {foot && <div className="@[1040px]:hidden">{foot(go)}</div>}
        </section>

        {/* ── The alert in view ── */}
        <section id={`${id}-detail`} tabIndex={-1} aria-label={`Alert ${e.ref}`} data-q-detail={e.ref} className={`${pane === "alert" ? "" : `hidden @[1040px]:block`} desk-scroll relative min-w-0 px-4 pt-4 outline-none @[1040px]:overflow-y-auto @[1040px]:px-5 @[1040px]:pb-[calc(128px+env(safe-area-inset-bottom,0px))]`}>
          <header>
            <p className="m-0 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-slate-600">
              <span className={chip}>{e.ref}</span><Level n={a.rule.level} /><span>Rule <span className="font-mono text-[#0d1526]">{a.rule.id}</span></span>
              {sets.length > 1 && <span className="flex items-center gap-1.5"><OrgBadge name={e.set.client.name} size={16} />{e.set.client.name}</span>}
            </p>
            <h2 className="m-0 mt-1.5 text-[17px] font-semibold leading-[1.35] tracking-[-0.01em] text-[#0d1526] [overflow-wrap:anywhere] [text-wrap:pretty]">{a.rule.description}</h2>
            <dl className="m-0 mt-2.5 grid grid-cols-[84px_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px] leading-[1.45] sm:grid-cols-[84px_minmax(0,1fr)_84px_minmax(0,1fr)]">
              <dt className={meta}>Time</dt><dd className="m-0 font-mono text-[12.5px] text-[#0d1526]">{utc(a.timestamp)?.replace("T", " ").replace(/\.\d+Z$/, "") ?? a.timestamp} UTC</dd>
              <dt className={meta}>Agent</dt><dd className="m-0 font-mono text-[12.5px] text-[#0d1526] [overflow-wrap:anywhere]">{a.agent?.name ?? "none"}{a.agent?.id ? ` (${a.agent.id})` : ""}{a.agent?.ip ? ` ${a.agent.ip}` : ""}</dd>
              <dt className={meta}>Location</dt><dd className="m-0 font-mono text-[12.5px] text-[#0d1526] [overflow-wrap:anywhere]">{a.location ?? "not given"}</dd>
              <dt className={meta}>Decoder</dt><dd className="m-0 font-mono text-[12.5px] text-[#0d1526] [overflow-wrap:anywhere]">{a.decoder?.name ?? "not given"}</dd>
              {!!a.rule.mitre?.id?.length && <><dt className={meta}>ATT&amp;CK</dt><dd className="m-0 font-mono text-[12.5px] text-[#0d1526]" title="The technique the rule's author tagged it with. A tag is not a finding.">{a.rule.mitre.id.join(", ")}</dd></>}
            </dl>
          </header>

          <div className="desk-console mt-3.5 overflow-hidden rounded-lg">
            <div role="tablist" aria-label="Evidence" className="flex border-b border-[var(--stage-hair)] px-1.5">
              {tabs.map(([k, name]) => (
                <button key={k} type="button" role="tab" id={`${id}-tab-${k}`} data-q-tab={k} aria-selected={tab === k} aria-controls={`${id}-tabpanel`} tabIndex={tab === k ? 0 : -1} onClick={() => setTab(k)}
                  onKeyDown={(ev) => { const d = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0; if (d) { const n = tabs[(tabs.findIndex(([t]) => t === k) + d + 3) % 3][0]; setTab(n); document.getElementById(`${id}-tab-${n}`)?.focus(); } }}
                  className={`focus-ring-stage -mb-px h-10 border-b-2 px-3 text-[13px] font-medium transition-colors duration-150 max-md:h-11 ${tab === k ? "border-[#9db6f3] text-white" : "border-transparent text-[var(--stage-muted)] hover:text-[var(--stage-text)]"}`}>{name}</button>
              ))}
            </div>
            <div role="tabpanel" id={`${id}-tabpanel`} aria-labelledby={`${id}-tab-${tab}`} tabIndex={0} className="focus-ring-stage max-h-[440px] overflow-auto [outline-offset:-2px]">
              {tab === "fields" && (rows.length === 0 ? <p className="m-0 px-3.5 py-3 text-[13px] text-[var(--stage-muted)]">This alert has no decoded fields. Read the raw log.</p> : (
                <table className="w-full border-collapse text-left font-mono text-[12.5px] leading-[1.5]">
                  <thead className="sr-only"><tr><th>Field</th><th>Value</th></tr></thead>
                  <tbody>{rows.map(([k, v]) => <tr key={k} className="border-b border-[var(--stage-hair)] last:border-b-0"><th scope="row" className="w-[42%] max-w-[280px] px-3.5 py-1 align-top font-mono text-[12.5px] font-normal text-[var(--stage-muted)] [overflow-wrap:anywhere]">{k.split(".").map((part, i) => <span key={i}>{i > 0 && <>.<wbr /></>}{part}</span>)}</th><td className="px-3.5 py-1 align-top font-mono text-[12.5px] text-[var(--stage-text)] [overflow-wrap:anywhere]">{v}</td></tr>)}</tbody>
                </table>
              ))}
              {tab === "raw" && (a.full_log ? (
                <div className="px-3.5 py-3">
                  <pre className="m-0 whitespace-pre font-mono text-[12.5px] leading-[1.6] text-[var(--stage-text)]">{a.full_log}</pre>
                  {a.previous_output && <><p className="m-0 mb-1 mt-3 text-[12px] font-sans text-[var(--stage-muted)]">previous_output: the events before it that the rule counted</p><pre className="m-0 whitespace-pre font-mono text-[12.5px] leading-[1.6] text-[var(--stage-dim)]">{a.previous_output}</pre></>}
                </div>
              ) : <p className="m-0 px-3.5 py-3 text-[13px] leading-[1.5] text-[var(--stage-muted)]">No raw log: Windows event channel alerts carry fields only.</p>)}
              {tab === "json" && <pre className="m-0 whitespace-pre px-3.5 py-3 font-mono text-[12px] leading-[1.55] text-[var(--stage-text)]">{JSON.stringify(a, null, 2)}</pre>}
            </div>
          </div>

          <section data-q-related aria-labelledby={`${id}-rel`} className="mt-4">
            <h3 id={`${id}-rel`} className="m-0 text-[14px] font-semibold text-slate-900">Related alerts</h3>
            <p className="m-0 mt-0.5 text-[12px] leading-[1.5] text-slate-600">Other alerts in this queue from the same host, user or address. What happened before and after is how a false positive is proved.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {pivots.length === 0 && <span className="text-[13px] text-slate-600">This alert names no host, user or address to follow.</span>}
              {pivots.map((p) => p.others.length ? (
                <button key={p.k} type="button" data-q-pivot={p.k} aria-pressed={pivot === p.k} onClick={() => setPivot(pivot === p.k ? null : p.k)} title={`${PIVOT_LABEL[p.kind]}: ${p.others.length} other ${p.others.length === 1 ? "alert" : "alerts"}`}
                  className={`focus-ring inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-md px-2 text-[12px] transition-colors duration-150 max-md:min-h-11 ${pivot === p.k ? "bg-[#e9effd] text-[#0d1526] shadow-[inset_0_0_0_1px_var(--accent)]" : `bg-white text-slate-700 shadow-[inset_0_0_0_1px_#cbd5e1] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50`}`}>
                  <span className="text-slate-500">{PIVOT_LABEL[p.kind]}</span><span className="min-w-0 truncate font-mono font-medium text-[#0d1526]">{p.value}</span><span className="whitespace-nowrap font-mono tabular-nums text-sky-800">· {p.others.length} more</span>
                </button>
              ) : (
                <span key={p.k} title="No other alert in this queue shares it" className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-md border border-dashed border-slate-300 px-2 text-[12px] text-slate-500"><span>{PIVOT_LABEL[p.kind]}</span><span className="min-w-0 truncate font-mono">{p.value}</span><span>· only this one</span></span>
              ))}
            </div>
            {openPivot && (
              <ul data-q-related-list className="m-0 mt-2 list-none overflow-hidden rounded-lg border border-slate-200 p-0">
                {openPivot.others.map((r) => { const o = all.find((x) => x.ref === r)!; const before = o.alert.timestamp < a.timestamp; return (
                  <li key={r} className="border-b border-slate-200 last:border-b-0">
                    <button type="button" data-q-jump={r} onClick={() => open(r)} className={`focus-ring grid w-full grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-2.5 bg-white px-3 py-2 text-left [outline-offset:-2px] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#f5f7fc]`}>
                      <Dot m={markOf(r)} />
                      <span className="min-w-0"><span className="flex items-center gap-2 text-[12px]"><span className="font-mono font-semibold text-sky-800">{r}</span><span className="font-mono tabular-nums text-slate-600">{hms(o.alert.timestamp)}</span><Level n={o.alert.rule.level} /><span className="font-mono text-slate-500">{o.alert.rule.id}</span><span className="text-slate-500">{before ? "before this one" : "after this one"}</span></span><span className="mt-0.5 block truncate text-[13px] text-slate-800">{o.alert.rule.description}</span></span>
                      <Icon name="arrowRight" size={14} className="text-sky-700" />
                    </button>
                  </li>
                ); })}
              </ul>
            )}
          </section>
          {e.set.client.records && <ClientRecords r={e.set.client.records} id={id} />}
        </section>

        {/* ── The side column: the decisions (or the key), or the handover note ── */}
        <aside aria-label={pane === "note" ? noteLabel : `Alert ${e.ref}`} id={`${id}-side`} className={`${pane === "list" ? `hidden @[1040px]:block` : ""} desk-scroll relative mt-5 min-w-0 border-t border-[var(--frame-hair)] bg-[var(--sheet)] px-4 pb-[calc(128px+env(safe-area-inset-bottom,0px))] pt-4 @[1040px]:mt-0 @[1040px]:overflow-y-auto @[1040px]:border-l @[1040px]:border-t-0 @[1040px]:px-3.5`}>
          {pane === "note" && noteSide ? noteSide({ open: go.open, back: () => setPane("alert") }) : side(e, go)}
          <div className={`mt-4 hidden @[1040px]:block`}><ClientCard key={e.set.id} c={e.set.client} /></div>
        </aside>
      </div>
      </div>

      {/* A narrow desk: the alert's foot stays in reach. It sits above the desk's toolbar, and on a phone it stops short of the AI mentor's button at the right. */}
      {pane === "alert" && (
        <div data-q-foot className="sticky bottom-[var(--q-dock,64px)] z-10 flex items-center gap-2 border-t border-[var(--frame-hair)] bg-white px-3 py-2 max-md:pr-[88px] @[1040px]:hidden">
          <button type="button" onClick={go.prev} disabled={!go.prev} className="desk-btn desk-btn-secondary focus-ring"><Icon name="chevronLeft" size={14} />Previous</button>
          <button type="button" data-q-decide onClick={() => document.getElementById(`${id}-side`)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })} className="desk-btn desk-btn-primary focus-ring min-w-0 flex-1">{e.review ? "See the key" : "Decide"}</button>
          <button type="button" onClick={go.next} disabled={!go.next} className="desk-btn desk-btn-secondary focus-ring">Next<Icon name="chevronRight" size={14} /></button>
        </div>
      )}
    </div>
  );
}

/** What the learner is told before starting, less what the band above it says (the alerts, the pass rule, the attempts left, the time). Every line is a rule the server holds (backend/app/queues.py). */
function rules(q: QueueSummary, tutor: boolean): [string, React.ReactNode][] {
  const exam = q.kind === "exam", cap = q.kind === "capstone";
  return [
    ["list", cap ? `One shift of ${q.parts} days at one client, ${q.alerts / q.parts} alerts a day, in the order they fired. A day opens when the one before it is submitted. It is a separate shift: nothing from the triage queues carries over.` : exam ? "The alerts come from two clients' queues, in the order they fired. Nothing is shuffled. It is a separate shift: nothing from the triage queues or the capstone carries over." : "The alerts come from one client's queue, in the order they fired. Nothing is shuffled."],
    ["checkSquare", `Each alert asks for three decisions: the verdict, the priority, and what settles it. The verdict is worth 60 of an alert's 100 points, the other two 20 each.${exam ? " On this exam the points make a score that you are shown. They do not decide the pass." : ""}`],
    ...(cap ? [["edit", "Each day ends with a handover note of at least 40 words for the next shift. Name each alert you escalated by its reference, the host or user affected, and what to watch. An AI model marks it against a rubric when one can be reached; the keyword check marks it when not. No person marks it."] as [string, string]] : []),
    ...(exam ? [
      ["clock", "The clock starts with the sitting and does not pause, also when you close the page. At zero the sitting is submitted as it stands. If the page is closed at that moment, it is marked from your last saved decisions and still counts."] as [string, string],
    ] : []),
    ...(tutor ? [["bot", "The AI mentor is off until you submit. Your notes, the glossary and the playbooks stay open on the toolbar."] as [string, string]] : []),
    ["search", `You work the alerts in a SIEM, where you search them and pin what you find to a ticket. Tickets hold your evidence, notes, messages to the client and decisions. Lookup holds the client's own records. If you prefer one screen, Queue view shows each alert with its decisions beside it. A decision is the same one wherever you make it, and only the three decisions are marked.${exam ? " During a sitting no client answers." : ""}`],
    ["alertTriangle", "True positives are seeded far more often here than a real shift would show, on purpose, so that a short queue can be graded. Most alerts are still not attacks."],
    ["sparkle", <>The alerts are AI-written training data, not a real organisation&rsquo;s logs. <MachineTag>AI-written training data</MachineTag></>],
    ...(exam || cap ? [["target", `${exam ? "You are right on hostile or not when you call an alert a true positive exactly when the key does. Choosing benign true positive where the key says false positive, or the other way round, does not count against you there. " : ""}A high-severity true positive is one the key marks P1 or P2.`] as [string, string]] : []),
    ...(q.kind === "practice" ? [["clipboard", "Some sets come with the client's records: planned changes, travel, service accounts and approved scanners. They are in Lookup, and under each alert in Queue view. A record explains an alert only if the time, the host and the person all match."] as [string, React.ReactNode]] : []),
    ["refresh", q.attemptsAllowed === null ? "You can take it as often as you like. A retake may bring a different set of alerts: each client has two, served in turn. Your best is kept." : `Every ${exam ? "sitting" : "attempt"} brings the same alerts. Your best is kept.`],
    ["save", `Your decisions and tickets are saved as you make them, so you can close the page and come back${exam ? ". The clock keeps running." : "."}`],
    ["checkCircle", `Marked against an answer key the moment you submit. ${exam ? "The answers stay hidden until you pass or use your last sitting." : cap ? "You see each day's score at once. The answers for all three days stay hidden until you pass or use your last attempt, because every attempt brings the same alerts." : "You then see the key's answer and its reason for every alert."}`],
    ["chart", exam || cap
      ? `The result shows in My Submissions and does not change your task marks. The SOC 101 certificate needs ${cap ? "the capstone" : "this exam"} passed, as well as every SOC 101 task and ${cap ? "the L1 triage exam" : "the capstone"}. If it is not passed and no ${exam ? "sitting" : "attempt"} is left, that certificate is not issued.`
      : "The result shows in My Submissions. It does not change your task marks or your certificate."],
  ];
}

const WHAT: Record<QueueCondition["key"], string> = { right: "Verdicts right", hostile: "Right on hostile or not", cause: "Right on what settles it", points: "Points", missed: "High-severity true positives missed" };
/** One line of a result: what was needed, what you got, and whether that met it. The figures are the server's own. */
export function conditionText(x: QueueCondition): string {
  const met = x.ok ? "Met." : "Not met.";
  if (x.key === "missed" || !x.of) return `${WHAT[x.key]}: ${x.got}. Needs none. ${met}`;
  // Rounded down, so 79.6% never reads "80%" beside "Not met".
  return `${WHAT[x.key]}: ${x.got.toLocaleString("en-GB")} of ${x.of.toLocaleString("en-GB")} (${Math.floor((100 * x.got) / x.of)}%). Needs ${x.needs}%. ${met}`;
}

/** Your answer beside the key's, one decision a line: a green tick or an amber mark. */
function Compare({ r, causes }: { r: QueueReviewAlert; causes?: [string, string][] }) {
  const line = (label: string, i: 0 | 1 | 2, name: (v: string | null) => string) => {
    const keyed = [r.key.verdict, r.key.priority, r.key.cause][i];
    return (
    <div className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2 border-b border-[var(--frame-hair)] py-2 last:border-b-0">
      <span className={`mt-0.5 grid h-4 w-4 place-items-center rounded-full text-white ${r.right[i] ? "bg-emerald-600" : "bg-amber-500"}`}><Icon name={r.right[i] ? "check" : "minus"} size={10} strokeWidth={3.5} /></span>
      <div className="min-w-0 text-[13px] leading-[1.45]">
        <p className={`m-0 text-[12px] font-semibold ${r.right[i] ? "text-emerald-700" : "text-amber-800"}`}>{label}: {r.right[i] ? "right" : r.answer[i] === null ? "not decided" : "not right"}, {r.right[i] ? (i === 0 ? 60 : 20) : 0} of {i === 0 ? 60 : 20}</p>
        <p className="m-0 mt-0.5 text-slate-700"><span className="text-slate-500">Your answer: </span>{name(r.answer[i])}</p>
        {r.answer[i] !== keyed && <p className="m-0 text-[#0d1526]"><span className="text-slate-500">The key: </span><span className="font-medium">{name(keyed)}</span>{r.right[i] && <span className="block text-slate-700">Your answer is accepted as well.</span>}</p>}
        {i === 2 && r.key.alsoCause && r.answer[2] !== r.key.alsoCause && <p className="m-0 text-slate-700">Also accepted: {name(r.key.alsoCause)}</p>}
      </div>
    </div>
    );
  };
  return (
    <div data-q-compare={r.ref}>
      <p className={sideLabel}>Alert {r.ref}: your answer and the key</p>
      <p className={`m-0 mt-1 font-mono text-[22px] font-semibold leading-none tabular-nums ${r.points === 100 ? "text-emerald-700" : "text-amber-800"}`}>{r.points}<span className="text-[13px] font-normal text-slate-500"> of 100</span></p>
      <div className="mt-2 rounded-lg border border-[var(--frame-hair)] bg-white px-3">
        {line("Verdict", 0, verdictName)}
        {line("Priority", 1, (v) => (v ? `${v}. ${PRIORITY_MEANS[v] ?? ""}` : "Not decided"))}
        {line("What settles it", 2, (v) => causeName(v, causes))}
      </div>
      <div className="mt-3 border-l-2 border-[var(--accent)] pl-3 text-[13px] leading-[1.55] text-slate-800">
        <p className="m-0"><strong className="font-semibold text-[#0d1526]">Why. </strong>{r.reason}</p>
        <p className="m-0 mt-1.5"><strong className="font-semibold text-[#0d1526]">What settles it. </strong><span className="[overflow-wrap:anywhere]">{r.evidence}</span></p>
        {r.step && <p className="m-0 mt-1.5 text-slate-600">{r.step}</p>}
      </div>
    </div>
  );
}

/** A marked handover note: the points, who marked it, the words, and each rubric line as met or not (once the key is released). */
function NoteReview({ n, day }: { n: QueueNote; day: string }) {
  const full = n.notePoints >= 500, ai = n.markedBy === "ai";
  const by = n.copied ? "Refused by the copy check · no AI model was asked" : n.short ? "Too short to mark · no AI model was asked" : ai ? "Marked by an AI model · not a person\u2019s judgement"
    : `Marked by the keyword check${n.aiWhy === "off" ? " · the AI model is not switched on" : n.aiWhy === "down" ? " · the AI model could not be reached" : ""}`;
  const what = (g: string[], i: number, all: string[][]) => (i >= all.length - 2 ? (i === all.length - 2 ? "Names an affected host or user" : "Names something the next shift must watch") : `Names the escalated alert ${g[0]}`);
  return (
    <div data-q-note-review>
      <p className={sideLabel}>{day} handover note</p>
      <p className={`m-0 mt-1 font-mono text-[22px] font-semibold leading-none tabular-nums ${full ? "text-emerald-700" : "text-amber-800"}`}>{n.notePoints}<span className="text-[13px] font-normal text-slate-500"> of 500</span></p>
      <p className="m-0 mt-1 text-[12px] text-slate-600">{n.words} words{n.short ? ". Under 40 words, so it earned nothing." : ""}</p>
      <p data-q-note-by={n.copied ? "copy" : n.short ? "short" : n.markedBy ?? "keywords"} className="m-0 mt-2"><MachineTag>{by}</MachineTag></p>
      {n.copied && <p data-q-note-copied className="m-0 mt-2 text-[13px] leading-[1.5] text-slate-700">Most of this note is copied word for word from {n.copied === "example" ? "the example in the box" : "the alerts"}, so it earned nothing. Naming an alert, a host or a user is not copying. Say what happened in your own words.</p>}
      {n.must && n.covered ? (
        <ul className="m-0 mt-2 list-none rounded-lg border border-[var(--frame-hair)] bg-white p-0 px-3">
          {n.must.map((g, i) => (
            <li key={i} className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2 border-b border-[var(--frame-hair)] py-2 text-[13px] leading-[1.45] last:border-b-0">
              <span className={`mt-0.5 grid h-4 w-4 place-items-center rounded-full text-white ${n.covered![i] ? "bg-emerald-600" : "bg-amber-500"}`}><Icon name={n.covered![i] ? "check" : "minus"} size={10} strokeWidth={3.5} /></span>
              <span className="min-w-0"><span className={`block text-[12px] font-semibold ${n.covered![i] ? "text-emerald-700" : "text-amber-800"}`}>{what(g, i, n.must!)}: {n.covered![i] ? "met" : "not met"}</span><span className="block text-slate-600 [overflow-wrap:anywhere]">Any one of: <span className="font-mono text-[12px] text-[#0d1526]">{g.join(", ")}</span></span>{n.ai?.notes[i] && <span className="block text-slate-700 [overflow-wrap:anywhere]">{n.ai.notes[i]}</span>}</span>
            </li>
          ))}
          {/* The two lines an AI mark adds, in the order of backend/app/soc.py RUBRIC_EXTRA. */}
          {ai && ["Clear on a first reading", "Does what the note is asked to do"].map((t, k) => { const i = n.must!.length + k, met = n.covered![i]; return (
            <li key={t} className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2 border-b border-[var(--frame-hair)] py-2 text-[13px] leading-[1.45] last:border-b-0">
              <span className={`mt-0.5 grid h-4 w-4 place-items-center rounded-full text-white ${met ? "bg-emerald-600" : "bg-amber-500"}`}><Icon name={met ? "check" : "minus"} size={10} strokeWidth={3.5} /></span>
              <span className="min-w-0"><span className={`block text-[12px] font-semibold ${met ? "text-emerald-700" : "text-amber-800"}`}>{t}: {met ? "met" : "not met"}</span>{n.ai?.notes[i] && <span className="block text-slate-700 [overflow-wrap:anywhere]">{n.ai.notes[i]}</span>}</span>
            </li>
          ); })}
        </ul>
      ) : <p className="m-0 mt-2 text-[13px] leading-[1.5] text-slate-600">Which facts it had to name{ai ? ", and what the AI model said of each," : ""} is shown when the answers open.</p>}
      <p className="m-0 mt-3 whitespace-pre-wrap rounded-lg border border-[var(--frame-hair)] bg-white px-3 py-2.5 text-[13px] leading-[1.55] text-slate-800 [overflow-wrap:anywhere]">{n.note}</p>
      {!n.short && !n.copied && <p className="m-0 mt-2 text-[12px] leading-[1.5] text-slate-500">{ai ? "Each line met earns an equal share of the 500. The AI model can be wrong, and no person has read your note." : "The keyword check looks for the facts being named. It does not judge the writing."}</p>}
    </div>
  );
}

/**
 * A capstone or an exam that did not pass, with a try left: the answers stay closed, so this says what to do with the
 * time instead. It names no alert and no key: the day that scored least is in the figures above it already.
 */
function NextTry({ review, exam }: { review: QueueReview; exam: boolean }) {
  const low = review.parts.reduce((a, b) => (b.score < a.score ? b : a));
  const even = review.parts.every((p) => p.score === low.score);
  const lines = [
    exam || even ? null : `Day ${low.n} cost you the most: ${low.score}%, with ${low.right} of its ${low.total} verdicts right. Give it the most time.`,
    review.missedCount || review.conditions?.some((x) => x.key === "hostile" && !x.ok) ? "Before you close an alert, open its related alerts and read what the same user and address did before and after it. A real attack looks ordinary one alert at a time." : null,
    review.parts.some((p) => p.note && p.note.notePoints < 500) ? "In each handover note, name every alert you escalated by its reference, the host or user affected, and what the next shift must watch." : null,
    "Triage queues 1 and 2 have no time limit and no limit on attempts, and they show the key's reason for every alert. Practise there first.",
  ].filter((x): x is string => !!x);
  return (
    <section data-q-next aria-labelledby="q-next" className={`pt-4 ${PAD}`}>
      <h2 id="q-next" className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">Before your next {exam ? "sitting" : "attempt"}</h2>
      <ul className="m-0 mt-2 grid list-disc gap-x-14 gap-y-1.5 pl-5 text-[14px] leading-[1.55] text-slate-700 @[900px]:grid-cols-2">{lines.map((x) => <li key={x}>{x}</li>)}</ul>
    </section>
  );
}

/** A second button on the band: the primary is `btn-stage`. */
const ghost = "stage-press focus-ring-stage inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--stage-edge)] px-4 text-[14px] font-medium text-[var(--stage-text)] disabled:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--stage-active)] @max-[639px]:h-11 @max-[639px]:flex-1";

/**
 * The desk's band over a queue: what it is, its facts, then the one thing to press and why, as on the week's page. The
 * file holds a sheet for each day of the capstone, and one for the alerts of any other queue.
 */
function QueueBand({ q, top, facts, rule, sheet, submitted = 0, stamp, now, children }: {
  q: QueueSummary; top: React.Ref<HTMLHeadingElement>; facts: React.ReactNode; rule?: string;
  /** The sheets of what is handed in: a mark once there is one, else blank but for the capstone days already submitted. */ sheet: "green" | "rose" | "mute"; submitted?: number;
  stamp?: boolean; now?: boolean; /** The last line: the button, its sentence, the other ways on. */ children: React.ReactNode;
}) {
  const sheets = q.kind === "capstone" ? Array.from({ length: q.parts }, (_, i) => ({ code: `Day ${i + 1}`, tone: sheet === "mute" && i < submitted ? "steel" as const : sheet })) : [{ code: `${q.alerts} alerts`, tone: sheet }];
  return (
    <StageBand className={`py-4 ${PAD}`} file={<CaseFile label={q.id} sheets={sheets} now={now} stamp={stamp ? { text: sheet === "green" ? "Passed" : "Not passed", passed: sheet === "green" } : undefined} />}>
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
        <h1 ref={top} tabIndex={-1} className="font-display m-0 min-w-0 text-[20px] font-semibold leading-[1.2] tracking-[-0.02em] text-white outline-none [text-wrap:balance] @[620px]:text-[24px]">
          <span className="mr-2.5 inline-block rounded-md bg-white px-1.5 py-1 align-[3px] font-mono text-[12px] font-semibold leading-none tracking-normal text-[var(--stage)]">{q.id}</span>{q.title}
        </h1>
        <p className="m-0 text-[13px] text-[var(--stage-dim)]">{q.kind === "exam" ? "SOC 101, week 16: alert triage against the clock" : q.kind === "capstone" ? "SOC 101, week 15: three days, one client, one handover note a day" : `Alert triage, before week ${q.week} closes`}</p>
      </header>
      <dl data-q-facts className="m-0 mt-2.5 flex flex-wrap gap-x-4 gap-y-1 @[620px]:gap-x-9 @[620px]:gap-y-2">{facts}</dl>
      {rule && <p className="m-0 mt-2.5 text-[13px] leading-[1.45] text-[var(--stage-dim)] [text-wrap:pretty]">You pass with {rule}</p>}
      <section data-q-band aria-label="Where this stands" className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-[var(--stage-hair)] pt-2.5">{children}</section>
    </StageBand>
  );
}
/** The band's sentence, after its button where there is room and before it on a phone. */
const says = "m-0 min-w-0 flex-1 basis-[260px] text-[14px] leading-[1.45] text-[var(--stage-dim)] @max-[639px]:basis-full @[620px]:text-[15px]";
const press = "btn-stage h-10 min-w-[128px] px-5 text-[14px] disabled:opacity-60 @[640px]:order-first @max-[639px]:h-11 @max-[639px]:w-full";

const TICKETS_HELD = "Your decisions are saved. Your last ticket changes are not: the tickets are over the size limit, or hold something that is not allowed. Remove some notes or evidence.";
/** Refused as it stands: the same copy would be refused again. 413 is a body over the server's size limit. */
const refused = (e: unknown) => e instanceof ApiError && (e.status === 422 || e.status === 413);
/** Tickets are never marked, so they never hold the decisions back: a part refused with them is sent once more without, and the server keeps the last ones it took. */
export async function sendPart<T>(send: (b: QueueSend) => Promise<T>, body: QueueSend): Promise<{ r: T; held: boolean }> {
  try { return { r: await send(body), held: false }; }
  catch (e) { if (!refused(e)) throw e; return { r: await send({ ...body, tickets: undefined }), held: true }; }
}

// Read as the file loads: the desk rewrites its address, without the "?", before a queue is on screen.
const QCHECK = typeof location !== "undefined" && location.search.includes("qcheck");

export function QueueScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const { refresh, queues, combined } = useDesk();
  const tutor = useAuth().user?.tutor === true;
  const known = queues.find((q) => q.id === id)!;
  const [queue, setQueue] = useState<QueueSummary>(known);
  const [paper, setPaper] = useState<QueuePaper | null>(null);
  const [review, setReview] = useState<QueueReview | null>(null);
  const [day, setDay] = useState(1); // the capstone day a review shows
  const [now, setNow] = useState(false); // marked by this press, with the learner looking: the score counts up and the stamp comes down
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState<Record<string, QAnswer>>({});
  const [note, setNote] = useState("");
  const [tickets, setTickets] = useState<Tickets>({});
  const [confirm, setConfirm] = useState(false);
  const [ask, setAsk] = useState(false); // "Start now?" on the capstone and the exam
  const [left, setLeft] = useState<number | null>(null);
  const [saved, setSaved] = useState<{ at: string | null; how: "ok" | /** Sent again by itself. */ "retry" | /** Refused: the next change sends it again. */ "refused" | /** The decisions are in, the tickets are not. */ "tickets" }>({ at: null, how: "ok" });
  const top = useRef<HTMLHeadingElement>(null);
  // The self-check below, run on demand: /app/desk?qcheck#TQ1 (a failed assertion is a console error).
  useEffect(() => { if (QCHECK) demo(); }, []);
  const live = useRef({ answers, note, tickets, paper, sent: false, dirty: false, timer: 0, sending: 0 });
  useEffect(() => { live.current.answers = answers; live.current.note = note; live.current.tickets = tickets; live.current.paper = paper; });
  const exam = queue.kind === "exam", cap = queue.kind === "capstone";
  const week = queue.week;

  const sit = useCallback((p: QueuePaper | null) => {
    clearTimeout(live.current.timer);
    live.current = { ...live.current, sent: false, dirty: false, sending: 0, paper: p };
    setPaper(p); setConfirm(false); setAsk(false);
    setLeft(p?.secondsLeft ?? null);
    setAnswers(p?.draft.answers ?? {}); setNote(p?.draft.note ?? ""); setTickets(p?.draft.tickets ?? {});
    setSaved({ at: null, how: "ok" });
  }, []);

  useEffect(() => {
    let on = true;
    getQueue(id).then(
      (r) => { if (on) { setQueue(r.queue); sit(r.paper); setLoaded(true); } },
      (e) => { if (on) { setError(e instanceof Error ? e.message : "The queue did not load."); setLoaded(true); } },
    );
    return () => { on = false; };
  }, [id, sit]);

  const phase = paper ? `sitting${paper.part}` : review ? `review${review.attempt}` : "intro";
  useEffect(() => { if (loaded) { top.current?.closest("main")?.scrollTo(0, 0); top.current?.focus({ preventScroll: true }); } }, [phase, loaded]);

  // The AI mentor's panel reads this, as with a tier exam (check-screen.tsx): off while an L1 sitting is on screen. The server refuses anyway.
  useEffect(() => {
    if (!exam || !paper) return;
    document.body.dataset.examLive = "1";
    window.dispatchEvent(new Event("desk:where"));
    return () => { delete document.body.dataset.examLive; window.dispatchEvent(new Event("desk:where")); };
  }, [exam, paper]);

  // The narrow desk's foot sits above the desk's toolbar, whatever height that has.
  const art = useRef<HTMLElement>(null);
  useEffect(() => {
    const set = () => { const d = document.querySelector<HTMLElement>("[data-desk-dock]"); art.current?.style.setProperty("--q-dock", `${d ? d.offsetHeight + (matchMedia("(min-width: 768px)").matches ? 16 : 0) : 0}px`); };
    set(); window.addEventListener("resize", set);
    return () => window.removeEventListener("resize", set);
  }, [phase, loaded]);

  const body = (): QueueSend => {
    const p = live.current.paper!;
    return { attempt: p.attempt, part: p.part, answers: p.sets.flatMap((s) => s.alerts).map(({ ref }) => { const [verdict, priority, cause] = live.current.answers[ref] ?? [null, null, null]; return { ref, verdict, priority, cause }; }), ...(p.note ? { note: live.current.note } : {}), tickets: live.current.tickets };
  };

  /** The server closed the sitting (time ran out, or it was sent from another tab): show where the queue stands now. */
  const resync = useCallback(async () => { await getQueue(id).then((r) => { setQueue(r.queue); if (!r.paper || r.paper.attempt !== live.current.paper?.attempt || r.paper.part !== live.current.paper?.part) sit(r.paper); }, () => {}); void refresh(); }, [id, refresh, sit]);

  const save = useCallback(async function run(): Promise<void> {
    const l = live.current;
    clearTimeout(l.timer);
    // One at a time, so that an older copy never lands on a newer one: the save under way looks again when it ends.
    // ponytail: one that has hung for 20 seconds no longer holds the next change back.
    if (!l.paper || l.sent || !l.dirty || (l.sending && performance.now() - l.sending < 20_000)) return;
    const mine = (l.sending = performance.now());
    l.dirty = false;
    try {
      const { held } = await sendPart((b) => draftQueue(id, b), body());
      if (l.sending === mine) l.sending = 0;
      if (live.current !== l) return;
      setSaved({ at: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }), how: held ? "tickets" : "ok" });
      setError(held ? TICKETS_HELD : "");
      if (l.dirty) void run();
    } catch (e) {
      if (l.sending === mine) l.sending = 0;
      if (live.current !== l) return; // that part has been submitted since: this copy no longer matters
      if (e instanceof ApiError && e.status === 409 && !l.sent) { setError(e.message); await resync(); return; }
      const newer = l.dirty; // changed while it was on its way
      l.dirty = true;
      setSaved((s) => ({ ...s, how: refused(e) ? "refused" : "retry" }));
      if (refused(e)) { setError((e as ApiError).message); if (newer) void run(); return; }
      clearTimeout(l.timer);
      l.timer = window.setTimeout(() => void run(), 5000);
    }
  }, [id, resync]);
  /** Every change is saved 800ms after the last one, and at once when the page is hidden. */
  const touch = useCallback(() => { const l = live.current; l.dirty = true; clearTimeout(l.timer); l.timer = window.setTimeout(() => void save(), 800); }, [save]);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") void save(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); void save(); }; // leaving the queue for another page of the desk
  }, [save]);

  const decide = useCallback((ref: string, i: 0 | 1 | 2, v: string | null) => { setAnswers((m) => { const a: QAnswer = [...(m[ref] ?? [null, null, null])]; a[i] = v; return { ...m, [ref]: a }; }); touch(); }, [touch]);
  const putTicket = useCallback((ref: string, t: Ticket) => { setTickets((m) => ({ ...m, [ref]: t })); touch(); }, [touch]);

  const start = async () => {
    setBusy(true); setError("");
    try { const r = await startQueue(id); setReview(null); setQueue(r.queue); sit(r.paper); void refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "The queue did not start. Try again."); }
    finally { setBusy(false); }
  };

  const submit = useCallback(async () => {
    const l = live.current;
    if (!l.paper || l.sent) return;
    l.sent = true; clearTimeout(l.timer);
    setBusy(true); setError("");
    try {
      const { r } = await sendPart((b) => submitQueue(id, b), body());
      setQueue(r.queue); setDay(l.paper.part); setNow(true); sit(null); setReview(r.review);
    } catch (e) {
      l.sent = false;
      setConfirm(false);
      setError(e instanceof Error ? e.message : "Your decisions were not sent. Try again.");
      if (e instanceof ApiError && e.status === 409) await resync();
    } finally { setBusy(false); void refresh(); }
  }, [id, refresh, resync, sit]);

  // The clock counts from the server's seconds_left, by the tab's monotonic timer: the computer's own clock is never read.
  useEffect(() => {
    if (!paper || paper.secondsLeft === null) return;
    const from = performance.now(), total = paper.secondsLeft;
    const tick = () => { const s = Math.max(0, total - (performance.now() - from) / 1000); setLeft(s); if (s <= 0) void submit(); };
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [paper, submit]);

  const openReview = async (n: number) => {
    setBusy(true); setError("");
    try { const r = (await getQueueAttempt(id, n)).review; setDay(r.parts[0]?.n ?? 1); setNow(false); setReview(r); }
    catch (e) { setError(e instanceof Error ? e.message : "The review did not load."); }
    finally { setBusy(false); }
  };

  const tag = exam ? "L1" : id;
  const tryWord = exam ? "Sitting" : "Attempt";
  const alert = error && <p role="alert" className="m-0 mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-[14px] leading-[1.5] text-amber-900">{error}</p>;
  const back = (main: boolean) => <button type="button" onClick={onBack} className={main ? press : ghost}><Icon name="arrowLeft" size={14} />{main ? "Back to week" : "Week"} {week}</button>;
  const leftFact = <Fact label={queue.attemptsAllowed === null ? `${tryWord}s` : `${tryWord}s left`} icon="refresh">{queue.attemptsAllowed === null ? "Unlimited" : `${queue.attemptsLeft}/${queue.attemptsAllowed}`}</Fact>;
  const best = queueBest(queue), over = queue.attemptsLeft === 0 && !queue.live;
  const introBand = (line: React.ReactNode) => (
    <QueueBand q={queue} top={top} rule={queue.passRule} sheet={queue.live ? "mute" : queue.passed ? "green" : over && best !== null ? "rose" : "mute"} submitted={(queue.live?.part ?? 1) - 1} stamp={!queue.live && (!!queue.passed || (over && best !== null))}
      facts={<>
        <Fact label="Alerts" icon="list">{queue.alerts}</Fact>
        <Fact label="Best so far" icon="target">{best === null ? "None yet" : `${best}%`}</Fact>
        {leftFact}
        <Fact label="Time" icon="clock">{queue.minutes ? `${queue.minutes} minutes, on the clock` : "No limit"}</Fact>
      </>}>{line}</QueueBand>
  );
  const pagePad = "pb-[calc(128px+env(safe-area-inset-bottom,0px))]";

  // An open sitting goes straight to its tools, so no band is drawn on the way there.
  if (!loaded) return <div className="@container w-full" aria-busy="true">{known.live ? <p className={`m-0 py-6 text-[14px] text-slate-600 ${PAD}`}>Opening…</p> : introBand(<p className={says}>Opening…</p>)}</div>;

  // ── The queue ──────────────────────────────────────────────────────────────────────────────────────────────────────
  if (paper) {
    const refs = paper.sets.flatMap((s) => s.alerts.map((x) => x.ref));
    const count = (ref: string) => (answers[ref] ?? []).filter((v) => v !== null && v !== undefined).length;
    const decided = refs.filter((r) => count(r) === 3).length;
    const open = refs.filter((r) => count(r) < 3);
    const low = left !== null && left <= 300;
    const nw = words(note), min = paper.note?.minWords ?? 0;
    const dayLabel = cap ? `Day ${paper.part} of ${queue.parts}` : "";

    const submitBox = (go: { open: (ref: string) => void }) => (
      <section data-q-submit aria-label="Submit" className={`mt-4 rounded-lg border px-3 py-3 ${confirm ? "border-amber-300 bg-amber-50" : "border-[#c9d7f8] bg-[#e9effd]"}`}>
        {confirm ? (
          <>
            <p role="alert" className="m-0 text-[13px] leading-[1.5] text-slate-800">
              <strong className="font-semibold text-[#0d1526]">Submit {exam ? "the exam" : cap ? `${dayLabel.toLowerCase().replace(/ of \d+/, "")} and its note` : "the queue"}? {decided} of {refs.length} {decided === 1 ? "is" : "are"} decided.</strong>{" "}
              {open.length > 0 && "Anything left empty is marked wrong. Still open:"}
            </p>
            {open.length > 0 && <p className="m-0 mt-1.5 flex flex-wrap gap-1">{open.map((r) => <button key={r} type="button" data-q-open={r} onClick={() => { setConfirm(false); go.open(r); }} className="focus-ring rounded bg-white px-1.5 py-1 font-mono text-[12px] font-medium text-amber-900 shadow-[inset_0_0_0_1px_#fcd34d] max-md:min-h-9">{r}</button>)}</p>}
            <p className="m-0 mt-1.5 text-[13px] leading-[1.5] text-slate-800">{exam ? "This uses one of your sittings and cannot be undone." : cap ? "A day cannot be reopened once it is submitted." : "You can take it again afterwards."}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" onClick={() => setConfirm(false)} disabled={busy} className="desk-btn desk-btn-secondary focus-ring">Keep working</button>
              <button type="button" data-q-submit-now onClick={() => void submit()} disabled={busy} className="desk-btn desk-btn-primary focus-ring">{busy ? "Sending…" : "Submit now"}</button>
            </div>
          </>
        ) : (
          <>
            <p className="m-0 text-[13px] leading-[1.5] text-slate-700"><strong className="font-semibold text-[#0d1526]">{decided} of {refs.length} decided.</strong> You are asked once more before it is sent.</p>
            <button type="button" data-q-submit-ask onClick={() => setConfirm(true)} disabled={busy || (cap && nw === 0)} title={cap && nw === 0 ? "Write the handover note first" : undefined} className="desk-btn desk-btn-primary focus-ring mt-2.5 w-full">{exam ? "Submit the exam" : cap ? `Submit ${dayLabel.toLowerCase().replace(/ of \d+/, "")}` : "Submit the queue"}</button>
          </>
        )}
      </section>
    );
    const noteButton = (toNote?: () => void) => cap && toNote && (
      <button type="button" data-q-note-open onClick={toNote} className="desk-btn desk-btn-secondary focus-ring mt-4 w-full !justify-between">
        <span className="flex items-center gap-1.5"><Icon name="edit" size={14} />Handover note</span>
        <span className={`font-mono text-[12px] tabular-nums ${nw >= min ? "text-emerald-700" : "text-amber-800"}`}>{nw} of {min} words</span>
      </button>
    );

    const noteEditor = (
      <>
        <p className={sideLabel}>{dayLabel} handover note</p>
        <label className="mt-2 block">
          <span className="block text-[13px] leading-[1.5] text-slate-700">Write to the analyst who takes the next shift. Name each alert you escalated by its reference, for example {(paper.sets[0].alerts[6] ?? paper.sets[0].alerts[0]).ref}, the host or user affected, and what the next shift must watch.</span>
          <textarea data-q-note-text value={note} maxLength={6000} onChange={(ev) => { setNote(ev.target.value); touch(); }} rows={13} placeholder="For example: ALR-0000 escalated. Malware ran on LAPTOP-EXAMPLE, user a.example. The host is isolated and the password reset is not confirmed. Watch for a new sign-in by a.example, and call the client if one appears before 09:00." className="desk-input focus-ring mt-2 block w-full resize-y rounded-lg border border-[#d5dcec] bg-white placeholder:text-slate-500 px-3 py-2.5 text-[14px] leading-[1.55] text-[#0d1526]" />
        </label>
        <p aria-live="polite" className={`m-0 mt-1 text-[12px] tabular-nums ${nw >= min ? "text-emerald-700" : "text-amber-800"}`}>{nw} {nw === 1 ? "word" : "words"}, at least {min}. {nw >= min ? "" : "A shorter note earns nothing."}</p>
        <p className="m-0 mt-1 text-[12px] leading-[1.5] text-slate-500">Worth 500 of the day&rsquo;s 4,500 points. An AI model marks it against a rubric when one can be reached; the keyword check marks it when not. No person marks it.</p>
      </>
    );
    const bar = (tabs: React.ReactNode) => (
      <div data-q-bar className="border-b border-[var(--frame-hair)] bg-[var(--sheet)] px-4 sm:px-5">
        <div className="flex min-h-12 flex-wrap items-center gap-x-4 max-sm:min-h-0 max-sm:gap-x-3 max-sm:gap-y-1.5 max-sm:pt-1.5">
          <h1 ref={top} tabIndex={-1} className="m-0 flex min-w-0 items-center gap-2 text-[14px] font-semibold max-sm:flex-1 text-[var(--frame-ink)] outline-none">
            <span className={chip}>{tag}</span>
            <span className="truncate">{exam ? "L1 triage exam" : cap ? `Capstone shift, ${dayLabel.toLowerCase()}` : `Triage queue ${id.slice(2)}`}, {exam ? "sitting" : "attempt"} {paper.attempt}</span>
          </h1>
          {tabs}
          <p className="m-0 ml-auto flex items-center gap-2 text-[13px] tabular-nums text-[var(--frame-dim)] max-sm:ml-0">
            <span className="h-1.5 w-20 overflow-hidden rounded-full bg-[#d2dbee] max-sm:hidden"><span className="block h-full origin-left rounded-full bg-[var(--accent)]" style={{ transform: `scaleX(${decided / refs.length})` }} /></span>
            <span data-q-progress className="max-sm:sr-only">{decided} of {refs.length} decided</span><span aria-hidden className="sm:hidden">{decided}/{refs.length}</span>
          </p>
          <p data-q-saved aria-live="polite" className={`m-0 flex items-center gap-1 text-[12px] tabular-nums max-sm:ml-0 ${saved.how === "ok" ? "text-[#586688]" : "text-amber-800"}`}>
            {/* ponytail: on a phone the idle line goes and the time is words for a screen reader only: the tick says it, and the bar stays one line. */}
            {saved.how !== "ok" ? <><Icon name="alertTriangle" size={12} />{saved.how === "retry" ? "Not saved, retrying" : saved.how === "refused" ? "Not saved" : "Tickets not saved"}</> : saved.at ? <><Icon name="check" size={12} /><span className="max-sm:sr-only">Saved {saved.at}</span></> : <span className="max-sm:sr-only">Saved as you go</span>}
          </p>
          {left !== null && (
            <p data-q-clock className={`m-0 flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[14px] font-semibold tabular-nums ${low ? "border-amber-300 bg-amber-50 text-amber-800" : "border-[var(--frame-hair)] bg-white text-[var(--frame-ink)]"}`} title="Time left in this sitting, counted by the server from when you started">
              <Icon name="clock" size={14} /><span className="sr-only">Time left </span>{clock(left)}
            </p>
          )}
        </div>
        {alert && <div className="pb-2 [&>p]:!mt-0">{alert}</div>}
        <p aria-live="polite" className="sr-only">{left !== null && left <= 60 ? "One minute left." : low ? "Five minutes left." : ""}</p>
      </div>
    );

    return (
      <article ref={art} data-q-paper={id} className="@container h-full w-full">
        <QueueTools key={`${paper.attempt}-${paper.part}`} paper={paper} capstone={cap} exam={exam} answers={answers} tickets={tickets} onTicket={putTicket} onDecide={decide} bar={bar}
          note={cap ? noteEditor : undefined}
          submit={(open) => <>{submitBox({ open })}{cap && nw === 0 && <p className="m-0 mt-1.5 text-[12px] leading-[1.5] text-slate-600">Write the handover note first. It is in the list above.</p>}</>}>
        <Triage id={id} sets={paper.sets} noteLabel={`${dayLabel} handover note`}
          markOf={(r) => (count(r) === 3 ? "full" : count(r) ? "half" : "empty")}
          listHead={paper.sets.map((s) => <div key={s.id} className="border-b border-[var(--frame-hair)] p-2 max-sm:p-1.5"><ClientCard c={s.client} /></div>)}
          foot={(go) => <div className="px-3">{noteButton(go.note)}{!cap && submitBox(go)}{cap && <p className="m-0 mt-3 text-[12px] leading-[1.5] text-slate-600">The day is submitted from its handover note.</p>}</div>}
          side={(e, go) => {
            const [v, p, c] = answers[e.ref] ?? [null, null, null];
            const radio = (on: boolean) => `flex cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 text-[13px] leading-[1.4] transition-colors duration-150 max-md:min-h-11 ${focusLabel} ${on ? "border-[var(--accent)] bg-[#e9effd] text-[#0d1526]" : `border-[#d5dcec] bg-white text-slate-800 [@media(hover:hover)_and_(pointer:fine)]:hover:border-[#9db6f3]`}`;
            const legend = "mb-1.5 flex w-full items-baseline justify-between p-0 text-[12px] font-semibold text-[#586688]";
            return (
              <div data-q-decisions={e.ref}>
                <p className={sideLabel}>Your decisions for <span className="font-mono text-[var(--frame-ink)]">{e.ref}</span></p>
                <fieldset className="m-0 mt-2.5 min-w-0 border-0 p-0">
                  <legend className={legend}>Verdict<span className="font-normal">60 points</span></legend>
                  <div className="grid gap-1.5">{paper.verdicts.map((k) => (
                    <label key={k} data-q-verdict={k} className={radio(v === k)}>
                      <input type="radio" name={`${id}-${e.ref}-v`} checked={v === k} onChange={() => decide(e.ref, 0, k)} className="mt-[2px] h-4 w-4 shrink-0 accent-[var(--accent)] outline-none" />
                      <span className="min-w-0"><span className="block font-medium">{verdictName(k)}</span><span className="block text-[12px] text-slate-600">{meansOf(k)}</span></span>
                    </label>
                  ))}</div>
                </fieldset>
                <fieldset className="m-0 mt-3.5 min-w-0 border-0 p-0">
                  <legend className={legend}>Priority<span className="font-normal">20 points</span></legend>
                  <div className="grid gap-1.5">{paper.priorities.map((k) => (
                    <label key={k} data-q-priority={k} className={radio(p === k)}>
                      <input type="radio" name={`${id}-${e.ref}-p`} checked={p === k} onChange={() => decide(e.ref, 1, k)} className="mt-[2px] h-4 w-4 shrink-0 accent-[var(--accent)] outline-none" />
                      <span className="min-w-0"><span className="font-mono font-semibold">{k}</span> <span className="text-[12px] text-slate-600">{PRIORITY_MEANS[k]}</span></span>
                    </label>
                  ))}</div>
                </fieldset>
                <label className="mt-3.5 block">
                  <span className={legend}>What settles it<span className="font-normal">20 points</span></span>
                  <select data-q-cause value={c ?? ""} onChange={(ev) => decide(e.ref, 2, ev.target.value || null)} className={`desk-input focus-ring h-10 w-full truncate rounded-lg border bg-white pl-2 pr-7 text-[13px] text-[#0d1526] max-md:h-11 ${c ? "border-[var(--accent)]" : "border-[#d5dcec]"}`}>
                    <option value="">Choose the cause…</option>
                    {paper.causes.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
                  </select>
                </label>
                <div className={`mt-3.5 hidden grid-cols-2 gap-2 @[1040px]:grid`}>
                  <button type="button" onClick={go.prev} disabled={!go.prev} className="desk-btn desk-btn-secondary focus-ring"><Icon name="chevronLeft" size={14} />Previous</button>
                  <button type="button" data-q-next onClick={go.next} disabled={!go.next} className="desk-btn desk-btn-secondary focus-ring">Next<Icon name="chevronRight" size={14} /></button>
                </div>
                {noteButton(go.note)}
                {!cap && <div className={`hidden @[1040px]:block`}>{submitBox(go)}</div>}
              </div>
            );
          }}
          noteSide={cap ? (go) => (
            <div data-q-note>
              {noteEditor}
              <button type="button" onClick={go.back} className={`desk-btn desk-btn-secondary focus-ring mt-3 hidden w-full @[1040px]:inline-flex`}><Icon name="arrowLeft" size={14} />Back to the decisions</button>
              {submitBox(go)}
            </div>
          ) : undefined}
        />
        </QueueTools>
      </article>
    );
  }

  const st = queueState(queue);
  const tried = queue.attempts.length > 0 || (cap && (queue.live?.part ?? 1) > 1);
  const attempts = (
    <section aria-labelledby="q-tries">
      <h2 id="q-tries" className={`m-0 pt-4 text-[16px] font-semibold tracking-[-0.01em] text-slate-900 ${PAD}`}>Your {exam ? "sittings" : "attempts"}</h2>
      {id.startsWith("TQ") && combined && <p data-q-combined className={`m-0 mt-1 text-[13px] text-slate-600 ${PAD}`}>Both graded queues together, best attempt of each: <span className="font-mono text-slate-900">{combined.right} of {combined.decisions}</span> verdicts right ({combined.accuracy}%), <span className="font-mono text-slate-900">{combined.tpsFound} of {combined.tps}</span> seeded true positives found.</p>}
      {!tried ? <p className={`m-0 mt-1.5 text-[14px] text-slate-600 ${PAD}`}>None yet. {st.locked ? "" : "Each one is kept here with its review."}</p> : (
        <ul data-q-attempts className="m-0 mt-2.5 list-none border-y border-slate-200 p-0">
          {queue.attempts.map((a) => (
            <li key={a.n} className={`flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-200 py-2 text-[14px] last:border-b-0 ${PAD}`}>
              <span className="w-24 font-medium text-slate-900">{exam ? "Sitting" : "Attempt"} {a.n}</span>
              <span className="w-28 text-[13px] tabular-nums text-slate-600">{fmtDate(a.at)}</span>
              <span className={`${exam ? "w-60" : "w-44"} tabular-nums text-slate-900`}>{cap ? a.score : exam && a.hostile !== null ? a.hostile : a.accuracy}%<span className="ml-2 text-[13px] text-slate-500">{exam && a.hostile !== null ? `hostile or not, ${a.cause}% on the cause` : `${a.right} of ${a.total} verdicts`}</span></span>
              <span className={`min-w-0 flex-1 basis-[180px] text-[13px] font-medium ${a.passed ? "text-emerald-700" : over && !queue.passed ? "text-rose-700" : "text-amber-800"}`}>{a.timedOut ? "Time ran out, " : ""}{a.passed ? "Passed" : "Not passed"}{a.missedCount ? `, ${a.missedCount} high-severity missed` : ""}</span>
              {review?.attempt === a.n ? <span className="text-[13px] text-slate-600">Shown above</span> : <button type="button" data-q-review-open={a.n} onClick={() => void openReview(a.n)} disabled={busy} className="desk-btn desk-btn-secondary focus-ring">Review</button>}
            </li>
          ))}
          {queue.live && cap && queue.live.part > 1 && (
            <li className={`flex flex-wrap items-center gap-x-4 gap-y-1 bg-sky-50/70 py-2 text-[14px] shadow-[inset_3px_0_0_#2644a8] ${PAD}`}>
              <span className="w-24 font-medium text-slate-900">Attempt {queue.live.attempt}</span>
              <span className="min-w-0 flex-1 text-[13px] font-medium text-sky-700">In progress: {queue.live.part - 1} of {queue.parts} days submitted</span>
              <button type="button" onClick={() => void openReview(queue.live!.attempt)} disabled={busy} className="desk-btn desk-btn-secondary focus-ring">Days so far</button>
            </li>
          )}
        </ul>
      )}
    </section>
  );

  // ── The review of a marked attempt, or of the capstone days marked so far ───────────────────────────────────────────
  const again = queue.open && queue.attemptsLeft !== 0 && !queue.live;
  if (review) {
    const good = review.passed === true, going = review.passed === null, done = good || !!queue.passed;
    const part = review.parts.find((p) => p.n === day) ?? review.parts[0];
    const jump = (r: string) => {
      document.querySelector<HTMLElement>(`[data-q-row="${r}"]`)?.click();
      if ((document.querySelector("[data-q-root]")?.clientWidth ?? 0) >= 1040) document.querySelector("[data-q-work]")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    /** Opens an alert of any day: the day's columns are drawn first when another day is in view. */
    const goTo = (r: string) => { const p = review.parts.find((x) => x.sets?.some((s) => s.alerts.some((al) => al.ref === r))); if (p && p.n !== day) { setDay(p.n); setTimeout(() => jump(r), 0); } else jump(r); };
    const verdictOf = (r: string) => review.parts.flatMap((p) => p.sets ?? []).flatMap((s) => s.alerts).find((x) => x.ref === r)?.right[0] ?? null;
    // The L1 rule of 22 Dec 2026: the sitting is judged on hostile or not and on what settles it, so those lead and the score steps back.
    const byShare = exam && review.rules >= 2 && review.hostile !== null && review.cause !== null;
    const pc = (n: number | null) => Math.floor((100 * (n ?? 0)) / Math.max(1, review.total)); // rounded down, as conditionText and the server's own figures are
    // The one figure the attempt is judged on (as queueBest), and what it must reach.
    // The capstone's is worked out from its points, rounded down, once they are judged: the server rounds to the nearest, and 79.6% must not read 80% beside "not passed".
    const pts = cap ? review.conditions?.find((x) => x.key === "points") : undefined;
    const figure = byShare ? pc(review.hostile) : pts?.of ? Math.floor((100 * pts.got) / pts.of) : cap ? review.score ?? Math.round(review.parts.reduce((n, p) => n + p.score, 0) / Math.max(1, review.parts.length)) : review.accuracy;
    const needs = review.conditions?.find((x) => x.key !== "missed" && x.key !== "cause")?.needs ?? (cap ? 80 : 85);
    const ink = going ? "text-[#0d1526]" : good ? "text-emerald-700" : "text-rose-700", fill = going ? "bg-[var(--accent)]" : good ? "bg-emerald-600" : "bg-rose-600";
    const rightOf = `${review.right} of ${review.total} verdicts right`;
    const fatal = review.conditions?.some((x) => x.key === "missed" && !x.ok);
    const last = review.at ?? review.parts[review.parts.length - 1]?.at;
    const top2 = (
      <div className="@[1040px]:!block group-has-[[data-q-pane]]/review:hidden">
        <QueueBand q={queue} top={top} now={now} stamp={!going} sheet={going ? "mute" : good ? "green" : "rose"} submitted={review.parts.length}
          facts={<>
            <Fact label={tryWord} icon="clipboard">{review.attempt}</Fact>
            {!!last && <Fact label={going ? `Day ${review.parts.length} submitted` : "Submitted"} icon="calendar">{fmtDate(last)}</Fact>}
            <Fact label="Alerts marked" icon="list">{review.total}{going && ` of ${queue.alerts}`}</Fact>
            {leftFact}
          </>}>
          <p className={says}>
            {going && queue.live ? <><strong className="font-semibold text-white">Day {queue.live.part} is open.</strong> Start it when you are ready. </> : !review.held && <><strong className="font-semibold text-white">The answers are open.</strong> Open any alert below to see the key and its reason.</>}
            {review.held && <span data-q-held><Icon name="lock" size={14} className="mr-1.5 inline-block align-[-2px]" />{review.held}</span>}
          </p>
          {queue.live ? <button type="button" data-q-continue onClick={() => void start()} disabled={busy} className={press}>{cap ? `Start day ${queue.live.part}` : "Continue"}<Icon name="arrowRight" size={14} /></button>
            : again && !done ? <button type="button" data-q-again onClick={() => (queue.kind === "practice" ? void start() : setReview(null))} disabled={busy} className={press}><Icon name="refresh" size={14} />{exam ? "Sit it again" : "Try again"}</button> : back(true)}
          <span className="flex flex-wrap gap-2.5 @max-[639px]:w-full">
            {again && done && <button type="button" data-q-again onClick={() => (queue.kind === "practice" ? void start() : setReview(null))} disabled={busy} className={ghost}><Icon name="refresh" size={14} />{exam ? "Sit it again" : "Try again"}</button>}
            <button type="button" onClick={() => setReview(null)} className={ghost}>All {exam ? "sittings" : "attempts"}</button>
            {(queue.live || (again && !done)) && back(false)}
          </span>
        </QueueBand>

        <section aria-label="Result" className={`pb-5 pt-4 ${PAD}`}>
          {alert && <div className="mb-4 [&>p]:!mt-0">{alert}</div>}
          {/* The verdict, as a task's own (task-submit.tsx, Sealed): the score, the tick, and the score against the pass line. */}
          <div data-q-result className="flex flex-wrap items-center gap-x-3 gap-y-2 @[640px]:gap-x-5">
            <p aria-hidden className="m-0 flex shrink-0 items-baseline gap-1.5 text-[14px] text-slate-600"><span data-now={now || undefined} data-q-score={cap || undefined} style={{ minWidth: `calc(${String(figure).length + 1} * (1ch - 0.04em))` }} className={`${depth.score} text-right font-mono text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-slate-900 @max-[639px]:text-[32px]`}>{now ? <CountUp value={figure} /> : figure}%</span>{byShare ? "right on hostile or not" : cap ? `of the points${going ? " so far" : ""}` : "of verdicts right"}</p>
            <div className="min-w-0 flex-1 basis-[200px] @[640px]:flex-none">
              <h2 data-q-outcome className={`m-0 flex items-center gap-x-2.5 text-[18px] font-semibold tracking-[-0.01em] ${ink}`}>
                {!going && <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-white ${fill}`}><Icon name={good ? "check" : "x"} size={12} strokeWidth={3.5} /></span>}
                <span>{going ? `Day ${review.parts.length} of ${queue.parts} marked` : `${exam ? "Exam" : cap ? "Capstone" : "Queue"} ${good ? "passed" : "not passed"}`}<span className="sr-only">, {figure}%</span>{fatal && `, ${review.missedCount} high-severity missed`}</span>
              </h2>
              <p className="m-0 mt-1 text-[13px] leading-[1.5] text-slate-600">{cap ? `${rightOf} (${review.accuracy}%)` : <>{byShare ? `${review.hostile} of ${review.total}. ` : `${rightOf}. `}Score with priority and cause: <span data-q-score>{review.score}%</span>{byShare && `, ${rightOf}, not counted`}</>}</p>
            </div>
            <div data-pass-bar className="relative h-8 min-w-0 flex-1 basis-[240px] text-[12px] leading-none text-slate-600">
              <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap tabular-nums" style={{ left: `${needs}%` }}>Pass {needs}%</span>
              <span aria-hidden className="absolute inset-x-0 bottom-1 h-2 overflow-hidden rounded-full bg-slate-200"><span className={`block h-full origin-left ${now ? "draw-once" : ""} ${fill}`} style={{ transform: `scaleX(${figure / 100})` }} /></span>
              <span aria-hidden className="absolute bottom-0 h-4 w-0.5 -translate-x-1/2 bg-slate-900" style={{ left: `${needs}%` }} />
            </div>
          </div>
          <div className="mt-4 grid gap-x-10 gap-y-3 text-[14px] leading-[1.55] text-slate-700 @[900px]:grid-cols-2">
            <div className="grid content-start gap-2">
              {review.timedOut && <p className="m-0"><strong className="font-semibold text-[#0d1526]">The time ran out.</strong> The sitting was marked from your last saved decisions.</p>}
              {review.conditions && queue.kind !== "practice" && (
                <ul data-q-why aria-label={good ? "Why it passed" : "Why it did not pass"} className="m-0 grid list-none gap-1 p-0">
                  {review.conditions.map((x) => (
                    <li key={x.key} className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2">
                      <span aria-hidden className={`mt-[3px] grid h-4 w-4 place-items-center rounded-full text-white ${x.ok ? "bg-emerald-600" : "bg-amber-500"}`}><Icon name={x.ok ? "check" : "minus"} size={10} strokeWidth={3.5} /></span>
                      <span className={x.ok ? "" : "font-medium text-amber-900"}>{conditionText(x)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {/* The list above has said "0 missed": the sentence is for a miss, or where no line of the list is about one. */}
              {(review.missedCount > 0 || !review.conditions?.some((x) => x.key === "missed")) && <p data-q-missed className="m-0">
                {review.missedCount === 0 ? "No high-severity true positive was missed." : <>
                  <strong className="font-semibold text-amber-800">You missed {review.missedCount} high-severity true {review.missedCount === 1 ? "positive" : "positives"}{review.missed ? ":" : "."}</strong>{" "}
                  {review.missed?.map((r) => <button key={r} type="button" onClick={() => goTo(r)} className="focus-ring mr-1 rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[12px] font-medium text-amber-900 shadow-[inset_0_0_0_1px_#fcd34d]">{r}</button>)}
                  {exam ? " On this exam one miss fails the sitting, whatever else is right." : cap && review.rules >= 2 ? " On the capstone one miss on any day fails the attempt, whatever the points." : " It does not fail this queue by itself, but it is the mistake that matters most on a shift."}
                </>}
              </p>}
              {review.rekeyed && <p data-q-rekeyed className="m-0 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] leading-[1.5] text-amber-900"><Icon name="info" size={14} className="mt-0.5 shrink-0" />The answer key was corrected after this attempt was marked. Your score is as marked at the time.</p>}
            </div>
            <div className="grid content-start gap-2 text-[13px] leading-[1.5] text-slate-600">
              <p className="m-0">You pass with {review.passRule ?? queue.passRule}{byShare ? " The score and the verdicts right are shown for your information. They do not decide the pass." : ""}{review.rules < 2 && queue.kind !== "practice" ? " This attempt was started before the rules changed on 22 December 2026, so it was marked by the rules it started under." : ""} For a duplicate alert or a known noisy rule, benign true positive and false positive are both marked right.</p>
              {id.startsWith("TQ") && combined && <p data-q-combined className="m-0">Both graded queues together, best attempt of each: <span className="font-mono text-[#0d1526]">{combined.right} of {combined.decisions}</span> verdicts right ({combined.accuracy}%), <span className="font-mono text-[#0d1526]">{combined.tpsFound} of {combined.tps}</span> seeded true positives found.</p>}
              <p className="m-0"><MachineTag>{cap ? "Alerts marked against the answer key, and the note says who marked it. No person marks it." : "Marked against the answer key · no person and no AI marks it"}</MachineTag></p>
            </div>
          </div>
          {cap && !review.held && !!review.story?.length && <AttackStory story={review.story} right={verdictOf} onOpen={goTo} />}
        </section>
        {cap && (
          <ul data-q-days className="m-0 grid list-none gap-px border-y border-slate-200 bg-slate-200 p-0 @[640px]:grid-cols-3">
            {Array.from({ length: queue.parts }, (_, i) => i + 1).map((n) => { const p = review.parts.find((x) => x.n === n); const on = p && part?.n === n; return (
              <li key={n} className="bg-white">
                {p ? (
                  <button type="button" aria-pressed={!!on} onClick={() => setDay(n)} className={`focus-ring block h-full w-full py-2.5 text-left [outline-offset:-2px] ${PAD} ${on ? "bg-[#e9effd] shadow-[inset_0_-2px_0_var(--accent)]" : `[@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#f5f7fc]`}`}>
                    <span className="flex items-baseline justify-between text-[14px] font-semibold text-[#0d1526]">Day {n}<span className="font-mono tabular-nums">{p.score}%</span></span>
                    <span className="mt-0.5 block text-[13px] tabular-nums text-slate-600">{p.right} of {p.total} verdicts, note {p.note?.notePoints ?? 0} of 500{p.missedCount ? `, ${p.missedCount} missed` : ""}</span>
                  </button>
                ) : <p className={`m-0 py-2.5 text-[14px] text-slate-500 ${PAD}`}><span className="block font-semibold">Day {n}</span><span className="mt-0.5 block text-[13px]">{queue.live ? "Not submitted yet" : "Not reached"}</span></p>}
              </li>
            ); })}
          </ul>
        )}
      </div>
    );
    if (!part?.sets)
      return (
        <article data-q-review={id} className={`@container group/review w-full ${pagePad}`}>
          {top2}
          {review.held && !going && <NextTry review={review} exam={exam} />}
          {review.held && exam && attempts}
          {part?.note && <div className={`max-w-[760px] pt-5 ${PAD}`}><NoteReview n={part.note} day={`Day ${part.n}`} /></div>}
        </article>
      );
    const byRef = new Map(part.sets.flatMap((s) => s.alerts).map((x) => [x.ref, x]));
    return (
      <article ref={art} data-q-review={id} className="@container group/review h-full w-full">
        {top2}
        <Triage key={`r${review.attempt}-${part.n}`} id={id} sets={part.sets} noteLabel={`Day ${part.n} handover note`}
          markOf={(r) => (byRef.get(r)?.right[0] ? "right" : "wrong")}
          side={(e, go) => (
            <>
              <Compare r={e.review!} />
              {part.tickets?.[e.ref] && <TicketRecord t={part.tickets[e.ref]} alerts={review.parts.flatMap((p) => p.sets ?? []).flatMap((x) => x.alerts)} />}
              <div className={`mt-3.5 hidden grid-cols-2 gap-2 @[1040px]:grid`}>
                <button type="button" onClick={go.prev} disabled={!go.prev} className="desk-btn desk-btn-secondary focus-ring"><Icon name="chevronLeft" size={14} />Previous</button>
                <button type="button" onClick={go.next} disabled={!go.next} className="desk-btn desk-btn-secondary focus-ring">Next<Icon name="chevronRight" size={14} /></button>
              </div>
              {part.note && go.note && <button type="button" onClick={go.note} className="desk-btn desk-btn-secondary focus-ring mt-4 w-full !justify-between"><span className="flex items-center gap-1.5"><Icon name="edit" size={14} />Handover note</span><span className="font-mono text-[12px] tabular-nums">{part.note.notePoints} of 500</span></button>}
            </>
          )}
          noteSide={part.note ? (go) => <><NoteReview n={part.note!} day={`Day ${part.n}`} /><button type="button" onClick={go.back} className={`desk-btn desk-btn-secondary focus-ring mt-3 hidden w-full @[1040px]:inline-flex`}><Icon name="arrowLeft" size={14} />Back to the alerts</button></> : undefined}
          foot={part.note ? (go) => <div className="px-3"><button type="button" onClick={go.note} className="desk-btn desk-btn-secondary focus-ring mt-4 w-full">Handover note, {part.note!.notePoints} of 500</button></div> : undefined}
        />
      </article>
    );
  }

  // ── Before a sitting: the rules and the attempts so far ────────────────────────────────────────────────────────────
  const startWord = queue.live ? (cap ? `Continue day ${queue.live.part}` : "Continue") : queue.attemptsUsed ? (exam ? "Sit it again" : "Try again") : exam ? "Start the exam" : cap ? "Start day 1" : "Start";
  const band = !queue.open ? { ink: "text-white", glyph: "lock", head: "Not open yet.", text: queue.whyClosed ?? "" }
    : queue.live ? { ink: "text-white", glyph: "", head: `${st.label}.`, text: exam ? "The clock is running. Your saved decisions are waiting." : "Your saved decisions are waiting." }
    : queue.passed ? { ink: "text-emerald-300", glyph: "check", head: "Passed.", text: over ? `No ${exam ? "sitting" : "attempt"} is left. Each review stays open below.` : "You can take it again; your best is kept." }
    : over ? { ink: "text-rose-300", glyph: "x", head: "Not passed.", text: `No ${exam ? "sitting" : "attempt"} is left. Each review stays open below.` }
    : { ink: "text-white", glyph: "", head: best !== null ? "Not passed yet." : "Ready when you are.", text: `${best !== null ? "Read your last review below first." : "Read the rules below first."}${exam ? ` The ${queue.minutes} minute clock begins as soon as you start.` : cap ? " Plan for about an hour a day." : ""}` };
  const canStart = queue.open && (!!queue.live || queue.attemptsLeft !== 0);
  const needsAsk = queue.kind !== "practice" && !queue.live;
  const startMain = canStart && (!queue.passed || !!queue.live);
  const startBtn = canStart && <button type="button" data-q-start onClick={() => (needsAsk ? setAsk(true) : void start())} disabled={busy} className={startMain ? press : ghost}>{busy ? "Starting…" : startWord}<Icon name="arrowRight" size={14} /></button>;
  return (
    <article data-q-intro={id} className={`desk-rise @container w-full ${pagePad}`}>
      {introBand(ask ? (
        // The two answers stand at the line's other end, so a second press where Start was starts nothing.
        <>
          <p role="alert" className={says}>
            <strong className="font-semibold text-amber-300">{exam ? "Start the sitting now?" : "Start the capstone now?"}</strong>{" "}
            {exam ? `The ${queue.minutes} minute clock begins at once and does not pause. This uses one of your ${sittings(queue.attemptsLeft ?? 0, queue)} left.` : `This uses one of your ${sittings(queue.attemptsLeft ?? 0, queue)} left. It cannot be dropped for a fresh one: an attempt ends when day 3 is submitted.`}
          </p>
          <button type="button" autoFocus onClick={() => { setAsk(false); requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-q-start]")?.focus()); }} disabled={busy} className={ghost}>Not yet</button>
          <button type="button" data-q-start-now onClick={() => void start()} disabled={busy} className={press.replace(" @[640px]:order-first", "")}>{busy ? "Starting…" : "Start now"}</button>
        </>
      ) : (
        <>
          <p className={says}>{band.glyph && <Icon name={band.glyph} size={15} strokeWidth={2.4} className={`mr-1.5 inline-block align-[-2px] ${band.ink}`} />}<strong className={`font-semibold ${band.ink}`}>{band.head}</strong> {band.text}</p>
          {startMain ? <>{startBtn}{back(false)}</> : <>{back(true)}{startBtn}</>}
        </>
      ))}
      {alert && <div className={PAD}>{alert}</div>}
      {/* Back to look at a review: what you have done comes before the rules you have read. */}
      {tried && attempts}

      <div className={`grid grid-cols-1 gap-x-10 gap-y-6 pt-4 @[900px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] ${PAD}`}>
        <section>
          <h2 className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">How it works</h2>
          <ul className="m-0 mt-3 grid max-w-[78ch] list-none gap-2.5 p-0">
            {rules(queue, tutor).map(([icon, text], i) => (
              <li key={i} className="grid grid-cols-[28px_minmax(0,1fr)] items-start gap-3 text-[14px] leading-[1.55] text-slate-700">
                <span className="grid h-7 w-7 place-items-center rounded-md bg-[#e9effd] text-sky-800"><Icon name={icon} size={14} /></span>
                <span className="pt-0.5 [text-wrap:pretty]">{text}</span>
              </li>
            ))}
          </ul>
        </section>
        <section data-q-decisions-key>
          <h2 className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">The three decisions</h2>
          <p className="m-0 mt-1 text-[13px] text-slate-600">The same three for every alert. You make them in its ticket or in Queue view.</p>
          <dl className="m-0 mt-3 overflow-hidden rounded-lg border border-slate-200 text-[13px] leading-[1.5]">
            <div className="border-b border-slate-200 bg-white px-3 py-2.5">
              <dt className="font-semibold text-slate-900">1. Verdict</dt>
              <dd className="m-0 mt-1 grid gap-1">{VERDICTS.filter(([k]) => k !== "IND" || queue.kind === "practice").map(([k, name]) => <span key={k} className="grid grid-cols-[38px_minmax(0,1fr)] gap-x-2"><span className="font-mono font-semibold text-sky-800">{k}</span><span className="text-slate-700"><span className="font-medium text-slate-900">{name}.</span> {meansOf(k)}{k === "IND" && " Only some alert sets offer it; the form shows it when yours does."}</span></span>)}</dd>
            </div>
            <div className="border-b border-slate-200 bg-white px-3 py-2.5">
              <dt className="font-semibold text-slate-900">2. Priority</dt>
              <dd className="m-0 mt-1 grid gap-1">{Object.entries(PRIORITY_MEANS).map(([k, t]) => <span key={k} className="grid grid-cols-[38px_minmax(0,1fr)] gap-x-2"><span className="font-mono font-semibold text-sky-800">{k}</span><span className="text-slate-700">{t}</span></span>)}</dd>
            </div>
            <div className="bg-white px-3 py-2.5">
              <dt className="font-semibold text-slate-900">3. What settles it</dt>
              <dd className="m-0 mt-1 text-slate-700">The one cause that explains the alert, from a list of ten: {CAUSES.map(([, n]) => n.charAt(0).toLowerCase() + n.slice(1)).join("; ")}.{queue.kind === "practice" && ` A set that offers Indeterminate adds one more for it: ${UNSETTLED[1].charAt(0).toLowerCase() + UNSETTLED[1].slice(1)}.`}</dd>
            </div>
          </dl>
        </section>
      </div>

      {!tried && attempts}
    </article>
  );
}

// ponytail: no test runner here, so a runnable check (as lib/desk.ts): open /app/desk?qcheck#TQ1, or run
// `node tools/desk-parity/queue-shot.mjs check`, which does that and prints any failed assertion.
export function demo(): void {
  console.assert(parseQueueLink("#TQ1") === "TQ1" && parseQueueLink("#L1") === "L1" && parseQueueLink("#CAP") === "CAP" && parseQueueLink("#TQ3") === null && parseQueueLink("#KC-01") === null, "queue link");
  const a = { timestamp: "2027-01-11T23:59:58.217+0100", id: "1", rule: { level: 5, id: "5716", description: "x" }, agent: { name: "BER-col-01" }, predecoder: { hostname: "ber-app-01" }, data: { srcip: "10.1.5.23", dstuser: "CORP\\svc_backup", win: { eventdata: { targetUserName: "svc_backup@corp.example", ports: [22, 443] } }, status: "Failed" } } as WazuhAlert;
  console.assert(hms(a.timestamp) === "22:59:58" && dayOf(a.timestamp) === "2027-01-11" && hms("not a date") === "not a date", "times are UTC");
  console.assert(leaves(a.data).map(([k]) => k).join() === "srcip,dstuser,win.eventdata.targetUserName,win.eventdata.ports,status" && fieldsOf(a).length === 6, "leaves");
  console.assert(pivotsOf(a).sort().join() === "address:10.1.5.23,host:ber-app-01,user:svc_backup", `pivots ${pivotsOf(a).sort().join()}`);
  console.assert(hostOf(a) === "ber-app-01" && hostOf({ ...a, predecoder: undefined }) === null && hostOf({ ...a, predecoder: undefined, agent: { name: "ber-ws-01" } }) === "ber-ws-01", "a collector is never the host");
  const q = { kind: "exam", open: true, live: null, passed: false, bestAccuracy: 70, bestScore: 60, attemptsLeft: 0, attemptsUsed: 3, parts: 1 } as QueueSummary;
  console.assert(queueState(q).tone === "rose" && queueState({ ...q, attemptsLeft: 1 }).tone === "amber" && queueState({ ...q, passed: true }).tone === "green" && queueState({ ...q, open: false, whyClosed: "w" }).locked, "queue state");
  console.assert(clock(10800) === "3:00:00" && clock(5400) === "1:30:00" && clock(299) === "4:59" && words("  a b  c ") === 3 && words(" ") === 0, "clock, words");
  // The exam is judged on hostile or not; a sitting marked before 22 Dec 2026 has no such figure and falls back to verdict accuracy.
  console.assert(queueBest({ ...q, bestHostile: 95 }) === 95 && queueBest({ ...q, bestHostile: null }) === 70 && queueBest({ ...q, kind: "capstone" }) === 60, "queue best");
  console.assert(conditionText({ key: "points", ok: false, got: 1919, of: 2400, needs: 80 }) === "Points: 1,919 of 2,400 (79%). Needs 80%. Not met." && conditionText({ key: "missed", ok: true, got: 0, of: null, needs: 0 }) === "High-severity true positives missed: 0. Needs none. Met.", "condition lines");
  console.assert(causeName("unsettled") === UNSETTLED[1] && verdictName("IND") === "Indeterminate" && causeName(null) === "Not decided", "the fourth verdict");
  // A part whose tickets are refused is sent once more without them; any other failure is passed on.
  const part = { attempt: 1, part: 1, answers: [], tickets: {} } as QueueSend, sent: boolean[] = [];
  const server = (status: number) => async (b: QueueSend) => { sent.push(!!b.tickets); if (b.tickets) throw new ApiError(status, "no"); return "saved"; };
  void (async () => {
    const a413 = await sendPart(server(413), part), a422 = await sendPart(server(422), part), a500 = await sendPart(server(500), part).catch((e) => e);
    console.assert(a413.held && a413.r === "saved" && a422.held && a500 instanceof ApiError && sent.join() === "true,false,true,false,true", "tickets never hold the decisions back");
    console.info("queue-screen demo: ran");
  })();
}
