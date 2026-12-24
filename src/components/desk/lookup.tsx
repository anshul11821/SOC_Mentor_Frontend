"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { OrgBadge } from "@/components/org-badge";
import type { QueueClient, WazuhAlert } from "@/lib/soc";
import { lookup } from "@/lib/tickets";
import { ClientCard, ClientRecords } from "./queue-screen";
import type { SiemSeed } from "./siem";

/*
 * Lookup: whose an address, a host or an account is, from the client's own records, and what the alerts say of it
 * (docs/upgrade/TOOLS_SPEC.md section 5). No reputation: it never says that anything is good or bad.
 */

export interface LookupProps {
  clients: QueueClient[]; alerts: { ref: string; alert: WazuhAlert }[]; seed?: { q: string; n: number }; onFind: (s: Omit<SiemSeed, "n">) => void;
  /** The ticket a record can be added to, null when none is in hand. `fresh`: it is opened by that. `add` gives false when it is full. */
  ticket: { ref: string; fresh: boolean; add: (field: string, text: string) => boolean } | null;
}

const when = (iso: string) => iso.replace("T", " ").replace(/\.\d+Z$/, "");

export function Lookup({ clients, alerts, seed, onFind, ticket }: LookupProps) {
  const [text, setText] = useState(seed?.q ?? "");
  const [asked, setAsked] = useState(seed?.q ?? "");
  const [jump, setJump] = useState(seed?.n);
  if (seed && seed.n !== jump) { setJump(seed.n); setText(seed.q); setAsked(seed.q); } // a new jump from another tab replaces what is here
  const [added, setAdded] = useState<string[]>([]), [full, setFull] = useState("");
  const r = lookup(asked, clients, alerts);
  const facts = r?.clients.some((c) => c.found.length > 0);
  const h2 = "m-0 text-[14px] font-semibold text-[var(--frame-ink)]";
  return (
    <div data-l-root className="desk-scroll @container min-w-0 @[1040px]:h-full @[1040px]:overflow-y-auto bg-[var(--sheet)] px-4 pb-[calc(128px+env(safe-area-inset-bottom,0px))] pt-4 @[1040px]:px-6">
      <div className="mx-auto max-w-[1080px]">
        <form role="search" onSubmit={(e) => { e.preventDefault(); setAsked(text); }}>
          <label htmlFor="lookup-q" className={h2}>Look up an address, a host or an account</label>
          <p id="lookup-help" className="m-0 mt-0.5 text-[12.5px] leading-[1.5] text-slate-600">It reads the client&rsquo;s own records and the alerts here. It holds no reputation and gives no opinion.</p>
          <div className="mt-2 flex gap-2">
            <input id="lookup-q" data-l-q type="search" value={text} onChange={(e) => setText(e.target.value)} aria-describedby="lookup-help" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={200} className="desk-input focus-ring h-9 min-w-0 max-w-[520px] flex-1 rounded-md border border-[#c3cfe8] bg-white px-3 font-mono text-[13px] text-[#0d1526] max-md:h-11" />
            <button type="submit" className="desk-btn desk-btn-primary focus-ring"><Icon name="search" size={14} />Look up</button>
          </div>
        </form>

        <div role="status" data-l-result>
          {asked.trim() && !r && <p className="m-0 mt-4 text-[13.5px] text-slate-700">Type at least two characters.</p>}
          {r && (
            <section aria-label={`What is known of ${r.q}`} className="mt-4 rounded-lg border border-[var(--frame-hair)] bg-white">
              <h2 className="m-0 border-b border-[var(--frame-hair)] px-4 py-2.5 font-mono text-[14px] font-semibold text-[#0d1526] [overflow-wrap:anywhere]">{asked.trim()}</h2>
              {facts && !ticket && <p className="m-0 border-b border-[var(--frame-hair)] px-4 py-2 text-[12.5px] leading-[1.5] text-slate-600">To add a record to a ticket, open the ticket first.</p>}
              {full && full === ticket?.ref && <p role="alert" className="m-0 border-b border-[var(--frame-hair)] px-4 py-2 text-[13px] text-amber-900">Not added. Ticket {full} is full. Remove a note or a piece of evidence from it first.</p>}
              {r.clients.map(({ client, found }) => (
                <div key={client.tenant} className="border-b border-[var(--frame-hair)] px-4 py-2.5">
                  {clients.length > 1 && <p className="m-0 mb-1.5 flex items-center gap-2 text-[12.5px] font-semibold text-[var(--frame-ink)]"><OrgBadge name={client.name} size={16} />{client.name}</p>}
                  {found.length === 0 ? <p className="m-0 text-[13.5px] leading-[1.5] text-slate-800">{r.kind === "address" ? "Not an address of this client." : !client.records ? "No agent or device of this client has this name. This client sent no change calendar, travel notices or list of service accounts." : "No agent, device, service account, travel notice or planned change of this client has this name."}</p> : (
                    <dl className="m-0 grid gap-x-4 gap-y-1.5 text-[13px] leading-[1.5] @[640px]:grid-cols-[130px_minmax(0,1fr)]">
                      {found.map((f) => { const field = `${f.what} ${f.id}`, key = `${ticket?.ref} ${field}`, done = added.includes(key); return (
                        <div key={`${field}${f.text}`} className="contents">
                          <dt className="text-[#586688] max-[639px]:text-[12px]">{f.what}</dt>
                          <dd className="m-0 flex flex-wrap items-start justify-between gap-x-4 text-slate-800">
                            <span className="min-w-0 flex-1 basis-[240px] [overflow-wrap:anywhere]"><span className="font-mono text-[12.5px] font-semibold text-[#0d1526]">{f.id}</span><span className="block">{f.text}</span></span>
                            {ticket && <button type="button" data-l-add={f.id} onClick={() => { const ok = ticket.add(field, f.text); setFull(ok ? "" : ticket.ref); if (ok) setAdded((x) => [...x, key]); }} aria-label={`${done ? "Added" : "Add"} ${field} to ${ticket.fresh ? "a new ticket, " : ""}${ticket.ref}`} className="focus-ring -ml-2 inline-flex h-7 shrink-0 items-center gap-1.5 rounded px-2 text-[12px] font-medium text-sky-800 hover:bg-[var(--frame-hover)] max-sm:h-11 pointer-coarse:h-11"><Icon name={done ? "check" : "paperclip"} size={13} />{done ? "Added to" : ticket.fresh ? "Add to new ticket" : "Add to"} {ticket.ref}</button>}
                          </dd>
                        </div>
                      ); })}
                    </dl>
                  )}
                </div>
              ))}
              {r.training && <p className="m-0 border-b border-[var(--frame-hair)] px-4 py-2.5 text-[13.5px] leading-[1.5] text-slate-800">A training address. No public register holds it, so look at what it did in the SIEM.</p>}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 text-[13px] text-slate-800">
                {r.refs.length === 0 ? <p className="m-0">No alert here names it{r.also.length ? `, or ${r.also.join(" or ")}` : ""}.</p> : (
                  <>
                    <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1">
                      {([[`Alerts that name it${r.also.length ? ` or ${r.also.join(", ")}` : ""}`, String(r.refs.length)], ["First (UTC)", when(r.first!)], ["Last (UTC)", when(r.last!)]] as const).map(([k, v]) => <div key={k}><dt className="text-[12px] text-[#586688]">{k}</dt><dd className="m-0 font-mono text-[13px] tabular-nums text-[#0d1526]">{v}</dd></div>)}
                    </dl>
                    <button type="button" data-l-find onClick={() => onFind({ q: [r.q, ...r.also].map((x) => `"${x}"`).join(" or ") })} className="desk-btn desk-btn-secondary focus-ring">Show {r.refs.length === 1 ? "it" : "them"} in the SIEM</button>
                  </>
                )}
              </div>
            </section>
          )}
        </div>

        {clients.map((c, i) => (
          <section key={c.tenant} aria-label={`Records of ${c.name}`} className="mt-5">
            <ClientCard c={c} open={clients.length === 1} />
            {c.records && <ClientRecords r={c.records} id={`lookup-${i}`} />}
          </section>
        ))}
      </div>
    </div>
  );
}
