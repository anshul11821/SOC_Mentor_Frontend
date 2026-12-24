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
const cols = "grid grid-cols-[84px_minmax(0,1fr)_88px] items-center gap-x-3 sm:grid-cols-[140px_minmax(0,1fr)_48px_84px] sm:gap-x-4";

/**
 * Score by alert type: each playbook task's score, submitted tasks only, against the pass mark, and one next step.
 * A type with nothing submitted says so and shows an empty, dashed track; it is never drawn as 0%.
 * The card fills the height it is given, so it stands level with whatever is beside it.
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
  // The programme's own next task. A learner still in SOC 100 is not sent to two places at once.
  const main = nextUp(coreOf(chapters));
  const low = [...rows].sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101))[0];

  return (
    <section aria-labelledby="by-type" className="flex min-w-0 flex-1 flex-col">
      <h2 id="by-type" className="text-[18px] font-semibold tracking-[-0.01em] text-slate-900">Score by alert type</h2>
      <p className="mt-1 text-[14px] leading-[1.55] text-slate-600" style={{ textWrap: "pretty" }}>
        Your score on the playbook task for each type: points earned out of the task&apos;s total, once it is submitted.
      </p>
      <div data-block className="mt-3 flex flex-1 flex-col rounded-xl border border-slate-200 bg-white px-4 pb-4 pt-3 sm:px-5">
        <div aria-hidden className={`${cols} h-5 text-[13px] text-slate-600`}>
          <span className="relative col-start-2"><span className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap" style={{ left: `${passMark}%` }}>Pass {passMark}%</span></span>
        </div>
        <ul className="flex flex-1 flex-col">
          {rows.map((r) => (
            <li key={r.label} className="flex flex-1">
              <Link href={chapterHref(r.c.id)} className={`${cols} focus-ring group min-h-11 w-full rounded-md text-[14px] no-underline sm:min-h-10`}>
                <span className="flex items-baseline justify-between gap-2"><span className="font-medium text-slate-900 transition-colors duration-150 group-hover:text-sky-700">{r.label}</span><span className="font-mono text-[13px] text-slate-500 max-sm:sr-only">{taskCode(r.c)}</span></span>
                <span aria-hidden className="relative flex items-center self-stretch">
                  <span className={`h-3.5 w-full rounded-r-[4px] ${r.pct === null ? "border border-dashed border-slate-300" : "bg-slate-100"}`}>
                    {r.pct !== null && <span className={`draw-once block h-full rounded-r-[4px] ${r.c.lab.passed ? "bg-emerald-600" : "bg-amber-500"}`} style={{ width: `${Math.min(100, r.pct)}%` }} />}
                  </span>
                  <span className="absolute inset-y-0 border-l-[1.5px] border-dashed border-slate-500" style={{ left: `${passMark}%` }} />
                </span>
                {r.pct === null
                  ? <span className="text-right text-[13px] text-slate-600 sm:col-span-2">Not submitted</span>
                  : <>
                    <span className="text-right font-mono text-[15px] font-semibold tabular-nums text-slate-900">{r.pct}%</span>
                    <span className={`whitespace-nowrap text-[13px] font-medium max-sm:sr-only ${r.c.lab.passed ? "text-emerald-700" : "text-amber-800"}`}>{r.c.lab.passed ? "Passed" : "Not passed"}</span>
                  </>}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t border-slate-100 pt-3 text-[14px] leading-[1.55] text-slate-700">
          {weak ? (
            <>{weak.label} is your weakest area at {weak.pct}%{weak.c.lab.autofail ? ", and a critical step was wrong" : ""}. <Link href={chapterHref(weak.c.id)} className={link}>Read what you lost on {taskCode(weak.c)}</Link>, then start it again.</>
          ) : todo && way ? (
            way.chapter.id === todo.c.id
              ? <>Next, fill in {todo.label}. <Link href={way.href} className={link}>Open {taskCode(todo.c)}</Link>.</>
              : main?.chapter.id === way.chapter.id
                ? <>{todo.label} has nothing submitted yet. SOC 101 opens in order, so <Link href={way.href} className={link}>{way.chapter.lab.done ? "carry on with" : "start"} {taskCode(way.chapter)}</Link>.</>
                : <>{todo.label} has nothing submitted yet. These six tasks are in SOC 101, which opens in order. Its next task is {taskCode(way.chapter)}.</>
          ) : (
            <>All six are passed. The lowest is {low.label} at {low.pct}%. <Link href={chapterHref(low.c.id)} className={link}>Look over {taskCode(low.c)}</Link>.</>
          )}
        </p>
      </div>
    </section>
  );
}
