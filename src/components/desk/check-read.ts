import type { CheckReviewQuestion } from "@/lib/soc";

/** A task to read again after a marked check: its sections, and the numbers of the questions marked wrong there. */
export interface ReadAgain { chapter: string; task: string; title: string; secs: string[]; qs: number[] }

/** The tasks the wrong answers come from, the most missed first; two missed alike stay in the paper's order. */
export function readAgain(questions: Pick<CheckReviewQuestion, "right" | "ref">[]): ReadAgain[] {
  const by = new Map<string, ReadAgain>();
  questions.forEach(({ right, ref }, i) => {
    if (right) return;
    const x = by.get(ref.chapter) ?? { chapter: ref.chapter, task: ref.taskId ?? ref.chapter, title: ref.title ?? "", secs: [], qs: [] };
    x.qs.push(i + 1);
    if (!x.secs.includes(ref.sec)) x.secs.push(ref.sec);
    by.set(ref.chapter, x);
  });
  return [...by.values()].sort((a, b) => b.qs.length - a.qs.length);
}

// ponytail: no test runner here, so a runnable check (as lib/desk.ts): `demo()` from the console or node.
export function demo(): void {
  const q = (chapter: string, sec: string, right = false) => ({ right, ref: { chapter, taskId: `T${chapter}`, title: "", sec } });
  const r = readAgain([q("1", "A", true), q("1", "A"), q("2", "B"), q("3", "C", true), q("2", "B"), q("2", "D")]);
  console.assert(r.map((x) => x.task).join() === "T2,T1", "most missed first, a task with nothing wrong left out");
  console.assert(r[0].qs.join() === "3,5,6" && r[0].secs.join() === "B,D", "its question numbers, each section once");
  console.assert(readAgain([q("1", "A", true)]).length === 0, "nothing wrong, nothing to read");
}
