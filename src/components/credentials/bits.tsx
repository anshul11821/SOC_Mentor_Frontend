import Link from "next/link";
import type { RecordChapter } from "@/lib/record";
import { chapterHref } from "@/lib/desk";
import { labState } from "@/lib/soc";

// ponytail: the record and career pages' own button and list classes (docs/DESIGN.md rules 1, 2 and 10). Swap for the
// shared primitives once components/ui exports a button and a row list.
const PRESS = "focus-ring transition-[background-color,transform] duration-150 active:scale-[0.98]";
const BTN = `${PRESS} inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md px-3.5 text-[13px] font-medium no-underline sm:h-9`;
export const BTN_PRIMARY = `${BTN} bg-sky-700 text-white hover:bg-sky-800`;
export const BTN_SECONDARY = `${BTN} border border-slate-300 bg-white text-slate-900 hover:bg-slate-50`;
export const LINK = "focus-ring rounded-sm font-medium text-sky-700 underline-offset-2 hover:underline";
export const H2 = "text-[16px] font-semibold tracking-[-0.01em] text-slate-900";
/** Rows with hairlines in one surface: a list, not a stack of cards. */
export const LIST = "divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white";
export const INPUT = "focus-ring h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-[16px] text-slate-900 placeholder:text-slate-500 sm:h-9 sm:text-[14px]";

const STATE_TEXT = { mute: "text-slate-500", steel: "text-sky-700", green: "text-emerald-700", amber: "text-amber-800" } as const;

/** One chapter as a row: its id, its title and where its task stands. Opens the chapter on the desk. */
export function ChapterLink({ id, chapter }: { id: string; chapter?: RecordChapter }) {
  const s = chapter ? labState(chapter.lab) : null;
  return (
    <Link href={chapterHref(id)} className="focus-ring -mx-2 flex min-h-11 flex-wrap items-baseline gap-x-2.5 rounded-md px-2 py-2 text-[13px] no-underline transition-colors duration-150 hover:bg-slate-100 sm:min-h-0 sm:py-1.5">
      <span className="shrink-0 font-mono text-[12px] text-slate-500">{id}</span>
      <span className="min-w-0 flex-1 basis-40 text-slate-900">{chapter?.title}</span>
      {s && <span className={`shrink-0 text-[12px] ${STATE_TEXT[s.tone]}`}>{s.label}</span>}
    </Link>
  );
}
