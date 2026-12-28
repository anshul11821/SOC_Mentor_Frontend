"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { OrgBadge } from "@/components/org-badge";
import { PIVOT_LABEL, hms, hostOf, pivotsOf, utc, type PivotKind } from "@/lib/alerts";
import { VERDICTS, type QAnswer, type QueueClient, type Verdict, type WazuhAlert } from "@/lib/soc";
import { MAX_ENTRIES, MAX_ENTRY_TEXT, OVERVIEWS, STATES, emptyDecisions, listed, newTicket, nextDue, overviewCounts, pending, related, sendToClient, ticketMatches, ticketOf, type Overview, type Ticket, type TicketEntry, type TicketState, type Tickets } from "@/lib/tickets";
import { Level, PRIORITY_MEANS, meansOf } from "./queue-screen";
import type { SiemSeed } from "./siem";

/*
 * The ticket desk: overviews on the left, a ticket's conversation in the middle, its decisions on the right
 * (docs/upgrade/TOOLS_SPEC.md section 5). The verdict, the priority and the cause ARE the queue's `answers`: this
 * screen writes them through onDecide and keeps no copy. Everything else in a ticket is the learner's own writing and
 * is never marked. Nothing here says whether a decision is right. Under 1040px of its container it is one pane at a time.
 */

export interface TicketDeskProps {
  alerts: { ref: string; alert: WazuhAlert; client: QueueClient }[]; /** The days before this one: evidence can come from them. */ earlier: { ref: string; alert: WazuhAlert }[]; tickets: Tickets; answers: Record<string, QAnswer>; active: string | null;
  verdicts: Verdict[]; priorities: string[]; causes: [string, string][]; exam: boolean;
  onOpen: (ref: string | null) => void; onChange: (ref: string, t: Ticket) => void; onDecide: (ref: string, i: 0 | 1 | 2, v: string | null) => void;
  /** Shows the SIEM with this search. */ onFind: (s: Omit<SiemSeed, "n">) => void; /** Shows Lookup with this address, host or account. */ onLookUp: (q: string, from: string) => void;
  /** The capstone's note, and the submit box, drawn by the queue. */ note?: ReactNode; submit: ReactNode;
}

type Pane = "list" | "ticket" | "side" | "note";
type Mode = "note" | "client";
const label = "text-[12px] font-semibold text-[#586688]";
const link = "focus-ring inline-flex min-h-7 items-center gap-1 rounded text-[12.5px] font-medium text-sky-800 underline decoration-[#9db6f3] underline-offset-[3px] hover:decoration-sky-800 max-md:min-h-11";
const hover = "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--frame-hover)]";
const seg = (on: boolean) => `focus-ring h-7 rounded px-2.5 text-[12px] font-medium max-md:h-11 ${on ? "bg-white text-[var(--frame-ink)] shadow-[inset_0_0_0_1px_#9db6f3]" : `text-[var(--frame-dim)] ${hover}`}`;
/** An internal note's edge, as ticket desks draw it: hatched, so that it is never taken for a message. */
const HATCH = { backgroundImage: "repeating-linear-gradient(135deg, #b9caf4 0 5px, #eaf0fe 5px 10px)" };
const DOCK = "pb-[calc(128px+env(safe-area-inset-bottom,0px))]"; // spelt out again where a prefix is needed
/** Read in handlers and in the first state only, never while drawing. */
const clock = () => Date.now();
/** The layout root, found by attribute and not by a ref, as in queue-screen.tsx: it is read in handlers handed to render helpers. */
const root = () => document.querySelector<HTMLElement>("[data-t-root]");
const stateName = (t: Ticket | null) => OVERVIEWS.find(([k]) => k === (t?.state ?? "none"))![1];
/** When the learner wrote something: their own clock, unlike an alert's time, which is the shift's and in UTC. */
const wrote = (at: number) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const stamp = (a: WazuhAlert) => { const t = utc(a.timestamp); return t ? `${t.slice(0, 10)} ${hms(a.timestamp)} UTC` : a.timestamp; };
const byKind = (a: WazuhAlert, kind: PivotKind) => pivotsOf(a).filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1));

