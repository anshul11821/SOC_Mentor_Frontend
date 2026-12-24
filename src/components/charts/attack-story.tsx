import { Icon } from "@/components/icon";
import type { StoryDay } from "@/lib/soc";

/**
 * The capstone's one attack, told day by day once the review is open (docs/upgrade/SPEC.md, contract 7): a square for
 * every alert in the order it fired, the attack's own filled in, and under it what happened. Each event opens its alert
 * and says whether your verdict on it was right. `right` is null for an alert the review does not hold.
 */
export function AttackStory({ story, right, onOpen }: { story: StoryDay[]; right: (ref: string) => boolean | null; onOpen: (ref: string) => void }) {
  const events = story.flatMap((d) => d.events), got = events.filter((e) => right(e.ref)).length;
  const total = story.reduce((n, d) => n + d.total, 0);
  if (!events.length) return null;
  return (
    <section data-q-story aria-labelledby="q-story" className="mt-6">
      <h2 id="q-story" className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">The attack, day by day</h2>
      <p className="m-0 mt-1 max-w-[78ch] text-[13px] leading-[1.5] text-slate-600">One attack ran through these {total} alerts. Each square is an alert in the order it fired, and the filled ones are the attack. Your verdict was right on {got} of its {events.length} alerts.</p>
      <div className="mt-3.5 grid gap-x-8 gap-y-6 @[760px]:grid-cols-3">
        {story.map((d) => {
          const hit = new Set(d.events.map((e) => e.pos));
          return (
            <section key={d.day} aria-label={`Day ${d.day}: ${d.title}`} className="min-w-0">
              <h3 className="m-0 text-[14px] font-semibold text-slate-900">Day {d.day}: {d.title}</h3>
              <div role="img" aria-label={`${hit.size} of the day's ${d.total} alerts belong to the attack: ${[...hit].sort((a, b) => a - b).map((n) => `number ${n}`).join(", ")}`} className="mt-2 grid grid-cols-[repeat(20,minmax(0,1fr))] gap-[3px]">
                {Array.from({ length: d.total }, (_, i) => <span key={i} className={`h-3.5 rounded-[3px] ${hit.has(i + 1) ? "bg-[var(--accent)]" : "bg-slate-200"}`} />)}
              </div>
              <ol className="m-0 mt-2.5 list-none p-0">
                {d.events.map((e) => {
                  const ok = right(e.ref);
                  return (
                    <li key={e.ref} className="border-t border-slate-200">
                      <button type="button" data-q-story-open={e.ref} onClick={() => onOpen(e.ref)} className="focus-ring grid w-full grid-cols-[44px_minmax(0,1fr)_16px] items-start gap-x-2 rounded py-2 text-left text-[13px] leading-[1.45] max-md:min-h-11 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#f5f7fc]">
                        <span className="font-mono font-medium tabular-nums text-sky-800">{e.time.slice(0, 5)}</span>
                        <span className="min-w-0 text-slate-800 [overflow-wrap:anywhere]">{e.text} <span className="font-mono text-[12px] text-slate-500">{e.ref}</span></span>
                        {ok !== null && <span className={`mt-px grid h-4 w-4 place-items-center rounded-full text-white ${ok ? "bg-emerald-600" : "bg-amber-500"}`}><Icon name={ok ? "check" : "minus"} size={10} strokeWidth={3.5} /><span className="sr-only">{ok ? "your verdict was right" : "your verdict was not right"}</span></span>}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </section>
  );
}
