import type { QAnswer, QueueClient, WazuhAlert } from "./soc";
import { leaves, pivotsOf, utc } from "./alerts.ts"; // the ending is spelt out so that node can run this file's demo()

/**
 * A ticket is what the learner carries evidence to. It has no mark of its own: its verdict, priority and cause are the
 * queue's `answers`, and only those are marked (docs/upgrade/TOOLS_SPEC.md). Its number is its alert's reference.
 */
export type TicketState = "open" | "waiting" | "escalated" | "closed";
export interface TicketEntry { /** Epoch ms. A client's reply is stored at once with a later time and shown when it has come. */ at: number; kind: "note" | "client" | "reply" | "evidence"; text: string; field?: string; /** Evidence: the alert it came from. */ from?: string }
export interface Ticket { opened: number; state: TicketState; entries: TicketEntry[] }
export type Tickets = Record<string, Ticket>;

export const STATES: [TicketState, string][] = [["open", "Open"], ["waiting", "Waiting for client"], ["escalated", "Escalated to L2"], ["closed", "Closed"]];
export type Overview = "none" | TicketState;
export const OVERVIEWS: [Overview, string][] = [["none", "No ticket yet"], ...STATES];
/** The server's limits for one ticket (backend/app/queues.py EntryIn, TicketIn). */
export const MAX_ENTRIES = 60, MAX_ENTRY_TEXT = 2000;
/** How long the client takes to answer. */
const REPLY_MS = 6000;
/** Marks a reply that has not been taken in yet, in the entry's own `field`, so that a learner who sets "Waiting" by hand afterwards keeps it. */
const DUE = "due";
type Placed = { ref: string; alert: WazuhAlert };

export const newTicket = (now: number): Ticket => ({ opened: now, state: "open", entries: [] });
/** Still on its way: never drawn. */
export const pending = (e: TicketEntry) => e.kind === "reply" && e.field === DUE;
/** The ticket as it stands at `now`: a reply whose time has come is in, and the state it was waiting in is open again. The order of the entries does not change. */
export function settle(t: Ticket, now: number): Ticket {
  if (!t.entries.some((e) => pending(e) && e.at <= now)) return t;
  const entries = t.entries.map((e): TicketEntry => (pending(e) && e.at <= now ? { at: e.at, kind: e.kind, text: e.text } : e));
  return { ...t, entries, state: t.state === "waiting" && !entries.some(pending) ? "open" : t.state };
}
/** When the next reply comes, or null. */
export const nextDue = (tickets: Tickets, now: number) => Object.values(tickets).flatMap((t) => t.entries).filter((e) => pending(e) && e.at > now).reduce<number | null>((m, e) => (m === null || e.at < m ? e.at : m), null);

/** An alert's ticket. One that was decided in the queue view and has no stored ticket counts as open (`opened` is 0). */
export const ticketOf = (ref: string, tickets: Tickets, answers: Record<string, QAnswer>, now: number): Ticket | null =>
  tickets[ref] ? settle(tickets[ref], now) : answers[ref]?.some((v) => v !== null && v !== undefined) ? newTicket(0) : null;

export function overviewCounts(refs: string[], tickets: Tickets, answers: Record<string, QAnswer>, now: number): Record<Overview, number> {
  const n: Record<Overview, number> = { none: 0, open: 0, waiting: 0, escalated: 0, closed: 0 };
  for (const r of refs) n[ticketOf(r, tickets, answers, now)?.state ?? "none"] += 1;
  return n;
}

/** The decisions of an answer that are still empty, in words. */
export const emptyDecisions = (a?: QAnswer) => ["the verdict", "the priority", "what settles it"].filter((_, i) => (a?.[i] ?? null) === null);
export const listed = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);

/** The ticket search: the reference, the rule, the host, the names and addresses, and what the learner wrote. */
export const ticketMatches = (q: string, x: Placed, t: Ticket | null) =>
  [x.ref, x.alert.rule.description, ...pivotsOf(x.alert), ...(t?.entries.filter((e) => !pending(e)).map((e) => `${e.field ?? ""} ${e.text}`) ?? [])].join("\n").toLowerCase().includes(q.trim().toLowerCase());

