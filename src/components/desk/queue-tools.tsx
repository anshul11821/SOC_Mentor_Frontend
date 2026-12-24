"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { hms, hostOf, utc } from "@/lib/alerts";
import { docOf } from "@/lib/siem";
import type { QAnswer, QueueAlert, QueuePaper } from "@/lib/soc";
import { MAX_ENTRIES, MAX_ENTRY_TEXT, STATES, newTicket, settle, ticketOf, type Ticket, type TicketEntry, type Tickets } from "@/lib/tickets";
import { Lookup } from "./lookup";
import { Siem, type SiemSeed } from "./siem";
import { TicketDesk } from "./tickets";

/*
 * The four tabs of an open attempt and what they share: the active ticket (where evidence goes) and the search the SIEM
 * is asked to show (docs/upgrade/TOOLS_SPEC.md section 6). The learner's work itself (answers, note, tickets) belongs to
 * queue-screen.tsx, which saves it. A tab that is not in view is hidden and never unmounted, so its search, its open rows
 * and a half-written note are there when the learner comes back.
 */
type Tab = "siem" | "tickets" | "lookup" | "queue";
const TABS: [Tab, string][] = [["siem", "SIEM"], ["tickets", "Tickets"], ["lookup", "Lookup"], ["queue", "Queue view"]];
/** Read in handlers only, never while drawing. */
const clock = () => Date.now();
const COLUMNS = ["rule.level", "rule.description", "agent.name"];

