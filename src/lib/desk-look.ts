import ATTACK from "./attack-ref.json";
import SOURCES from "./desk-sources.json";
import { placeName, type SourceKey } from "./desk-tools";
import { sealed, stepsDone, type LabSummary } from "./soc";

/**
 * What the desk's shell draws from: an organisation's colour, a task's state, a week's title and its skills
 * (docs/site-redesign/APP.md "Desk fullness"; the colour table is in APP_PATTERN.md). Nothing here is stored.
 */

/**
 * One colour per client organisation, derived from its name: the same organisation is the same colour in the top
 * bar, the week tabs, the rail, the week's page and the dock. The six avoid cobalt (action), green (met), amber
 * (waiting), red (not passed) and violet (machine-worked). White text on each is at least 5.3:1.
 * ponytail: six colours for nine organisations, so two organisations of different weeks can share one; the badge's
 * initials tell them apart, and `demo()` checks that no week shows two organisations in one colour.
 */
export const ORG_COLOURS = ["#0f766e", "#0e7490", "#86198f", "#52607a", "#a3459a", "#164e63"];
/** The two names whose hash collides with a client of the other slot, or with another spelling of the same client (ORG_PLAN.md B5). */
const FIXED: Record<string, string> = { "CloudTech Solutions": "#0f766e", "LearnTech Educational Solutions": "#a3459a" };
export function orgColour(name: string): string {
  if (FIXED[name]) return FIXED[name];
  let x = 2166136261; // FNV-1a
  for (let i = 0; i < name.length; i++) { x ^= name.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
  return ORG_COLOURS[(x >>> 11) % ORG_COLOURS.length];
}
/** "CloudTech Solutions" is "CS": the first letters of its first two words. */
export const orgInitials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

/**
 * A task's state, said one way everywhere on the desk: grey not started, cobalt in progress or ready to submit,
 * green passed, red not passed. Red is used for nothing else. (Amber is waiting or marks lost: a step, never a task.)
 */
export type TaskTone = "mute" | "steel" | "green" | "rose";
export const taskTone = (l: LabSummary): TaskTone => (!l.done ? "mute" : !stepsDone(l) || !sealed(l) ? "steel" : l.passed ? "green" : "rose");
export const TASK_INK: Record<TaskTone | "amber", string> = { mute: "text-[#586688]", steel: "text-sky-700", green: "text-emerald-700", amber: "text-amber-700", rose: "text-rose-700" };

/**
 * The sixteen programme weeks, named after the chapters each holds; the last two hold no chapter and are named after
 * their queue item (docs/range/QUEUE_SPEC.md F). Written for the platform (the source programme
 * names chapters, not weeks) and logged in docs/desk-parity/CONTENT_CHANGES.md.
 */
export const WEEK_TITLES = [
  "The SOC floor and its logs", "Windows and Linux hosts", "Networks and identity", "The tooling map and the first job",
  "The first ninety seconds", "The triage loop and its verdicts", "Why alerts lie", "Evidence before action",
  "Phishing and malware execution", "Credential attacks and the web edge", "Insider and data movement", "Cloud and SaaS",
  "SIEM searches and ticket writing", "Many clients, one shift",
  "Apply: the capstone shift", "Apply: the L1 triage exam",
];
export const weekTitle = (w: number) => WEEK_TITLES[w - 1] ?? `Week ${w}`;

/** The desk tools a chapter's evidence sits in, by name ("Logs › Endpoint"), in the dock's own order of first use. */
export function chapterSources(chapterId: string): string[] {
  const keys = new Set(Object.values((SOURCES as Record<string, Record<string, string>>)[chapterId] ?? {}));
  return [...keys].filter((k) => k !== "other").map((k) => placeName(k as SourceKey));
}
const TECH = new Map((ATTACK as { id: string; name: string }[]).map((t) => [t.id, t.name]));
/** "T1059 Command and Scripting Interpreter", or the bare id when the reference does not hold it. */
export const techLabel = (id: string) => (TECH.has(id) ? `${id} ${TECH.get(id)}` : id);

// ponytail: no test runner here, so a runnable check (as lib/desk.ts): `demo()` from the console, or
// tools/desk-parity/desk-look-check.mjs, which runs the same rule against the seed chapters.
export function demo(): void {
  const lab = { steps: 3, done: 0, score: 0, max: 110, complete: false, autofail: false, passed: false, passMark: 80, submitted: false };
  console.assert(taskTone(lab) === "mute" && taskTone({ ...lab, done: 1 }) === "steel" && taskTone({ ...lab, done: 3 }) === "steel", "open states");
  console.assert(taskTone({ ...lab, done: 3, complete: true, submitted: true, passed: true }) === "green" && taskTone({ ...lab, done: 3, complete: true, submitted: true }) === "rose", "sealed states");
  console.assert(orgInitials("CloudTech Solutions") === "CS" && orgColour("CloudTech Solutions") === orgColour("CloudTech Solutions"), "organisation badge");
  // The organisations that share a week today (seed chapters): never one colour for two of them.
  for (const [a, b] of [["Enterprise Shared Services Group", "Apex Software Development Group"], ["American Media Networks Corp", "GlobalConnect Customer Solutions"], ["Metropolitan Research University", "Enterprise Shared Services Group"]])
    console.assert(orgColour(a) !== orgColour(b), `${a} and ${b} share a colour`);
  // The learner's two clients: one enterprise, one education, never one colour. Every pair the pool can make.
  for (const a of ["CloudTech Solutions Enterprise", "CloudTech Solutions", "Enterprise Shared Services Group", "American Media Networks Corp"])
    for (const b of ["Metropolitan Research University", "LearnTech Educational Solutions"])
      console.assert(orgColour(a) !== orgColour(b), `${a} and ${b} share a colour`);
  console.assert(orgColour("CloudTech Solutions") === orgColour("CloudTech Solutions Enterprise"), "one client, one colour");
  console.assert(WEEK_TITLES.length === 16 && weekTitle(17) === "Week 17", "week titles");
}