/** The other alerts that share the host, a user or an address with this one: those with a ticket first, then as they fired. */
export function related(ref: string, alerts: Placed[], hasTicket: (ref: string) => boolean): (Placed & { shared: string[] })[] {
  const me = alerts.find((x) => x.ref === ref);
  const mine = new Set(me ? pivotsOf(me.alert) : []);
  return alerts.filter((x) => x.ref !== ref).map((x) => ({ ref: x.ref, alert: x.alert, shared: pivotsOf(x.alert).filter((k) => mine.has(k)) })).filter((x) => x.shared.length)
    .sort((a, b) => Number(hasTicket(b.ref)) - Number(hasTicket(a.ref))); // sort is stable: the alerts come in the order they fired
}

// ── The client ───────────────────────────────────────────────────────────────────────────────────────────────────────

const esc = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The value as a whole word, as the SIEM's own search has it (lib/siem.ts phraseAt): 10.1.5.2 is not in 10.1.5.23. */
const names = (text: string, v: string) => new RegExp(`(?<![\\p{L}\\p{N}_])${esc(v)}(?![\\p{L}\\p{N}_])`, "iu").test(text);
/** An account as people write it: "Annika Lorenz" names annika.lorenz. */
const namesUser = (text: string, v: string) => new RegExp(`(?<!\\w)${v.split(/[._-]+/).map(esc).join("[ ._-]?")}(?!\\w)`, "i").test(text);
/** Everything an alert says, value by value. */
const textOf = (a: WazuhAlert) => leaves(a).map(([, v]) => v).join("\n");
const plain = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// ponytail: any clock time and any asking word will do. Checking the time against the alert's own would refuse a client's local time, which is a good thing to write.
const CLOCK = /(?<![\d.:])(?:[01]?\d|2[0-3]):[0-5]\d|\b(?:1[0-2]|0?[1-9])\s?(?:am|pm)\b/i;
const ASKS = /\?|\b(?:please|can you|could you|would you|confirm|check|verify|(?:tell|let|send|ask) (?:me|us|them|him|her))\b/i;
const THANKS = "Thank you, that is what I need to check at our side. I will answer the shift lead when I know more. Please go on with what your evidence shows.";
/**
 * The client's IT contact answers a message. It reads the alert's own fields, the client's list of hosts and the message, and nothing
 * else: it names what the message leaves out, never what the alert means.
 */
export function clientReply(alert: WazuhAlert, client: QueueClient, text: string): string {
  const pivots = pivotsOf(alert), of = (kind: string) => pivots.filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1));
  const all = textOf(alert), users = of("user"), addresses = of("address");
  const hosts = [...of("host"), ...[...client.agents.map((a) => a.name), ...client.devices.map((d) => d.host)].filter((h) => names(all, h))];
  // A cloud alert's host is only the collector that fetched it, so the service's own name ("Okta", "Office 365") will do.
  const parts = String((alert.data as { integration?: string } | undefined)?.integration ?? "").split("-");
  const service = parts[0].length > 2 ? parts[0] : parts[1] ?? "";
  const missing = [
    ...(hosts.length && !hosts.some((h) => names(text, h)) && !(service && text.toLowerCase().replace(/[^a-z0-9]/g, "").includes(service)) ? ["which host or system it is about"] : []),
    ...(CLOCK.test(text) ? [] : ["the time it happened (with the time zone)"]),
    ...((users.length || addresses.length) && !users.some((u) => namesUser(text, u)) && !addresses.some((x) => names(text, x))
      ? [users.length && addresses.length ? "which account or address it involves" : users.length ? "which account it involves" : "which address it involves"] : []),
  ];
  const asks = ASKS.test(text);
  if (!missing.length) return asks ? THANKS : "Thank you for the message. What would you like me to check at our side?";
  return `Thank you for the message. Before I can check, please tell me ${listed(missing)}.${asks ? "" : " Please also say what you want me to check."}`;
}
/** The ticket with the message sent and, outside an exam, the reply already on its way. */
export const sendToClient = (t: Ticket, alert: WazuhAlert, client: QueueClient, text: string, now: number, exam: boolean): Ticket => ({
  ...t, state: "waiting",
  entries: [...t.entries, { at: now, kind: "client", text }, ...(exam ? [] : [{ at: now + REPLY_MS, kind: "reply" as const, text: clientReply(alert, client, text), field: DUE }])],
});