export function QueueTools({ paper, capstone, exam, answers, tickets, onTicket, onDecide, bar, note, submit, children }: {
  paper: QueuePaper; capstone: boolean; exam: boolean; answers: Record<string, QAnswer>; tickets: Tickets;
  /** Both stable: the SIEM is drawn again only when what it shows has changed, and an exam's clock ticks every second. */
  onTicket: (ref: string, t: Ticket) => void; onDecide: (ref: string, i: 0 | 1 | 2, v: string | null) => void;
  /** The attempt's own bar, with the tabs put in it. */ bar: (tabs: ReactNode) => ReactNode;
  note?: ReactNode; submit: (open: (ref: string) => void) => ReactNode; /** The queue view. */ children: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("siem");
  const [active, setActive] = useState<string | null>(null);
  const [seed, setSeed] = useState<SiemSeed>();
  const [look, setLook] = useState<{ q: string; n: number; /** The alert it was asked from. */ from: string }>();
  const [jump, setJump] = useState(0); // a link that led to another tab: the keyboard follows it
  const root = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null);
  const tops = useRef<Partial<Record<Tab, number>>>({});

  // On a narrow desk the page itself scrolls, so each tab keeps its own place in it.
  const go = (to: Tab, fresh = false) => {
    // Read from the page: the SIEM keeps the `go` of an earlier drawing, when another tab may have been in view.
    tops.current[(root.current?.dataset.qTools ?? tab) as Tab] = root.current?.closest("main")?.scrollTop ?? 0;
    if (fresh) { tops.current[to] = 0; setJump((n) => n + 1); }
    setTab(to);
  };
  useLayoutEffect(() => { root.current?.closest("main")?.scrollTo(0, tops.current[tab] ?? 0); }, [tab]);
  useEffect(() => { if (jump) { const p = root.current?.querySelector<HTMLElement>("[role=tabpanel]:not(.hidden)"); if (p && !p.contains(document.activeElement)) p.focus({ preventScroll: true }); } }, [jump]);
  // The queue view's own bar sticks under this one on a narrow desk, whatever height this has.
  useEffect(() => {
    const el = head.current!, o = new ResizeObserver(() => root.current?.style.setProperty("--q-bar", `${el.offsetHeight}px`));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const all = useMemo(() => paper.sets.flatMap((s) => s.alerts.map((a) => ({ ...a, client: s.client }))), [paper]);
  const earlier = useMemo(() => (paper.earlier ?? []).flatMap((s) => s.alerts), [paper]);
  const clients = useMemo(() => paper.sets.map((s) => s.client), [paper]);
  const { docs, indices } = useMemo(() => {
    const earlier = paper.earlier ?? [];
    // Each of the capstone's days is one set, so the days before this one are `earlier` in order.
    const now = paper.sets.map((s, i) => ({ id: capstone ? `alerts-day-${paper.part}` : `alerts-${i + 1}`, label: capstone ? `Day ${paper.part}, today` : s.client.name, set: s, today: true }));
    const past = earlier.map((s, i) => ({ id: `alerts-day-${i + 1}`, label: `Day ${i + 1}`, set: s, today: false }));
    const both = { id: "alerts-*", label: capstone ? "Every day so far" : "Both clients" };
    return {
      docs: [...past, ...now].flatMap((x) => x.set.alerts.map((a) => docOf(a, x.id, x.today))),
      // Two clients: both first, so that nobody takes one client's alerts for the whole queue.
      indices: [...(now.length > 1 ? [both] : []), ...now, ...past, ...(past.length ? [both] : [])].map(({ id, label }) => ({ id, label })),
    };
  }, [paper, capstone]);

  const find = (s: Omit<SiemSeed, "n">) => { setSeed({ ...s, n: (seed?.n ?? 0) + 1 }); go("siem", true); };
  const lookUp = (q: string, from: string) => { setLook((l) => ({ q, from, n: (l?.n ?? 0) + 1 })); go("lookup", true); };
  const has = (ref: string) => !!ticketOf(ref, tickets, answers, 0);
  // Evidence never goes to a ticket that is closed: the next alert is then in hand, and it has its own.
  const live = active && ticketOf(active, tickets, answers, 0)?.state !== "closed" ? active : null;
  /** Adds evidence to a ticket, opening it when there is none. False when the ticket is full. */
  const pin = (to: string, { field, text, from }: { field: string; text: string; from?: string }) => {
    const now = clock(), t = ticketOf(to, tickets, answers, now) ?? newTicket(now);
    const e: TicketEntry = { at: now, kind: "evidence", ...(from ? { from } : {}), field: field.slice(0, 200), text: text.length > MAX_ENTRY_TEXT ? `${text.slice(0, MAX_ENTRY_TEXT - 1)}\u2026` : text };
    if (t.entries.some((x) => x.kind === "evidence" && x.from === from && x.field === e.field && x.text === e.text)) return true;
    if (t.entries.length >= MAX_ENTRIES) return false;
    setActive(to);
    onTicket(to, { ...t, opened: t.opened || now, entries: [...t.entries, e] });
    return true;
  };
  const record = live ?? look?.from; // the ticket a client's record goes to
  const count = all.filter((x) => ticketOf(x.ref, tickets, answers, 0)).length;

  const siem = useMemo(() => (
    <Siem docs={docs} indices={indices} columns={COLUMNS} timeLabel="Time" seed={seed} tickets={{
      active: live, has, lookUp,
      open: (ref) => {
        setActive(ref);
        if (has(ref)) go("tickets", true);
        else onTicket(ref, newTicket(clock()));
      },
      pin: (from, field, text) => pin(live ?? from, { field, text, from }),
    }} />
    // eslint-disable-next-line react-hooks/exhaustive-deps -- everything the handlers read is in the list, or is read from the page when pressed
  ), [docs, indices, seed, live, tickets, answers, onTicket]);

  const tabs = (
    <div role="tablist" aria-label="Tools" data-q-tabs className="flex self-stretch max-sm:order-last max-sm:-mx-4 max-sm:basis-[calc(100%+32px)] max-sm:border-t max-sm:border-[var(--frame-hair)]">
      {TABS.map(([k, name], i) => (
        <button key={k} type="button" role="tab" id={`tool-${k}`} data-q-tool={k} aria-selected={tab === k} aria-controls={`tool-panel-${k}`} tabIndex={tab === k ? 0 : -1} onClick={() => go(k)}
          onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); const n = TABS[(i + d + 4) % 4][0]; go(n); document.getElementById(`tool-${n}`)?.focus(); } }}
          className={`focus-ring -mb-px flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[13px] font-medium [outline-offset:-3px] max-sm:flex-1 max-sm:px-1 ${tab === k ? "border-[var(--accent)] text-[var(--frame-ink)]" : "border-transparent text-[var(--frame-dim)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--frame-hover)] [@media(hover:hover)_and_(pointer:fine)]:hover:text-[var(--frame-ink)]"}`}>
          {name}{k === "tickets" && count > 0 && <span className="font-mono text-[12px] tabular-nums text-[#586688]"><span className="sr-only">, </span>{count}<span className="sr-only"> opened</span></span>}
        </button>
      ))}
    </div>
  );
  const panel = (k: Tab, body: ReactNode) => <div role="tabpanel" id={`tool-panel-${k}`} aria-labelledby={`tool-${k}`} tabIndex={-1} className={`${tab === k ? "" : "hidden"} min-w-0 outline-none @[1040px]:min-h-0 @[1040px]:flex-1`}>{body}</div>;

  return (
    <div ref={root} data-q-tools={tab} className="flex flex-col @[1040px]:h-full">
      <div ref={head} className="sticky top-0 z-20 @[1040px]:static">{bar(tabs)}</div>
      {panel("siem", siem)}
      {panel("tickets", <TicketDesk alerts={all} earlier={earlier} tickets={tickets} answers={answers} active={active} verdicts={paper.verdicts} priorities={paper.priorities} causes={paper.causes} exam={exam}
        onOpen={setActive} onChange={onTicket} onDecide={onDecide} onFind={find} onLookUp={lookUp} note={note} submit={submit(setActive)} />)}
      {panel("lookup", <Lookup clients={clients} alerts={all} seed={look} onFind={find} ticket={record ? { ref: record, fresh: !has(record), add: (field, text) => pin(record, { field, text }) } : null} />)}
      {panel("queue", children)}
    </div>
  );
}

