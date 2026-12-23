import type { RecordChapter } from "@/lib/record";

/** A task's steps as squares: emerald met, amber not met, slate not reached. The count sits beside it in mono. Same drawing as the dashboard's. */
export function StepSquares({ c }: { c: RecordChapter }) {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="flex gap-[3px]">
        {Array.from({ length: c.lab.steps }, (_, i) => {
          const a = c.steps.find((x) => x.n === i + 1);
          return <span key={i} className={`h-2 w-2 rounded-[2px] ${a ? (a.passed ? "bg-emerald-500" : "bg-amber-500") : "bg-slate-200"}`} />;
        })}
      </span>
      <span className="font-mono text-[12px] tabular-nums text-slate-600">{c.lab.done}/{c.lab.steps}<span className="sr-only"> steps done</span></span>
    </span>
  );
}
