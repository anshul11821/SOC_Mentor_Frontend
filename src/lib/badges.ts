import type { LearnerRecord, RecordChapter } from "./record";
import { coreOf } from "./desk";
import { sealed, type QueueSummary } from "./soc";

/**
 * Badges are derived from the record on every read: no table, no issue step, so a badge cannot drift from the work
 * or be awarded by mistake. Each rule below is plain data: a label, a filter over the chapters, and how many matches
 * it needs. The earned date is the submit time of the task that completed the rule.
 */
export interface Badge {
  id: string; name: string; rule: string; group: string;
  have: number; need: number; earned: boolean; at: number | null;
  /** For a badge over named tasks: which of them are done. */
  parts?: { label: string; done: boolean }[];
}

type Pick = (c: RecordChapter) => boolean;
const passed: Pick = (c) => c.lab.passed;
const BIG_SIX: [string, string][] = [
  ["V1-C06", "Phishing"], ["V1-C07", "Malware"], ["V1-C08", "Credential attacks"],
  ["V1-C09", "Web and edge"], ["V1-C10", "Insider"], ["V1-C11", "Cloud"],
];
/** The two tasks on AI threats: T9.3 and T12.2. */
const AI_THREATS: [string, string][] = [["V1-C06A", "Impersonation call"], ["V1-C11A", "Prompt injection"]];

/** When a task was sealed: its submit time, or the finish time of a lab completed before tasks. */
const when = (c: RecordChapter) => c.submittedAt ?? c.finishedAt;
const byTime = (a: RecordChapter, b: RecordChapter) => (when(a) ?? 0) - (when(b) ?? 0);

function fromLabs(r: LearnerRecord, id: string, group: string, name: string, rule: string, pick: Pick, need: number): Badge {
  const hit = r.chapters.filter(pick).sort(byTime);
  const earned = hit.length >= need;
  return { id, name, rule, group, have: Math.min(hit.length, need), need, earned, at: earned ? when(hit[need - 1]) : null };
}

function tierDone(r: LearnerRecord, tier: string, name: string): Badge {
  const all = coreOf(r.chapters).filter((c) => c.tier === tier);
  const done = all.filter(passed).sort(byTime);
  const earned = all.length > 0 && done.length === all.length;
  return {
    id: `${tier}-done`, name, group: "Tiers", rule: `Pass every task in ${tier === "soc100" ? "SOC 100 · Bridge" : "SOC 101 · Triage"} (${all.length} tasks).`,
    have: done.length, need: all.length, earned, at: earned ? when(done[done.length - 1]) : null,
  };
}

/** Pass every task on a short named list, with a tick for each. */
function named(r: LearnerRecord, id: string, name: string, rule: string, list: [string, string][]): Badge {
  const pick: Pick = (c) => c.lab.passed && list.some(([x]) => x === c.id);
  return { ...fromLabs(r, id, "Playbooks", name, rule, pick, list.length), parts: list.map(([x, label]) => ({ label, done: r.chapters.some((c) => c.id === x && c.lab.passed) })) };
}

/** The capstone or the exam, earned at the first attempt that passed. An API without queues leaves it open. */
function assessed(r: LearnerRecord, kind: QueueSummary["kind"], name: string, rule: string): Badge {
  const at = (r.queues ?? []).filter((q) => q.kind === kind).flatMap((q) => q.attempts).filter((a) => a.passed).map((a) => a.at).sort((a, b) => a - b)[0];
  const earned = at !== undefined;
  return { id: kind, name, rule, group: "Tiers", have: earned ? 1 : 0, need: 1, earned, at: at ?? null };
}

/** ATT&CK ids from passed tasks, in the order the learner first reached them. */
function techniques(r: LearnerRecord): { id: string; at: number | null }[] {
  const seen = new Map<string, number | null>();
  for (const c of r.chapters.filter(passed).sort(byTime)) for (const t of c.attack ?? []) if (!seen.has(t)) seen.set(t, when(c));
  return [...seen].map(([id, at]) => ({ id, at }));
}

export function deriveBadges(r: LearnerRecord): Badge[] {
  const tech = techniques(r);
  const attack = (id: string, name: string, n: number): Badge => ({
    id, name, group: "ATT&CK", rule: `Pass tasks that cover ${n} different MITRE ATT&CK techniques.`,
    have: Math.min(tech.length, n), need: n, earned: tech.length >= n, at: tech.length >= n ? tech[n - 1].at : null,
  });
  return [
    fromLabs(r, "first", "Progress", "First task passed", "Pass any task.", passed, 1),
    fromLabs(r, "five", "Progress", "Five tasks passed", "Pass 5 tasks.", passed, 5),
    tierDone(r, "soc100", "SOC 100 complete"),
    tierDone(r, "soc101", "SOC 101 complete"),
    assessed(r, "capstone", "Capstone passed", "Pass the capstone, the 72-hour shift at the end of SOC 101."),
    assessed(r, "exam", "L1 triage exam passed", "Pass the L1 triage exam."),
    fromLabs(r, "clean", "Craft", "Clean pass", "Pass a task without ever starting it again.", (c) => c.lab.passed && c.tries === 0, 1),
    fromLabs(r, "clean5", "Craft", "Five clean passes", "Pass 5 tasks, each without starting it again.", (c) => c.lab.passed && c.tries === 0, 5),
    fromLabs(r, "recovered", "Craft", "Back on top", "Pass a task after starting it again at least once.", (c) => c.lab.passed && c.tries > 0, 1),
    fromLabs(r, "full", "Craft", "Full marks", "Score every point on a task.", (c) => c.lab.passed && c.lab.score === c.lab.max, 1),
    fromLabs(r, "nocrit", "Craft", "Nothing slipped past", "Submit 5 tasks without missing a critical alert (a missed one fails the task).", (c) => sealed(c.lab) && !c.lab.autofail, 5),
    named(r, "big6", "Big Six playbooks", "Pass the six playbook tasks: phishing, malware, credential attacks, web and edge, insider, cloud.", BIG_SIX),
    named(r, "ai", "AI Threat Responder", "Pass both tasks on AI threats: the impersonation call and the prompt injection.", AI_THREATS),
    attack("attack10", "ATT&CK 10", 10),
    attack("attack20", "ATT&CK 20", 20),
  ];
}

// ponytail: no test runner here, so a runnable check (as lib/desk.ts): `demo()` from the console.
export function demo(): void {
  const c = (id: string, at: number) => ({ id, tier: "soc101", tries: 0, submittedAt: at, attack: null, lab: { passed: true, submitted: true, score: 1, max: 2 } }) as unknown as RecordChapter;
  const get = (chapters: RecordChapter[], id: string, queues?: unknown) => deriveBadges({ chapters, queues } as LearnerRecord).find((b) => b.id === id)!;
  const open = { ...c("V1-C11A", 3), lab: { passed: false } } as RecordChapter;
  console.assert(!get([c("V1-C01", 1), open], "soc101-done").earned && get([c("V1-C01", 1), { ...open, extra: true }], "soc101-done").earned, "every task of the tier is needed, a made-up extra is not");
  console.assert(!get([c("V1-C06A", 2), open], "ai").earned && get([c("V1-C11A", 3), c("V1-C06A", 2)], "ai").at === 3, "both AI tasks, dated by the later one");
  const q = [{ kind: "exam", attempts: [{ passed: false, at: 5 }, { passed: true, at: 6 }] }, { kind: "capstone", attempts: [] }];
  console.assert(get([], "exam", q).at === 6 && !get([], "capstone", q).earned && !get([], "exam").earned, "a passed attempt earns it, an old API does not break it");
}