// ── Lookup ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const num = (ip: string) => ip.split(".").reduce((n, o) => n * 256 + Number(o), 0);
export interface ClientFact { what: string; id: string; text: string }
export interface LookupResult {
  q: string; kind: "address" | "name"; /** One of the ranges set aside for documentation. */ training: boolean;
  clients: { client: QueueClient; found: ClientFact[] }[];
  /** A machine's other name: the address of a host, the host at an address. An alert may hold only one of the two. */ also: string[];
  /** The alerts that name it, by either name, as they fired. */ refs: string[]; first: string | null; last: string | null;
}
/** What the client's own records and the alerts say of an address, a host or an account. No reputation: nothing here says good or bad. */
export function lookup(raw: string, clients: QueueClient[], alerts: Placed[]): LookupResult | null {
  // CORP\j.doe and j.doe@corp are j.doe, as in pivotsOf; ber-dc-01.corp.example is ber-dc-01.
  let q = raw.trim().replace(/"/g, "").toLowerCase().replace(/^.*\\/, "").replace(/(?!^)@.*$/, "");
  for (const c of clients) for (const d of [c.domains.internal, c.domains.public]) if (d && q.endsWith(`.${d.toLowerCase()}`)) q = q.slice(0, -d.length - 1);
  if (q.length < 2) return null;
  const address = IPV4.test(q);
  const inRange = (from: string, to: string) => num(from) <= num(q) && num(q) <= num(to);
  // "Nor Azlina Yusof" is norazlina.yusof: every part of the account is in the person's name.
  const parts = q.split(/[\s._-]+/).filter(Boolean);
  const person = (who: string) => { const w = plain(who), run = w.replace(/[^a-z]/g, ""); return !address && parts.length > 1 && parts.every((x) => /^[a-z]+$/.test(plain(x)) && (x.length > 2 ? run.includes(plain(x)) : w.split(/[^a-z]+/).some((y) => y.startsWith(plain(x))))); };
  const found = (c: QueueClient): ClientFact[] => {
    const r = c.records;
    const machine = (name: string, ip: string) => (address ? ip === q : `${name.toLowerCase()} ${ip}`.includes(q));
    return [
      ...c.agents.filter((a) => machine(a.name, a.ip)).map((a) => ({ what: "Agent", id: a.name, text: `${a.ip}, agent ${a.id}. ${a.what}` })),
      ...c.devices.filter((d) => machine(d.host, d.ip)).map((d) => ({ what: "Device", id: d.host, text: `${d.ip}. ${d.role}${d.product ? `, ${d.product}` : ""}` })),
      ...(address ? c.sites.filter((s) => { const [from, to] = s.network.split(" to "); return !!to && inRange(from, to); }).map((s) => ({ what: "Site network", id: s.site, text: `${s.network}, ${s.role.toLowerCase()}` })) : []),
      ...(r?.scanners ?? []).filter((s) => names(`${s.name}\n${s.address}`, q)).map((s) => ({ what: "Approved scanner", id: s.name, text: `${s.address}. ${s.schedule}` })),
      ...(r?.serviceAccounts ?? []).filter((s) => names(`${s.name}\n${s.from}`, q)).map((s) => ({ what: "Service account", id: s.name, text: `${s.runs}. From ${s.from}` })),
      ...(r?.travel ?? []).filter((t) => names(`${t.ref}\n${t.who}`, q) || person(t.who)).map((t) => ({ what: "Travel notice", id: t.ref, text: `${t.who}. ${t.where}, ${t.dates}` })),
      ...(r?.changes ?? []).filter((x) => names(`${x.ref}\n${x.who}\n${x.what}`, q) || person(x.who)).map((x) => ({ what: "Planned change", id: x.ref, text: `${x.windowUtc} UTC, ${x.who}. ${x.what}` })),
    ];
  };
  const machines = clients.flatMap((c) => [...c.agents.map((a) => [a.name.toLowerCase(), a.ip]), ...c.devices.map((d) => [d.host.toLowerCase(), d.ip])]);
  const also = [...new Set(machines.filter(([name, ip]) => (address ? ip === q : name === q)).map(([name, ip]) => (address ? name : ip)))].filter((x) => x && x !== q);
  const hits = alerts.filter((x) => { const text = textOf(x.alert); return [q, ...also].some((v) => names(text, v)); }).map((x) => ({ ref: x.ref, at: utc(x.alert.timestamp) ?? x.alert.timestamp }));
  const times = hits.map((h) => h.at).sort();
  return {
    q, kind: address ? "address" : "name", training: address && [["192.0.2.0", "192.0.2.255"], ["198.51.100.0", "198.51.100.255"], ["203.0.113.0", "203.0.113.255"]].some(([a, b]) => inRange(a, b)),
    clients: clients.map((client) => ({ client, found: found(client) })), also, refs: hits.map((h) => h.ref), first: times[0] ?? null, last: times[times.length - 1] ?? null,
  };
}

// ponytail: no test runner here, so a runnable check (as components/desk/queue-screen.tsx):
// node --experimental-strip-types -e "import('./src/lib/tickets.ts').then((m) => m.demo())"
export function demo(): void {
  const mk = (ref: string, host: string, data: unknown, ts = "2027-01-18T09:44:10.583+0000", full_log = "") => ({ ref, alert: { timestamp: ts, id: ref, rule: { level: 5, id: "1", description: `rule of ${ref}` }, agent: { name: host }, data, full_log } as WazuhAlert });
  const a = mk("Q-01", "ber-ws-01", { srcip: "203.0.113.58", dstuser: "CORP\\annika.lorenz" }), b = mk("Q-02", "ber-dc-01", { dstuser: "annika.lorenz@corp.example" }, "2027-01-18T11:00:00.000+0000"), c = mk("Q-03", "ber-ws-01", {}, "2027-01-18T12:00:00.000+0000", "to 203.0.113.5 and 10.1.30.21");
  const client = {
    name: "C", domains: { internal: "corp.example", public: "c.example" }, sites: [{ site: "Berlin", code: "ber", role: "Head office", network: "10.1.0.0 to 10.1.49.255" }],
    agents: [{ id: "101", name: "ber-ws-01", ip: "10.1.40.51", what: "Workstation" }, { id: "102", name: "ber-ws-02", ip: "10.1.40.52", what: "Workstation" }], devices: [{ host: "ber-fw-01", ip: "10.1.2.21", role: "Firewall", product: "" }],
    records: { changes: [{ ref: "CHG-7", windowUtc: "2027-01-18 19:30 to 21:30", who: "K. Rao (adm.krao)", what: "Patch ber-app-01" }], travel: [{ ref: "TRV-1", who: "Nor Azlina Yusof, Kuala Lumpur", where: "Zurich", dates: "17 to 22 January" }], scanners: [{ name: "Cloud scanner", address: "203.0.113.50", schedule: "Mondays" }], serviceAccounts: [{ name: "svc_reports", runs: "Nightly", from: "ber-app-01 (10.1.30.21)" }] },
  } as unknown as QueueClient;
  const alerts = [a, b, c];
  // The overviews: a decision without a ticket is an open ticket.
  const now = 1_000_000, tickets: Tickets = { "Q-02": { opened: 1, state: "escalated", entries: [] } };
  const n = overviewCounts(["Q-01", "Q-02", "Q-03"], tickets, { "Q-01": ["TP", null, null], "Q-03": [null, null, null] }, now);
  console.assert(n.open === 1 && n.escalated === 1 && n.none === 1 && n.closed + n.waiting === 0, "overview counts");
  console.assert(listed(emptyDecisions(["TP", null, null])) === "the priority and what settles it" && emptyDecisions().length === 3 && emptyDecisions(["TP", "P1", "hostile"]).length === 0, "empty decisions");
  // A message, its reply, and the state between them; "Waiting" set by hand afterwards stays.
  const sent = sendToClient(newTicket(now), a.alert, client, "hello", now, false);
  console.assert(sent.state === "waiting" && settle(sent, now + 10) === sent && pending(sent.entries[1]) && nextDue({ x: sent }, now) === now + REPLY_MS, "a reply on its way");
  const back = settle(sent, now + REPLY_MS);
  console.assert(back.state === "open" && !back.entries.some(pending) && nextDue({ x: back }, now) === null && settle({ ...back, state: "waiting" }, now + 9e9).state === "waiting", "a reply that has come");
  console.assert(settle({ ...sent, state: "escalated" }, now + 9e9).state === "escalated" && sendToClient(newTicket(now), a.alert, client, "hello", now, true).entries.length === 1, "only a waiting ticket opens again; no reply on an exam");
  // The reply asks for exactly what is missing.
  const r = (t: string, x = a) => clientReply(x.alert, client, t);
  console.assert(/which host or system it is about, the time it happened \(with the time zone\) and which account or address it involves\. Please also/.test(r("hello")), r("hello"));
  console.assert(r("Did Annika Lorenz use BER-WS-01 at 09:44 UTC?") === THANKS && r("Did someone at 203.0.113.58 reach ber-ws-01 at 9 am?") === THANKS, "a full message");
  console.assert(/please tell me which account or address it involves\.$/.test(r("Was ber-ws-01 in use at 09:44?")) && /tell me which account it involves\.$/.test(r("Was ber-dc-01 in use at 09:44?", b)) && r("Was ber-ws-01 in use at 12:00?", c) === THANKS, "one thing missing, or not in the alert");
  console.assert(/What would you like/.test(r("annika.lorenz was on ber-ws-01 at 09:44.")) && /tell me the time/.test(r("Was 203.0.113.58 on ber-ws-01?")) && /which account/.test(r("Was 203.0.113.5 on ber-ws-01 at 09:44?")), "no question; an address is not a time; a whole address only");
  // Related: by host, user or address, tickets first. Two alerts that came through one collector share nothing.
  const via = (ref: string, device?: string) => { const x = mk(ref, "ber-col-01", {}); return { ...x, alert: { ...x.alert, predecoder: { hostname: device } } }; };
  console.assert(related("V-1", [via("V-1", "ber-fw-01"), via("V-2", "ber-bkp-01"), via("V-3"), via("V-4", "ber-fw-01")], () => false).map((x) => x.ref).join() === "V-4", "a collector ties nothing together");
  console.assert(related("Q-01", alerts, () => false).map((x) => x.ref).join() === "Q-02,Q-03" && related("Q-01", alerts, (x) => x === "Q-03").map((x) => x.ref).join() === "Q-03,Q-02" && related("Q-02", alerts, () => false)[0].shared.join() === "user:annika.lorenz", "related");
  // Lookup.
  const l = (q: string) => lookup(q, [client], alerts)!, w = (q: string) => l(q).clients[0].found.map((x) => x.what).join();
  console.assert(w("10.1.40.51") === "Agent,Site network" && w("10.1.2.21") === "Device,Site network" && w("203.0.113.50") === "Approved scanner" && w("10.1.30.21") === "Site network,Service account" && w("10.2.0.1") === "" && !l("10.2.0.1").training && l("203.0.113.50").training, "an address");
  console.assert(l("203.0.113.5").refs.join() === "Q-03" && l("203.0.113.58").refs.join() === "Q-01" && l("CORP\\Annika.Lorenz").refs.join() === "Q-01,Q-02" && l("annika.lorenz").first === "2027-01-18T09:44:10.583Z" && l("annika.lorenz").last === "2027-01-18T11:00:00.000Z", "the alerts that name it");
  console.assert(w("ber-ws") === "Agent,Agent" && w("BER-WS-01.corp.example") === "Agent" && w("norazlina.yusof") === "Travel notice" && w("svc_reports") === "Service account" && w("nobody") === "" && w("chg-7") === "Planned change" && w("TRV-1") === "Travel notice" && lookup(" ", [client], alerts) === null, "a name");
  const d = [...alerts, mk("Q-04", "ber-dc-01", { srcip: "10.1.40.51" })];
  console.assert(lookup("ber-ws-01", [client], d)!.refs.join() === "Q-01,Q-03,Q-04" && l("ber-ws-01").also.join() === "10.1.40.51" && lookup("10.1.40.51", [client], d)!.refs.join() === "Q-01,Q-03,Q-04" && l("ber-ws").also.length === 0, "a host and its address are one machine");
  console.assert(ticketMatches("lorenz", a, null) && !ticketMatches("lorenz", c, null) && ticketMatches("xyz", c, { opened: 1, state: "open", entries: [{ at: 1, kind: "note", text: "saw XYZ" }] }), "the ticket search");
  console.info("tickets demo: ran");
}
