import Link from "next/link";
import { chapterHref, coreOf, nextUp } from "@/lib/desk";
import type { RecordChapter } from "@/lib/record";
import { sealed, taskCode } from "@/lib/soc";

/** The alert types and the one playbook task that examines each. */
const TYPES: [string, string][] = [
  ["V1-C06", "Phishing"], ["V1-C07", "Malware"], ["V1-C08", "Credentials"],
  ["V1-C09", "Web attacks"], ["V1-C10", "Insider"], ["V1-C11", "Cloud"],
];
const link = "focus-ring rounded-sm font-medium text-sky-700 underline decoration-sky-700/30 underline-offset-2 hover:decoration-sky-700";

/**
 * Score by alert type: each playbook task's score, submitted tasks only, against the pass mark, and one next step.
 * A type with nothing submitted says so; it is never drawn as 0%.
 */
export function SkillBars({ chapters, passMark }: { chapters: RecordChapter[]; passMark: number }) {
  const rows = TYPES.flatMap(([id, label]) => {
    const c = chapters.find((x) => x.id === id);
    // Rounded down, so a figure beside the pass line never reads as met when it is not.
    return c ? [{ c, label, pct: sealed(c.lab) ? Math.floor((100 * c.lab.score) / c.lab.max) : null }] : [];
  });
  if (!rows.length) return null;
  const weak = rows.filter((r) => r.pct !== null && !r.c.lab.passed).sort((a, b) => a.pct! - b.pct!)[0];
  const todo = rows.find((r) => r.pct === null);
  // Tasks open in order, so the way to an unsubmitted type is the first unsubmitted task of its tier.
  const way = todo && nextUp(coreOf(chapters).filter((x) => x.tier === todo.c.tier));
  const low = [...rows].sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101))[0];

  return (
    <section aria-labelledby="by-type">
      <h2 id="by-type" className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">Score by alert type</h2>
      <p className="mt-1 max-w-[72ch] text-[13px] leading-[1.55] text-slate-600">
        Your score on the playbook task for each type: points earned out of the task&apos;s total, once it is submitted. The line is the {passMark}% pass mark.
      </p>
      <div data-block className="mt-3 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:px-5">
        <ul className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[88px_minmax(0,1fr)_40px] items-center gap-x-3 text-[13px]">
              <span className="text-slate-900">{r.label}</span>
              {r.pct === null ? (
                <span className="col-span-2 text-slate-600">Nothing submitted yet</span>
              ) : (
                <>
                  <span aria-hidden className="relative h-2.5 rounded-[2px] bg-slate-100">
                    <span className={`absolute inset-y-0 left-0 rounded-[2px] ${r.c.lab.passed ? "bg-emerald-500" : "bg-amber-500"}`} style={{ width: `${Math.min(100, r.pct)}%` }} />
                    <span className="absolute -inset-y-1 w-0.5 bg-slate-900" style={{ left: `${passMark}%` }} />
                  </span>
                  <span className="text-right font-mono tabular-nums text-slate-900">{r.pct}%<span className="sr-only">{r.c.lab.passed ? ", passed" : ", not passed"}</span></span>
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-slate-100 pt-3 text-[13px] leading-[1.55] text-slate-700">
          {weak ? (
            <>{weak.label} is your weakest area at {weak.pct}%{weak.c.lab.autofail ? ", and a critical step was wrong" : ""}. <Link href={chapterHref(weak.c.id)} className={link}>Read what you lost on {taskCode(weak.c)}</Link>, then start it again.</>
          ) : todo && way ? (
            way.chapter.id === todo.c.id
              ? <>Next, fill in {todo.label}. <Link href={way.href} className={link}>Open {taskCode(todo.c)}</Link>.</>
              : <>{todo.label} has nothing submitted. Tasks open in order, so <Link href={way.href} className={link}>carry on with {taskCode(way.chapter)}</Link>.</>
          ) : (
            <>All six are passed. The lowest is {low.label} at {low.pct}%. <Link href={chapterHref(low.c.id)} className={link}>Look over {taskCode(low.c)}</Link>.</>
          )}
        </p>
      </div>
    </section>
  );
}
