import SOURCES from "./desk-sources.json";
import FIRST from "./desk-first-use.json";

/**
 * The desk's toolbar as data (docs/desk-parity/SPEC.md S23 to S25): nine cells in the order an alert is worked, and
 * the tools each holds. A cell is named as the application an analyst would open. "SIEM" is kept for the screens that
 * run a real search (the queues, the practice SIEM, a search step): Logs only shows what the steps have given. A source tool (`src`) shows the task's evidence blocks that belong to it; which block belongs
 * to which tool is desk-sources.json, written by `python tools/desk-parity/inventory.py --emit` and never by hand.
 */
export type SourceKey = "alerts" | "queue" | "endpoint" | "network" | "identity" | "email" | "siem" | "intel" | "rules" | "client" | "case" | "other";

export interface ToolDef {
  /** The window it opens (desk-context.tsx), or for a source tool `src:<key>`. */
  win?: string; name: string; desc: string;
  /** A source tool: holds evidence blocks. */
  src?: SourceKey;
  /** A link out of the desk, in a new tab. */
  href?: string;
  /** Home › My tasks: the week's list, not a window. */
  act?: "tasks";
}
export interface Cell { k: string; label: string; icon: string; sub: string; tools: ToolDef[]; /** Opens straight into this window: no menu. */ direct?: string }

const src = (k: SourceKey, name: string, desc: string): ToolDef => ({ win: `src:${k}`, src: k, name, desc });

export const CELLS: Cell[] = [
  { k: "home", label: "Home", icon: "home", sub: "Your tasks and your scores", tools: [
    { act: "tasks", name: "My tasks", desc: "This week's tasks and how far each has got" },
    { win: "scores", name: "My Submissions", desc: "Each submitted task and its score" },
  ] },
  { k: "queue", label: "Queue", icon: "list", sub: "The alerts you are working, and what the last shift left", tools: [
    src("alerts", "Alert queue", "Every alert of the task side by side"),
    src("queue", "Handover notes", "What the last shift said is known, approved or open"),
  ] },
  { k: "logs", label: "Logs", icon: "table", sub: "What the steps have given you. Not a live search.", tools: [
    src("endpoint", "Endpoint", "What ran on the machine, what started it, what it touched"),
    src("network", "Network and web", "Where a machine connected, how often, how much it sent"),
    src("identity", "Identity and cloud", "Who signed in, from where, and what the account did next"),
    src("email", "Email", "The headers and the body of a reported email"),
    src("siem", "SIEM searches and raw events", "What was searched, and the raw event behind a summary"),
    { win: "find", name: "Find in evidence", desc: "Follow one name or address across every source" },
    { win: "time", name: "Time helper", desc: "Convert to UTC, or get the gap between two times" },
  ] },
  { k: "intel", label: "Threat Intel", icon: "shield", sub: "What is known about a file, a domain or a rule", tools: [
    src("intel", "Intel and sandbox records", "What is already known about a file or a domain"),
    src("rules", "Rule notes", "What the rule looks for, and how it has fired before"),
    { href: "/app/library", name: "Detection Library", desc: "The detection rules, by category. Opens in a new tab." },
    { win: "attackref", name: "ATT&CK reference", desc: "What a technique ID means, before you choose one" },
  ] },
  { k: "client", label: "Client Records", icon: "briefcase", sub: "Who the client is and what is normal there", direct: "src:client", tools: [
    src("client", "Client file", "What is approved, expected or scheduled at this client"),
  ] },
  { k: "case", label: "Service Desk", icon: "clipboard", sub: "The ticket: what others wrote and what you are writing", tools: [
    src("case", "Ticket file", "What the last person concluded, and on what evidence"),
    { win: "notes", name: "My notes", desc: "Your own scratchpad for this task. Not marked." },
    { win: "defang", name: "Defang helper", desc: "Make a link safe to paste into a ticket" },
  ] },
  { k: "learn", label: "Runbooks", icon: "book", sub: "How to do the work: the reading and the references", tools: [
    { win: "read", name: "Chapter reading", desc: "Reread this task's chapter" },
    { win: "playbooks", name: "Playbooks", desc: "The working sections of the chapters you have reached" },
    { win: "glossary", name: "Glossary", desc: "SOC terms in plain words" },
  ] },
  { k: "inbox", label: "Mail", icon: "mail", sub: "Messages about your tasks", direct: "inbox", tools: [] },
  // The cell and the window it opens share one name; "Step help" is the other thing, on each step's row.
  { k: "help", label: "Desk guide", icon: "help", sub: "How the desk works and how a task is marked", direct: "guide", tools: [] },
];
/**
 * A cell as the programme in hand names it. SOC 100 has no ticket evidence, so it has no service desk to open: its cell
 * holds the notes and the link helper, and is called Notes.
 */
