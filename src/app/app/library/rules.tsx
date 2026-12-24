"use client";

import { useState } from "react";
import { Status } from "@/components/app/page-bits";
import { getRules, type LearnerRecord, type RecordChapter, type Rule } from "@/lib/record";
import { taskCode } from "@/lib/soc";
import { useCachedQuery } from "@/lib/use-query";

// What the library's list and a rule's own page both need.

export function useRules() {
  const q = useCachedQuery("rules", getRules);
  const [busy, setBusy] = useState(false);
  const retry = () => { setBusy(true); getRules().then(q.mutate, () => {}).finally(() => setBusy(false)); };
  return { rules: q.data, failed: !q.data && !!q.error && !busy, message: q.error instanceof Error ? q.error.message : "Could not load the library.", retry };
}

const LEVELS = ["low", "medium", "high", "critical"];
/** How severe a rule says it is: one to four rising bars and the word. Cobalt, never the state colours: amber and red in the same row are the learner's result. */
export const Level = ({ r }: { r: Rule }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap text-[13px] font-medium text-slate-800">
    <span aria-hidden className="flex items-end gap-[2px]">{LEVELS.map((l, i) => <span key={l} className={`w-1 rounded-[1px] ${i <= LEVELS.indexOf(r.level) ? "bg-sky-700" : "bg-slate-300"}`} style={{ height: 5 + i * 3 }} />)}</span>
    {cap(r.level)}
  </span>
);

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const catName = (c: string) => cap(TACTIC[c] ?? c.replace(/[_-]/g, " "));
export const catId = (c: string) => `cat-${c}`;

const TAG = /^attack\.(.+)$/i, TECH = /^t\d{4}(\.\d{3})?$/i;
const tags = (r: Rule) => r.tags.flatMap((t) => TAG.exec(t)?.[1] ?? []);
/** attack.t1059.001 is the technique T1059.001; attack.initial_access is the tactic "initial access". Other tags are dropped. */
export const techniques = (r: Rule) => tags(r).filter((t) => TECH.test(t)).map((t) => t.toUpperCase());
export const tactics = (r: Rule) => [...new Set(tags(r).filter((t) => !TECH.test(t)).map((t) => TACTIC[t.toLowerCase()] ?? t.replace(/[_-]/g, " ")))];
/** Two tags said in the words Reports uses: MITRE's data (enterprise-attack 20.2) files every technique these rules tag "defense evasion" under Stealth, and a tactic's code is its name. */
const TACTIC: Record<string, string> = { defense_evasion: "stealth", ta0010: "exfiltration" };

/** The chapter whose Detection corner names this rule: the first line of every rule file says which. */
export const chapterOf = (r: Rule, rec?: LearnerRecord) => { const id = /^# Chapter: (V\d-C\w+)/.exec(r.raw)?.[1]; return rec?.chapters.find((c) => c.id === id); };

/** Why a rule has no test events, in the rule file's own words. */
export const notRun = (r: Rule) => /^x_not_run:\s*(['"]?)(.+)\1\s*$/m.exec(r.raw)?.[2];

/** The learner's standing on the task a rule belongs to. */
export function TaskState({ c, className }: { c: RecordChapter; className?: string }) {
  const [tone, word] = c.lab.passed ? (["green", "Passed"] as const) : c.lab.submitted ? (["amber", "Not passed"] as const) : c.lab.done ? (["steel", "Started"] as const) : (["mute", "Not started"] as const);
  return <Status tone={tone} className={`!text-[13px] ${className ?? ""}`}>{word}</Status>;
}

export const TaskChip = ({ c }: { c: RecordChapter }) => <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-px font-mono text-[12px] font-medium text-slate-700">{taskCode(c)}</span>;
export const TECH_CHIP = "rounded-md border px-1.5 py-px font-mono text-[12px]";
