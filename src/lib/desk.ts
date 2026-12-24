import type { RecordChapter } from "./record";
import { sealed, stepsDone, taskCode, type Block, type Chapter, type LabSummary, type Task } from "./soc";

/**
 * Where the learner is on the Working Desk, worked out from the record and never stored.
 * The desk is week → chapter → step. Step 0 of a chapter is its reading; steps 1..n are the lab.
 */
/** SOC 100 is four weeks and SOC 101 twelve (ten of chapters, then the capstone shift and the L1 triage exam): the desk's timeline is these sixteen, in order. */
export const WEEKS = 16;
export const WEEK = 7 * 86400;

/** SOC 100 is weeks 1 to 4 and SOC 101 follows it, so SOC 101 week w is programme week 4 + w (same rule as the Calendar). */
export const progWeek = (tier: string, week: number) => (tier === "soc101" ? 4 + week : week);
/** Counted in whole calendar days from the day you joined, as the Calendar does, so the two never disagree on day 14. */
export const currentWeek = (startedAt: number, now = Date.now()) => {
  const day = (ms: number) => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000; };
  return Math.floor((day(now) - day(startedAt * 1000)) / 7) + 1;
};
// ponytail: one check. Joined 8 Dec 18:00, asked 22 Dec 09:00 local: 14 calendar days on, so week 3 (elapsed time said 2).
console.assert(currentWeek(new Date(2026, 11, 8, 18).getTime() / 1000, new Date(2026, 11, 22, 9).getTime()) === 3, "currentWeek counts calendar days");

/** How an extra practice task is named wherever it is listed. No task is one today (docs/TASKS.md section 9). */
export const EXTRA_LABEL = "Extra practice";
/** The tasks that count: everything but the extras. Totals, "of 25" and the next step are worked out from these. */
export const coreOf = <T extends { extra?: boolean }>(chapters: T[]) => chapters.filter((c) => !c.extra);

/** The desk is one page; where it opens is its hash: `#V1-C01` a chapter, `#V1-C01-4` step 4 in it, `#W5` a week. */
export const chapterHref = (id: string) => `/app/desk#${id}`;
export const stepHref = (id: string, n: number) => `/app/desk#${id}-${n}`;