/** One piece of the conversation: who, what kind, and its foot. */
function Article({ who, icon, foot, children }: { who: string; icon: string; foot?: ReactNode; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3 max-sm:gap-x-2">
      <span aria-hidden className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-white text-[var(--frame-dim)] shadow-[inset_0_0_0_1px_#c3cfe8]"><Icon name={icon} size={14} /></span>
      <div className="min-w-0">
        <p className="m-0 mb-1 text-[12.5px] font-semibold leading-7 text-[var(--frame-ink)]">{who}</p>
        {children}
        {foot && <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[12px] leading-[1.5] text-slate-600">{foot}</div>}
      </div>
    </li>
  );
}

/** A decision or the state: its name, its points, and a plain select, as in a ticket desk's own form. */
function Pick({ name, points, value, options, empty, disabled, onChange, data, children }: { name: string; points?: number; value: string; options: [string, string][]; empty: string; /** The empty line can be read and not chosen. */ disabled?: boolean; onChange: (v: string | null) => void; data: string; children?: ReactNode }) {
  return (
    <div className="mt-3 first:mt-0">
      <label className="block">
        <span className={`mb-1 flex items-baseline justify-between ${label}`}>{name}{points && <span className="font-normal">{points} points</span>}</span>
        <select data-t-pick={data} value={value} onChange={(e) => onChange(e.target.value || null)} className={`desk-input focus-ring h-9 w-full truncate rounded-md border bg-white pl-2 pr-7 text-[13px] text-[#0d1526] max-md:h-11 ${value ? "border-[var(--accent)]" : "border-[#c3cfe8]"}`}>
          <option value="" disabled={disabled}>{empty}</option>
          {options.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </label>
      {children}
    </div>
  );
}

export function TicketDesk({ alerts, earlier, tickets, answers, active, verdicts, priorities, causes, exam, onOpen, onChange, onDecide, onFind, onLookUp, note, submit }: TicketDeskProps) {
  const id = useId();
  const [now, setNow] = useState(clock);
  const [view, setView] = useState<Overview>("none");
  const [q, setQ] = useState("");
  // `view`: the overview a ticket was opened from keeps its row.
  const [at, setAt] = useState<{ ref: string | null; pane: Pane; view: Overview }>({ ref: active, pane: active ? "ticket" : "list", view: "none" });
  const [drafts, setDrafts] = useState<Record<string, { mode: Mode; text: string }>>({});
  const [gone, setGone] = useState<{ ref: string; entry: TicketEntry } | null>(null);
  const [allRelated, setAllRelated] = useState(false);
  if (at.ref !== active) { // opened from another tab: its conversation, in the overview that holds it
    const v = (active && ticketOf(active, tickets, answers, now)?.state) || "none";
    setAt({ ref: active, pane: active ? "ticket" : "list", view: v });
    if (active) { setView(v); setQ(""); }
  }
  const pane = at.pane;

  // A reply is stored when the message is sent and shown when its time has come.
  useEffect(() => {
    const due = nextDue(tickets, now);
    if (due === null) return;
    const t = setTimeout(() => setNow(clock()), Math.max(0, due - clock()) + 30);
    return () => clearTimeout(t);
  }, [tickets, now]);

  const all = alerts.map((x) => ({ ...x, t: ticketOf(x.ref, tickets, answers, now) }));
  const counts = overviewCounts(alerts.map((x) => x.ref), tickets, answers, now);
  const cur = all.find((x) => x.ref === active) ?? null;
  const finding = q.trim() !== "";
  const shown = all.filter((x) => (finding ? ticketMatches(q, x, x.t) : (x.t?.state ?? "none") === view || (x.ref === active && at.view === view)));
  const i = shown.findIndex((x) => x.ref === active);
  const manyClients = new Set(alerts.map((x) => x.client.name)).size > 1;

  /** Under the wide desk one pane fills the screen, so a new one starts at its top and takes the focus. */
  const show = (p: Pane, ref = active) => {
    setAt({ ref, pane: p, view: ref === active ? at.view : view });
    if ((root()?.clientWidth ?? 0) >= 1040) return;
    root()?.closest("main")?.scrollTo(0, 0);
    requestAnimationFrame(() => document.getElementById(`${id}-${p}`)?.focus({ preventScroll: true }));
  };
  const open = (ref: string) => { onOpen(ref); setAllRelated(false); show("ticket", ref); };
  const step = (d: number) => { const n = shown[i + d]; if (n) { open(n.ref); requestAnimationFrame(() => document.getElementById(`${id}-row-${n.ref}`)?.scrollIntoView({ block: "nearest" })); } };
  /** Every change starts from the ticket as it stands now, so a reply that has come is taken in with it. */
  const change = (f: (t: Ticket, now: number) => Ticket) => {
    if (!cur) return;
    const n = clock(), t = ticketOf(cur.ref, tickets, answers, n) ?? newTicket(n);
    onChange(cur.ref, f({ ...t, opened: t.opened || n }, n));
  };

  const draft = (active && drafts[active]) || { mode: "note" as Mode, text: "" };
  const write = (d: Partial<typeof draft>) => active && setDrafts((m) => ({ ...m, [active]: { ...draft, ...d } }));
  const need = draft.mode === "client" && !exam ? 2 : 1; // a message brings a reply with it
  const full = (cur?.t?.entries.length ?? 0) + need > MAX_ENTRIES;
  const send = () => {
    const text = draft.text.trim();
    if (!cur || !text || full) return;
    change((t, n) => (draft.mode === "client" ? sendToClient(t, cur.alert, cur.client, text, n, exam) : { ...t, entries: [...t.entries, { at: n, kind: "note", text }] }));
    write({ text: "" }); setGone(null);
  };

  const rowKeys = (e: React.KeyboardEvent<HTMLUListElement>) => {
    const d = e.key === "ArrowDown" || e.key === "j" ? 1 : e.key === "ArrowUp" || e.key === "k" ? -1 : 0;
    if (!d) return;
    const rows = [...e.currentTarget.querySelectorAll("button")], n = rows[rows.indexOf(document.activeElement as HTMLButtonElement) + d];
    e.preventDefault(); n?.focus();
  };

  const left = (
    <section id={`${id}-list`} tabIndex={-1} aria-label="Tickets" className={`${pane === "list" ? "flex" : "hidden @[1040px]:flex"} desk-scroll min-h-0 min-w-0 flex-col bg-[var(--sheet)] outline-none ${DOCK} @[1040px]:overflow-y-auto @[1040px]:border-r @[1040px]:border-[var(--frame-hair)]`}>
      <div className="shrink-0 border-b border-[var(--frame-hair)] p-2">
        <label className="relative block">
          <span className="sr-only">Search the tickets</span>
          <Icon name="search" size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#586688]" />
          <input data-t-search type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the tickets" className="desk-input focus-ring h-9 w-full rounded-md border border-[#c3cfe8] bg-white pl-8 pr-2 text-[13px] text-[#0d1526] placeholder:text-[#586688] max-md:h-11" />
        </label>
      </div>
      <nav aria-label="Overviews" className="shrink-0 border-b border-[var(--frame-hair)] py-1">
        {OVERVIEWS.map(([k, name]) => { const on = !finding && view === k; return (
          <button key={k} type="button" data-t-view={k} aria-pressed={on} onClick={() => { setQ(""); setView(k); }} className={`focus-ring flex h-8 w-full items-center gap-2 px-3 text-left text-[13px] [outline-offset:-2px] max-md:h-11 ${on ? "bg-white font-semibold text-[var(--frame-ink)] shadow-[inset_0_1px_0_var(--frame-hair),inset_0_-1px_0_var(--frame-hair)]" : `text-[var(--frame-dim)] ${hover}`}`}>
            <span className="min-w-0 flex-1 truncate">{name}</span><span className="font-mono text-[12px] tabular-nums">{counts[k]}</span>
          </button>
        ); })}
        {note && (
          <button type="button" data-t-note aria-pressed={pane === "note"} onClick={() => show("note")} className={`focus-ring mt-1 flex h-9 w-full items-center gap-2 border-t border-[var(--frame-hair)] px-3 pt-px text-left text-[13px] [outline-offset:-2px] max-md:h-11 ${pane === "note" ? "bg-white font-semibold text-[var(--frame-ink)]" : `text-[var(--frame-dim)] ${hover}`}`}><Icon name="edit" size={14} />Handover note</button>
        )}
      </nav>
      <div className="order-last shrink-0 px-2 pb-2 @[1040px]:order-none @[1040px]:border-b @[1040px]:border-[var(--frame-hair)]">{submit}</div>
      <h2 className={`m-0 shrink-0 px-3 pb-1 pt-2.5 ${label}`}>{finding ? `Found in every overview: ${shown.length}` : OVERVIEWS.find(([k]) => k === view)![1]}</h2>
      {shown.length === 0 && <p className="m-0 px-3 py-2 text-[13px] leading-[1.5] text-slate-600">{finding ? "No ticket or alert holds that text." : view === "none" ? "Every alert has a ticket." : "No ticket is in this overview."}</p>}
      <ul onKeyDown={rowKeys} data-t-list className="m-0 shrink-0 list-none border-t border-[var(--frame-hair)] p-0">
        {shown.map((x, n) => { const here = x.ref === active; return (
          <li key={x.ref} className="border-b border-[var(--frame-hair)]">
            {manyClients && shown[n - 1]?.client.name !== x.client.name && <p className="m-0 flex items-center gap-2 border-b border-[var(--frame-hair)] bg-[#e9effd] px-3 py-1.5 text-[12px] font-semibold text-[var(--frame-ink)]"><OrgBadge name={x.client.name} size={16} /><span className="min-w-0 truncate">{x.client.name}</span></p>}
            <button type="button" id={`${id}-row-${x.ref}`} data-t-row={x.ref} aria-current={here || undefined} title={x.alert.rule.description} onClick={() => open(x.ref)} className={`focus-ring block w-full px-3 py-1.5 text-left [outline-offset:-2px] max-md:py-2.5 ${here ? "bg-white shadow-[inset_0_0_0_1px_#9db6f3]" : hover}`}>
              <span className="flex items-center gap-2 text-[12px] leading-[18px]">
                <span className={`font-mono font-semibold ${here ? "text-sky-800" : "text-[var(--frame-ink)]"}`}>{x.ref}</span>
                <span className="font-mono tabular-nums text-[var(--frame-dim)]">{hms(x.alert.timestamp)}</span><Level n={x.alert.rule.level} />
                {(finding || (x.t?.state ?? "none") !== view) && <span className="ml-auto truncate text-[#586688]">{stateName(x.t)}</span>}
              </span>
              <span className={`mt-0.5 block truncate text-[13px] leading-[1.4] ${here ? "font-medium text-[#0d1526]" : "text-slate-800"}`}>{x.alert.rule.description}</span>
            </button>
          </li>
        ); })}
      </ul>
    </section>
  );

  const entryOf = (e: TicketEntry, n: number) => {
    const time = <span>{e.kind === "evidence" ? "Added " : ""}{wrote(e.at)}, your time</span>;
    const remove = <button type="button" data-t-remove onClick={() => { change((t) => ({ ...t, entries: t.entries.filter((_, k) => k !== n) })); setGone({ ref: cur!.ref, entry: e }); }} className={link}><Icon name="trash" size={12} />Remove</button>;
    const text = "m-0 whitespace-pre-wrap text-[14px] leading-[1.55] text-[#0d1526] [overflow-wrap:anywhere]";
    if (e.kind === "note") return <Article key={n} who="Your note" icon="user" foot={<><span>Internal note, the client cannot see it</span>{time}{remove}</>}><div style={HATCH} className="rounded-lg p-[5px]"><p className={`${text} rounded bg-white px-3.5 py-2.5`}>{e.text}</p></div></Article>;
    // When and where it happened comes from the alert it was taken from, so that whoever takes the ticket over can put the evidence in order.
    const src = e.from ? alerts.find((x) => x.ref === e.from)?.alert ?? earlier.find((x) => x.ref === e.from)?.alert : undefined;
    if (e.kind === "evidence") return (
      <Article key={n} who={e.from ? "Evidence" : "Evidence, from the client\u2019s records"} icon="pin" foot={<><span>The client cannot see it</span>{time}{e.from && <button type="button" data-t-from={e.from} onClick={() => onFind({ open: e.from })} className={link}><span>From <span className="font-mono">{e.from}</span>, open in the SIEM</span></button>}{remove}</>}>
        <dl className="m-0 rounded-lg border border-[#c3cfe8] bg-white px-3.5 py-2 font-mono text-[12.5px] leading-[1.55]">{src && <div data-t-when className="mb-1.5 flex flex-wrap gap-x-4 border-b border-[var(--frame-hair)] pb-1.5 font-semibold text-[var(--frame-ink)]"><dt className="sr-only">Happened</dt><dd className="m-0">{stamp(src)}</dd><dd className="m-0">{hostOf(src) ?? `rule ${src.rule.id}`}</dd></div>}<dt className="text-[#586688] [overflow-wrap:anywhere]">{e.field ?? "value"}</dt><dd className="m-0 whitespace-pre-wrap text-[#0d1526] [overflow-wrap:anywhere]">{e.text}</dd></dl>
      </Article>
    );
    const reply = e.kind === "reply";
    return <Article key={n} who={reply ? `IT contact, ${cur!.client.name}` : "Your message to the client"} icon={reply ? "users" : "send"} foot={<>{reply && <span>Written by the platform. It never tells you the answer.</span>}{time}</>}><p className={`${text} rounded-lg border px-3.5 py-2.5 ${reply ? "border-[#c3cfe8] bg-white" : "border-[#c9d7f8] bg-[#e9effd]"}`}>{e.text}</p></Article>;
  };

  const ticket = cur && (() => {
    const a = cur.alert, host = hostOf(a), agent = [a.agent?.name, a.agent?.ip].filter(Boolean).join(" "), own = host?.toLowerCase() === a.agent?.name?.toLowerCase();
    const entries = (cur.t?.entries ?? []).map((e, n) => ({ e, n })).filter(({ e }) => !pending(e)).sort((x, y) => x.e.at - y.e.at);
    const facts: [string, string[]][] = [
      ["Time", [stamp(a)]], ["Host", [!host ? "none named" : own ? agent : [host, cur.client.devices.find((d) => d.host.toLowerCase() === host.toLowerCase())?.ip].filter(Boolean).join(" ")]], ["Collector", own || !agent ? [] : [agent]],
      ["Rule", [`${a.rule.id}, level ${a.rule.level}`]], ["Location", [a.location ?? "not given"]], ["Accounts", byKind(a, "user")], ["Addresses", byKind(a, "address")],
    ];
    return (
      <>
        <header className="border-b border-[var(--frame-hair)] pb-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-slate-600">
            <span className="rounded bg-[#e1e9fc] px-1.5 py-0.5 font-mono font-medium leading-none text-sky-800">{cur.ref}</span>
            <span data-t-state className="font-semibold text-[var(--frame-ink)]">{stateName(cur.t)}</span>
            {manyClients && <span className="flex items-center gap-1.5"><OrgBadge name={cur.client.name} size={16} />{cur.client.name}</span>}
            <span className="ml-auto flex gap-1">
              <button type="button" aria-label="The ticket before, in this list" title="The ticket before, in this list" disabled={i <= 0} onClick={() => step(-1)} className="desk-btn desk-btn-secondary focus-ring !h-8 !px-2 max-md:!h-11 max-md:!px-3.5"><Icon name="chevronLeft" size={14} /></button>
              <button type="button" data-t-next aria-label="The next ticket in this list" title="The next ticket in this list" disabled={i >= shown.length - 1} onClick={() => step(1)} className="desk-btn desk-btn-secondary focus-ring !h-8 !px-2 max-md:!h-11 max-md:!px-3.5"><Icon name="chevronRight" size={14} /></button>
            </span>
          </div>
          <h2 className="m-0 mt-1.5 text-[18px] font-semibold leading-[1.35] tracking-[-0.01em] text-[#0d1526] [overflow-wrap:anywhere] [text-wrap:pretty]">{a.rule.description}</h2>
          <p className="m-0 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12.5px] text-slate-600"><span>{host ?? `through ${a.agent?.name ?? "no agent"}`}</span><span>{stamp(a)}</span></p>
          {!cur.t && <p className="m-0 mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] leading-[1.5] text-slate-700"><button type="button" data-t-create onClick={() => change((t) => t)} className="desk-btn desk-btn-primary focus-ring">Open a ticket</button><span className="min-w-0 flex-1 basis-[220px]">A note, evidence or a decision opens it as well.</span></p>}
        </header>
        <ol aria-label="Conversation" className="m-0 mt-4 grid list-none gap-4 p-0">
          <Article who="Alert, added automatically" icon="bell" foot={<button type="button" data-t-siem onClick={() => onFind({ open: cur.ref })} className={link}><Icon name="search" size={12} />Open in the SIEM</button>}>
            <div className="rounded-lg border border-[#c3cfe8] bg-white px-3.5 py-2.5">
              <dl className="m-0 grid grid-cols-[76px_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-[12.5px] leading-[1.55]">
                {facts.filter(([, v]) => v.length).map(([k, v]) => <div key={k} className="contents"><dt className="text-[#586688]">{k}</dt><dd className="m-0 font-mono text-[#0d1526] [overflow-wrap:anywhere]">{v.join(", ")}</dd></div>)}
              </dl>
              {a.full_log && <pre tabIndex={0} aria-label="Raw log" className="focus-ring m-0 mt-2 max-h-36 overflow-auto whitespace-pre-wrap border-t border-[var(--frame-hair)] pt-2 font-mono text-[12.5px] leading-[1.55] text-[#0d1526] [overflow-wrap:anywhere]">{a.full_log}</pre>}
            </div>
          </Article>
          {entries.map(({ e, n }) => entryOf(e, n))}
        </ol>
        <p role="status" className="m-0 text-[13px] text-slate-600">{cur.t?.entries.some(pending) && <span className="block pl-10 pt-3">Sent. The reply is on its way.</span>}</p>
        {gone?.ref === cur.ref && <p className="m-0 mt-2 flex items-center gap-3 pl-10 text-[13px] text-slate-700">Removed.{(cur.t?.entries.length ?? 0) < MAX_ENTRIES && <button type="button" data-t-undo onClick={() => { const back = gone.entry; change((t) => ({ ...t, entries: [...t.entries, back] })); setGone(null); }} className={link}>Put it back</button>}</p>}

        <form data-t-write onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-5 sm:pl-10">
          <div role="group" aria-label="What you are writing" className="mb-1.5 flex flex-wrap gap-1">
            {([["note", "Internal note"], ["client", "Message to the client"]] as [Mode, string][]).map(([k, name]) => <button key={k} type="button" data-t-mode={k} aria-pressed={draft.mode === k} onClick={() => write({ mode: k })} className={seg(draft.mode === k)}>{name}</button>)}
          </div>
          <div style={draft.mode === "note" ? HATCH : undefined} className={`rounded-lg p-[5px] ${draft.mode === "note" ? "" : "bg-[#d5e0fb]"}`}>
            <textarea data-t-text aria-label={draft.mode === "note" ? "Internal note" : "Message to the client"} aria-describedby={`${id}-hint`} rows={3} maxLength={MAX_ENTRY_TEXT} placeholder={draft.mode === "note" ? "For example: Checked the sign-in log for a.example. Six failures, then a success from the same address. Next: confirm with the user." : "For example: We saw a sign-in to a.example from a new country at 09:14 UTC. Please tell us if this was the user. Until then we are watching the account."} value={draft.text} onChange={(e) => write({ text: e.target.value })}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }} className="desk-input focus-ring block w-full resize-y rounded border-0 bg-white px-3 py-2 text-[14px] leading-[1.55] text-[#0d1526] placeholder:text-slate-500" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <button type="submit" data-t-send disabled={!draft.text.trim() || full} className="desk-btn desk-btn-primary focus-ring">{draft.mode === "note" ? "Add note" : "Send to the client"}</button>
            <span id={`${id}-hint`} className="min-w-0 flex-1 basis-[200px] text-[12px] leading-[1.5] text-slate-600">{full ? `A ticket holds ${MAX_ENTRIES} entries. Remove a note or a piece of evidence to write more.` : draft.mode === "note" ? <>The client cannot see it. Not saved until you add it.<span className="max-md:hidden"> Ctrl+Enter adds it.</span></> : <>{exam ? "It is kept in the ticket. No client answers during the exam." : "It cannot be taken back once it is sent."} Not saved until you send it.<span className="max-md:hidden"> Ctrl+Enter sends it.</span></>}</span>
          </div>
        </form>
      </>
    );
  })();

  const side = cur && (() => {
    const [v, p, c] = answers[cur.ref] ?? [null, null, null];
    const empty = emptyDecisions(answers[cur.ref]);
    const rel = related(cur.ref, alerts, (r) => !!all.find((x) => x.ref === r)?.t);
    const host = hostOf(cur.alert), own = host?.toLowerCase() === cur.alert.agent?.name?.toLowerCase();
    const finds: [PivotKind, string, Omit<SiemSeed, "n">][] = [
      ...(host ? [["host", host, { filters: [{ field: own ? "agent.name" : "predecoder.hostname", value: host, not: false }] }] as [PivotKind, string, Omit<SiemSeed, "n">]] : []),
      ...(["user", "address"] as PivotKind[]).flatMap((k) => byKind(cur.alert, k).map((x): [PivotKind, string, Omit<SiemSeed, "n">] => [k, x, { q: `"${x}"` }])),
    ];
    const means = "m-0 mt-1 text-[12px] leading-[1.45] text-slate-600";
    return (
      <div data-t-side={cur.ref}>
        <h2 className="m-0 text-[14px] font-semibold text-[var(--frame-ink)]">Ticket <span className="font-mono">{cur.ref}</span></h2>
        <p className="m-0 mb-3 mt-0.5 text-[12px] leading-[1.45] text-slate-600">Only the verdict, the priority and what settles it are marked.</p>
        <Pick name="State" data="state" value={cur.t?.state ?? ""} empty="No ticket yet" disabled options={STATES} onChange={(s) => s && change((t) => ({ ...t, state: s as TicketState }))}>
          <div role="status">
            {cur.t?.state === "closed" && empty.length > 0 && <p data-t-empty className="m-0 mt-1 text-[12px] leading-[1.45] text-amber-800">Closed with {listed(empty)} still empty. An empty decision is marked wrong.</p>}
            {cur.t?.state === "closed" && !exam && v === "TP" && <p data-t-nudge className={means}>An L1 escalates a true positive, unless a control already stopped it.</p>}
          </div>
        </Pick>
        <Pick name="Verdict" points={60} data="verdict" value={v ?? ""} empty="Choose the verdict…" options={VERDICTS.filter(([k]) => verdicts.includes(k))} onChange={(x) => onDecide(cur.ref, 0, x)}>{v && <p className={means}>{meansOf(v as Verdict)}</p>}</Pick>
        <Pick name="Priority" points={20} data="priority" value={p ?? ""} empty="Choose the priority…" options={priorities.map((k) => [k, k])} onChange={(x) => onDecide(cur.ref, 1, x)}>{p && <p className={means}>{PRIORITY_MEANS[p]}</p>}</Pick>
        <Pick name="What settles it" points={20} data="cause" value={c ?? ""} empty="Choose the cause…" options={causes} onChange={(x) => onDecide(cur.ref, 2, x)}>{/* The select cuts a long one short. */}{(causes.find(([k]) => k === c)?.[1].length ?? 0) > 30 && <p className={means}>{causes.find(([k]) => k === c)![1]}</p>}</Pick>
        <details className="group/m mt-3 border-y border-[var(--frame-hair)]">
          <summary className="focus-ring flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-[12.5px] font-medium text-[var(--frame-ink)] max-md:min-h-11 [&::-webkit-details-marker]:hidden"><Icon name="chevronRight" size={13} className="shrink-0 text-[#586688] group-open/m:rotate-90" />What the choices mean</summary>
          <dl className="m-0 grid gap-1.5 pb-2.5 text-[12px] leading-[1.45] text-slate-700">
            {VERDICTS.filter(([k]) => verdicts.includes(k)).map(([k, name]) => <div key={k}><dt className="font-semibold text-[#0d1526]">{name}</dt><dd className="m-0">{meansOf(k)}</dd></div>)}
            {priorities.map((k) => <div key={k} className="flex gap-2"><dt className="font-mono font-semibold text-[#0d1526]">{k}</dt><dd className="m-0">{PRIORITY_MEANS[k]}</dd></div>)}
          </dl>
        </details>

        <h3 className={`m-0 mt-4 ${label}`}>Search the SIEM for</h3>
        <ul className="m-0 mt-1 list-none p-0">{finds.map(([k, x, s]) => (
          <li key={`${k}${x}`} className="-mx-1.5 flex"><button type="button" data-t-find={`${k}:${x}`} onClick={() => onFind(s)} className={`focus-ring flex min-h-7 min-w-0 flex-1 items-center gap-2 rounded px-1.5 text-left text-[12.5px] max-md:min-h-11 ${hover}`}><span className="shrink-0 text-slate-600">{PIVOT_LABEL[k]}</span><span className="min-w-0 truncate font-mono font-medium text-sky-800" title={x}>{x}</span></button><button type="button" data-t-lookup={x} onClick={() => onLookUp(x, cur.ref)} aria-label={`Look up ${x} in the client\u2019s records`} className={`focus-ring min-h-7 shrink-0 rounded px-1.5 text-[12px] font-medium text-sky-800 max-md:min-h-11 ${hover}`}>Look up</button></li>
        ))}</ul>

        <h3 className={`m-0 mt-4 flex justify-between ${label}`}>Related tickets<span className="font-mono font-normal tabular-nums">{rel.length}</span></h3>
        {rel.length === 0 && <p className={means}>No other alert here shares its host, a user or an address.</p>}
        <ul data-t-related className="m-0 mt-1 list-none p-0">{(allRelated ? rel : rel.slice(0, 6)).map((x) => (
          <li key={x.ref} className="border-t border-[var(--frame-hair)]"><button type="button" onClick={() => open(x.ref)} title={x.alert.rule.description} className={`focus-ring -mx-1.5 block w-[calc(100%+12px)] rounded px-1.5 py-1.5 text-left [outline-offset:-2px] max-md:min-h-11 ${hover}`}>
            <span className="flex items-baseline gap-2 text-[12px]"><span className="font-mono font-semibold text-sky-800">{x.ref}</span><span className="font-mono tabular-nums text-[var(--frame-dim)]">{hms(x.alert.timestamp)}</span><span className="ml-auto truncate text-[#586688]">{stateName(ticketOf(x.ref, tickets, answers, now))}</span></span>
            <span className="block truncate text-[12.5px] leading-[1.45] text-slate-800">{x.alert.rule.description}</span>
            <span className="block truncate text-[12px] text-slate-600">{x.shared.map((k) => k.replace(/^(\w+):/, (_, kind: PivotKind) => `${PIVOT_LABEL[kind]} `)).join(", ")}</span>
          </button></li>
        ))}</ul>
        {rel.length > 6 && <button type="button" onClick={() => setAllRelated(!allRelated)} className={link}>{allRelated ? "Show the first 6" : `Show all ${rel.length}`}</button>}
      </div>
    );
  })();

  const noting = pane === "note" && !!note;
  return (
    <div data-t-root className="@container min-w-0 @[1040px]:h-full">
      <div className="min-w-0 @[1040px]:grid @[1040px]:h-full @[1040px]:min-h-0 @[1040px]:grid-cols-[300px_minmax(0,1fr)_288px]">
        {left}
        <section id={`${id}-${noting ? "note" : "ticket"}`} tabIndex={-1} aria-label={noting ? "Handover note" : cur ? `Ticket ${cur.ref}` : "Ticket"} className={`${pane === "ticket" || noting ? "" : "hidden @[1040px]:block"} desk-scroll min-w-0 px-4 pt-4 outline-none ${DOCK} @[1040px]:overflow-y-auto @[1040px]:px-6 ${noting || !cur ? "@[1040px]:col-span-2" : ""}`}>
          <div className="mx-auto max-w-[820px]">
            {noting ? note : ticket ?? <p className="m-0 max-w-[56ch] text-[14px] leading-[1.6] text-slate-700">Choose an alert on the left. Its ticket holds what you found, what you asked the client, and what you decided.</p>}
          </div>
        </section>
        {cur && !noting && <aside id={`${id}-side`} tabIndex={-1} aria-label={`Decisions for ${cur.ref}`} className={`${pane === "side" ? "" : "hidden @[1040px]:block"} desk-scroll min-w-0 bg-[var(--sheet)] px-4 pt-4 outline-none ${DOCK} @[1040px]:overflow-y-auto @[1040px]:border-l @[1040px]:border-[var(--frame-hair)]`}>{side}</aside>}
      </div>
      {/* One pane at a time: the way back and on. It stops short of the AI mentor's button at the right, as the queue's foot does. */}
      {pane !== "list" && (
        <div data-t-foot className="sticky bottom-[var(--q-dock,64px)] z-10 flex items-center gap-2 border-t border-[var(--frame-hair)] bg-white px-3 py-2 max-md:pr-[88px] @[1040px]:hidden">
          <button type="button" data-t-back onClick={() => show(pane === "side" ? "ticket" : "list")} className="desk-btn desk-btn-secondary focus-ring"><Icon name="arrowLeft" size={14} />{pane === "side" ? "Ticket" : "Tickets"}</button>
          {pane === "ticket" && cur && <button type="button" data-t-decide onClick={() => show("side")} className="desk-btn desk-btn-primary focus-ring min-w-0 flex-1">Decide</button>}
        </div>
      )}
    </div>
  );
}
