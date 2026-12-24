import type { WazuhAlert } from "./soc";

/*
 * Reading a Wazuh alert: its time, its fields as dotted names, and what ties it to another alert. Shared by the queue
 * (components/desk/queue-screen.tsx), the SIEM, the ticket desk and the lookup (docs/upgrade/TOOLS_SPEC.md).
 */

/** Wazuh writes "+0000"; a date needs "+00:00". The alert's time in UTC, or the text as it came when it is not a date. */
export const utc = (ts: string) => { const d = new Date(ts.replace(/([+-]\d{2})(\d{2})$/, "$1:$2")); return Number.isNaN(+d) ? null : d.toISOString(); };
export const hms = (ts: string) => utc(ts)?.slice(11, 19) ?? ts;
export const dayOf = (ts: string) => utc(ts)?.slice(0, 10) ?? "";
export const dayName = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Every leaf under a value as a dotted name and its text. A list of plain values is one leaf. */
export function leaves(v: unknown, path = ""): [string, string][] {
  if (v === null || v === undefined) return [];
  if (Array.isArray(v)) return v.every((x) => typeof x !== "object") ? [[path, v.join(", ")]] : v.flatMap((x, i) => leaves(x, `${path}[${i}]`));
  if (typeof v === "object") return Object.entries(v).flatMap(([k, x]) => leaves(x, path ? `${path}.${k}` : k));
  return [[path, String(v)]];
}
export const fieldsOf = (a: WazuhAlert) => [...leaves(a.data, "data"), ...leaves(a.syscheck, "syscheck"), ...leaves(a.predecoder, "predecoder")];

export type PivotKind = "host" | "user" | "address";
export const PIVOT_LABEL: Record<PivotKind, string> = { host: "Same host", user: "Same user", address: "Same address" };
const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
/**
 * A log collector only passes on what other machines and cloud services wrote, so it is never the host an alert is about.
 * ponytail: known by its name. Every client card calls its collectors xxx-col-01 and xxx-apicol-01; read the card if one ever does not.
 */
const COLLECTOR = /-(?:api)?col-\d+$/i;
/** The host an alert is about: the device that wrote the log, else the agent, else null (a cloud or network log that names none). */
export const hostOf = (a: WazuhAlert): string | null => a.predecoder?.hostname || (a.agent?.name && !COLLECTOR.test(a.agent.name) ? a.agent.name : null);
/**
 * What an alert can be tied to another by: its host, any user and any address it names. Keys are "kind:value".
 * ponytail: a leaf-name heuristic over at most 40 alerts (a field whose name ends in "user" or "username" is a user,
 * a value shaped like IPv4 is an address). A per-decoder field map is the upgrade if a vendor's user field is missed.
 */
const USER_FIELD = /(user|username|userprincipalname|user_?name|user_?login|user_?email|userid|alternateid|identities)$/;
/** What a field's value can be followed by, or null. */
export function kindOf(field: string, value: string): PivotKind | null {
  const v = value.trim();
  if (v.length < 2) return null;
  if (field === "agent.name" || field === "predecoder.hostname") return "host";
  if (IPV4.test(v)) return "address";
  const name = (field.split(".").pop() ?? "").replace(/\[\d+\]$/, "").toLowerCase();
  return USER_FIELD.test(name) && !/^(\d+|[0-9a-f-]{20,})$/i.test(v) ? "user" : null;
}
/** Every machine has these, so they tie nothing: loopback, "any address" and a computer's own account (KUL-WS-02$). */
const NO_TIE = /^(127\.|0\.0\.0\.0$)|\$$/;
export function pivotsOf(a: WazuhAlert): string[] {
  const out = new Set<string>();
  const add = (kind: PivotKind, raw: string) => { const v = raw.trim().toLowerCase(); if (v.length > 1 && !NO_TIE.test(v)) out.add(`${kind}:${v}`); };
  const host = hostOf(a);
  if (host) add("host", host);
  for (const [k, v] of leaves(a.data, "data")) {
    const kind = kindOf(k, v);
    if (kind) add(kind, kind === "user" ? v.replace(/^.*\\/, "").replace(/@.*$/, "") : v); // CORP\j.doe and j.doe@corp are j.doe
  }
  return [...out];
}
