import type { LearnerRecord, RecordChapter } from "./record";
import { sealed } from "./soc";

/**
 * Badges are derived from the record on every read: no table, no issue step, so a badge cannot drift from the work
 * or be awarded by mistake. Each rule below is plain data: a label, a filter over the chapters, and how many matches
 * it needs. The earned date is the submit time of the task that completed the rule.
 */
export interface Badge {
  id: string; name: string; rule: string; group: string;
  have: number; need: number; earned: boolean; at: number | null;
  /** For the Big Six: which playbooks are done. */
  parts?: { label: string; done: boolean }[];
}

type Pick = (c: RecordChapter) => boolean;
const passed: Pick = (c) => c.lab.passed;
const BIG_SIX: [string, string][] = [
  ["V1-C06", "Phishing"], ["V1-C07", "Malware"], ["V1-C08", "Credential attacks"],
  ["V1-C09", "Web and edge"], ["V1-C10", "Insider"], ["V1-C11", "Cloud"],
];

/** When a task was sealed: its submit time, or the finish time of a lab completed before tasks. */
const when = (c: RecordChapter) => c.submittedAt ?? c.finishedAt;
const byTime = (a: RecordChapter, b: RecordChapter) => (when(a) ?? 0) - (when(b) ?? 0);

function fromLabs(r: LearnerRecord, id: string, group: string, name: string, rule: string, pick: Pick, need: number): Badge {
  const hit = r.chapters.filter(pick).sort(byTime);
  const earned = hit.length >= need;
  return { id, name, rule, group, have: Math.min(hit.length, need), need, earned, at: earned ? when(hit[need - 1]) : null };
}

function tierDone(r: LearnerRecord, tier: string, name: string): Badge {
  const all = r.chapters.filter((c) => c.tier === tier);
  const done = all.filter(passed).sort(byTime);
  const earned = all.length > 0 && done.length === all.length;
  return {
    id: `${tier}-done`, name, group: "Tiers", rule: `Pass every task in ${tier === "soc100" ? "SOC 100 · Bridge" : "SOC 101 · Triage"} (${all.length} tasks).`,
    have: done.length, need: all.length, earned, at: earned ? when(done[done.length - 1]) : null,
  };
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
  const six = BIG_SIX.map(([id, label]) => ({ label, done: !!r.chapters.find((c) => c.id === id)?.lab.passed }));
  const sixDone = r.chapters.filter((c) => BIG_SIX.some(([id]) => id === c.id) && c.lab.passed).sort(byTime);
  return [
    fromLabs(r, "first", "Progress", "First task passed", "Pass any task.", passed, 1),
    fromLabs(r, "five", "Progress", "Five tasks passed", "Pass 5 tasks.", passed, 5),
    tierDone(r, "soc100", "SOC 100 complete"),
    tierDone(r, "soc101", "SOC 101 complete"),
    fromLabs(r, "clean", "Craft", "Clean pass", "Pass a task without ever starting it again.", (c) => c.lab.passed && c.tries === 0, 1),
    fromLabs(r, "clean5", "Craft", "Five clean passes", "Pass 5 tasks, each without starting it again.", (c) => c.lab.passed && c.tries === 0, 5),
    fromLabs(r, "recovered", "Craft", "Back on top", "Pass a task after starting it again at least once.", (c) => c.lab.passed && c.tries > 0, 1),
    fromLabs(r, "full", "Craft", "Full marks", "Score every point on a task.", (c) => c.lab.passed && c.lab.score === c.lab.max, 1),
    fromLabs(r, "nocrit", "Craft", "Nothing slipped past", "Submit 5 tasks without missing a critical alert (a missed one fails the task).", (c) => sealed(c.lab) && !c.lab.autofail, 5),
    {
      id: "big6", name: "Big Six playbooks", group: "Playbooks",
      rule: "Pass the six playbook tasks: phishing, malware, credential attacks, web and edge, insider, cloud.",
      have: sixDone.length, need: 6, earned: sixDone.length === 6, at: sixDone.length === 6 ? when(sixDone[5]) : null, parts: six,
    },
    attack("attack10", "ATT&CK 10", 10),
    attack("attack20", "ATT&CK 20", 20),
  ];
}