export const cellFor = (cell: Cell, tier: string): Cell =>
  cell.k === "case" && tier && !firstUse("case", tier) ? { ...cell, label: "Notes", icon: "edit", sub: "Your own notes and a link helper" } : cell;
/** The application a window belongs to, by its cell: the title bar shows the dock's own name and icon. */
export const appOf = (k: string, tier = ""): Cell => cellFor(CELLS.find((c) => c.k === k)!, tier);

/** On a phone these three sit behind More (S26). */
export const MORE = ["intel", "learn", "help"];

/** A block with no entry is shown under Logs as "Other evidence", so nothing can vanish (S24). */
export const OTHER: ToolDef = src("other", "Other evidence", "Evidence that has not been sorted into a source yet");

/**
 * Eight hex digits that stand for a block title (FNV-1a, 32 bits, over UTF-8): the twin of `title_key` in
 * backend/app/orgs.py. Four tasks are shown under the learner's own client's names, so a block's title can differ
 * from the one desk-sources.json files it under. Such a block carries `t0`, this key of the chapter's own title: the
 * tool is still found, and the other client's name is never sent.
 */
export function titleKey(title: string): string {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(title)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

const warned = new Set<string>();
/**
 * The one tool a block of this chapter lives in, by the block's title (`blockTitle`). Pass the block too: a title
 * renamed for the learner's client is found by the block's `t0` (see `titleKey`).
 */
export function toolOf(chapterId: string, title: string, block?: object): SourceKey {
  const filed = (SOURCES as Record<string, Record<string, string>>)[chapterId] ?? {};
  // ponytail: `t0` is read through a cast, because Block is a union in lib/soc.ts that this change may only append to.
  const t0 = (block as { t0?: string } | undefined)?.t0;
  // ponytail: a scan of one chapter's titles (25 at most) for each renamed block; keep a map by key if it ever shows.
  const t = (filed[title] ?? (t0 ? Object.entries(filed).find(([k]) => titleKey(k) === t0)?.[1] : undefined)) as SourceKey | undefined;
  if (!t && !warned.has(`${chapterId}|${title}`)) {
    warned.add(`${chapterId}|${title}`);
    console.warn(`desk-sources.json has no tool for "${title}" in ${chapterId}: run python tools/desk-parity/inventory.py --emit`);
  }
  return t ?? "other";
}

/** Where a source tool sits: its cell and its own row. */
export function placeOf(k: SourceKey): { cell: Cell; tool: ToolDef } {
  for (const cell of CELLS) for (const tool of cell.tools) if (tool.src === k) return { cell, tool };
  return { cell: CELLS[2], tool: OTHER };
}
/** "Logs › Endpoint": the two names the Where chip, the amber dot and the menu row share (S6). */
export const placeName = (k: SourceKey) => { const p = placeOf(k); return `${p.cell.label} › ${p.tool.name}`; };

/** The first task and step of a tier that shows a block of this tool; undefined when no task of the tier uses it. */
export const firstUse = (tool: SourceKey, tier: string): { chapter: string; step: number } | undefined =>
  (FIRST as Record<string, Record<string, { chapter: string; step: number }>>)[tier]?.[tool];

// ponytail: no test runner here (as lib/desk-look.ts): `demo()` from the console. The first value is the one
// backend/app/orgs.py asserts for the same title, so the two functions cannot drift apart unnoticed.
export function demo(): void {
  console.assert(titleKey("vpn.log, LT-VPN-01") === "eedae3fa" && titleKey("") === "811c9dc5", "titleKey is not the backend's title_key");
  console.assert(toolOf("V1-C04", "vpn.log, WAW-VPN-01", { t0: "eedae3fa" }) === "identity" && toolOf("V1-C04", "vpn.log, LT-VPN-01") === "identity", "a renamed block finds its tool");
}