export interface DeskLink { chapter?: string; step?: number; week?: number }
/** A desk hash read back. Chapter ids hold hyphens themselves, so the whole hash is tried as an id first. */
export function parseDeskLink(hash: string, ids: string[]): DeskLink | null {
  const h = decodeURIComponent(hash.replace(/^#/, ""));
  if (ids.includes(h)) return { chapter: h };
  const w = h.match(/^W(\d{1,2})$/);
  if (w && +w[1] >= 1 && +w[1] <= WEEKS) return { week: +w[1] };
  const m = h.match(/^(.+)-(\d+)$/);
  return m && ids.includes(m[1]) ? { chapter: m[1], step: +m[2] } : null;
}

/**
 * The step to do next in one chapter: the reading until the lab has an answer, then the first unanswered lab step.
 * Null once every step is answered. Lab steps are answered in order, so `done` is also the number of the last answered step.
 */
export const currentStep = (c: Pick<RecordChapter, "lab">) => (stepsDone(c.lab) ? null : c.lab.done ? c.lab.done + 1 : 0);

export interface NextUp { chapter: RecordChapter; step: number; href: string; label: string }

/**
 * The first task, in programme order, that is not submitted, and the step to open in it (extras are never next).
 * Every task before it is submitted, so it is always an open one. With every step answered what is left is to submit, on the task sheet.
 */
export function nextUp(chapters: RecordChapter[]): NextUp | null {
  const chapter = chapters.find((c) => !c.extra && !sealed(c.lab));
  if (!chapter) return null;
  const step = currentStep(chapter);
  if (step === null) return { chapter, step: chapter.lab.steps, href: chapterHref(chapter.id), label: "Submit the task" };
  return { chapter, step, href: stepHref(chapter.id, step), label: step ? `Step ${step} of ${chapter.lab.steps}` : "Read the chapter" };
}

export type StepState = "done" | "missed" | "current" | "open" | "locked";

/**
 * The state of step n (0 = the reading). Exactly one step of an unfinished chapter is `current`.
 * `open` is lab step 1 before anything is answered: it can be opened, but the reading comes first.
 * The reading is never `done`: nothing records that it was read, so once the lab has an answer it is plain `open`.
 * `passedOf` says whether step n was met, or undefined when it has no answer yet.
 */
export function stepState(lab: LabSummary, passedOf: (n: number) => boolean | undefined, n: number): StepState {
  if (n === 0) return lab.done ? "open" : "current";
  const passed = passedOf(n);
  if (passed !== undefined) return passed ? "done" : "missed";
  if (n === lab.done + 1) return lab.done ? "current" : "open";
  return lab.browse ? "open" : "locked";
}

/**
 * The task has a step that fails it alone when answered wrong, whatever the total (backend/app/soc.py `autofail`).
 * ponytail: read from the lab's own warning line, because the answer key (where `critical` lives) never reaches the
 * browser. True to the key only while the seed keeps "an autofail line if and only if a critical step".
 */
export const hasCritical = (ch: Pick<Chapter, "lab">) => ch.lab.steps.some((s) => s.critical);

/** A place name cut to its section for a narrow column: "Queue › Handover note" is "Queue". */
export const sectionOf = (place: string) => place.split(" › ")[0];

/** A task's suggested date: the last day of its programme week, counted from the learner's start. It locks nothing. */
export const dueDate = (startedAt: number, tier: string, week: number) => startedAt + progWeek(tier, week) * WEEK - 86400;

/** Minutes a step takes, from the task's own estimate: to the nearest five, never under five (GRC Mentor's rule). */
export const stepMinutes = (hrs: number, steps: number) => Math.max(5, Math.round((hrs * 60) / Math.max(1, steps) / 5) * 5);
export const aboutMin = (m: number) => `about ${m >= 90 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`}`;

/** The key result step n serves, as its place in the task's list (0 = KR1), or -1. */
export const krOf = (task: Task | undefined, n: number) => task?.krs.findIndex((k) => k.steps.includes(n)) ?? -1;

/** A step's "Done when" line without its own label, so the label is printed once by whoever shows it. */
export const doneWhen = (o: string) => o.replace(/^Done when:\s*/i, "");

export interface Evidence { step: number; i: number; block: Block }
/** One piece of evidence, with or without its chart: a table drawn at step 1 is the same table at step 4. */
export const blockKey = (b: Block) => JSON.stringify({ ...b, chart: undefined });
/** Each block once, at the first step that shows it: later steps repeat the alert they are still working. */
export function evidenceOf(ch: Chapter): Evidence[] {
  const seen = new Set<string>();
  const out: Evidence[] = [];
  for (const s of ch.lab.steps) (s.data ?? []).forEach((block, i) => {
    const k = blockKey(block);
    if (!seen.has(k)) { seen.add(k); out.push({ step: s.n, i, block }); }
  });
  return out;
}
/** A block opens once its step is reached, and stays open. */
export const evidenceOpen = (lab: LabSummary, e: Evidence) => !!lab.browse || e.step <= lab.done + 1;
/** What a locked block waits for, in GRC Mentor's words. */
export const unlockHint = (c: { taskId?: string | null; n: number }, step: number) => `Opens at ${taskCode(c)} step ${step}`;

// ponytail: no test runner here, so a runnable check (as lib/api.ts): call it from the console.
export function demo(): void {
  console.assert(stepMinutes(1.5, 9) === 10 && stepMinutes(0.25, 12) === 5 && aboutMin(95) === "about 1 h 35 min", "step minutes");
  const lab = { steps: 3, done: 3, score: 0, max: 110, complete: true, autofail: false, passed: false, passMark: 80, submitted: false };
  const c = { id: "V0-C01", lab } as RecordChapter;
  console.assert(nextUp([c])?.label === "Submit the task" && nextUp([{ ...c, lab: { ...lab, submitted: true } }]) === null, "nextUp waits for the submit");
  console.assert(nextUp([{ ...c, extra: true }]) === null && coreOf([c, { ...c, extra: true }]).length === 1, "extras are never next, never counted");
  console.assert(dueDate(0, "soc101", 1) === 5 * WEEK - 86400, "due date");
  const st = (done: number, n: number) => stepState({ ...lab, done }, () => undefined, n);
  console.assert(st(0, 0) === "current" && st(2, 0) === "open" && st(2, 3) === "current" && st(2, 4) === "locked", "the reading is never done");
  console.assert(hasCritical({ lab: { steps: [{ critical: true }] } } as Chapter) && !hasCritical({ lab: { steps: [{}] } } as Chapter) && sectionOf("Queue › Handover note") === "Queue", "critical, section");
  console.assert(doneWhen("Done when: four boxes hold a value.") === "four boxes hold a value." && doneWhen("Six sections read.") === "Six sections read.", "done when");
}