const KIND: Record<TicketEntry["kind"], string> = { note: "Note", evidence: "Evidence", client: "Message to the client", reply: "The client\u2019s reply" };
/** The ticket of an alert in a marked attempt, as the learner left it. It was never marked, and says so. `alerts`: where a piece of evidence gets its time and host, as in the live ticket (tickets.tsx). */
export function TicketRecord({ t: stored, alerts }: { t: Ticket; alerts: QueueAlert[] }) {
  const t = settle(stored, Infinity); // a reply that was still on its way has come since
  return (
    <details data-q-ticket className="group/t mt-3 rounded-lg border border-[var(--frame-hair)] bg-white text-[13px]">
      <summary className="focus-ring flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg px-3 font-medium text-[var(--frame-ink)] max-md:min-h-11 [&::-webkit-details-marker]:hidden">Your ticket<span className="ml-auto text-[12px] font-normal text-[#586688]">{STATES.find(([k]) => k === t.state)?.[1]}, {t.entries.length} {t.entries.length === 1 ? "entry" : "entries"}</span></summary>
      <p className="m-0 border-t border-[var(--frame-hair)] px-3 py-2 text-[12px] leading-[1.45] text-slate-600">What you wrote in it was not marked. Its verdict, priority and cause are the answers above.</p>
      {t.entries.length > 0 && (
        <ol className="m-0 list-none p-0">
          {[...t.entries].sort((a, b) => a.at - b.at).map((e, i) => { const src = e.kind === "evidence" && e.from ? alerts.find((x) => x.ref === e.from)?.alert : undefined; return (
            <li key={i} className="border-t border-[var(--frame-hair)] px-3 py-2">
              <p className="m-0 text-[12px] font-semibold text-[#586688]">{KIND[e.kind]}{e.from && <span className="font-mono font-normal"> from {e.from}</span>}</p>
              {src && <p data-t-when className="m-0 flex flex-wrap gap-x-3 font-mono text-[12px] font-semibold text-[var(--frame-ink)]"><span className="sr-only">Happened </span><span>{utc(src.timestamp) ? `${utc(src.timestamp)!.slice(0, 10)} ${hms(src.timestamp)} UTC` : src.timestamp}</span><span>{hostOf(src) ?? `rule ${src.rule.id}`}</span></p>}
              {e.field && <p className="m-0 font-mono text-[12px] text-[#586688] [overflow-wrap:anywhere]">{e.field}</p>}
              <p className={`m-0 whitespace-pre-wrap leading-[1.5] text-[#0d1526] [overflow-wrap:anywhere] ${e.kind === "evidence" ? "font-mono text-[12.5px]" : ""}`}>{e.text}</p>
            </li>
          ); })}
        </ol>
      )}
    </details>
  );
}
