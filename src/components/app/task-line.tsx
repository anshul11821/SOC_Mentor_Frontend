import Link from "next/link";
import type { RecordChapter } from "@/lib/record";
import { chapterHref, progWeek } from "@/lib/desk";
import { labState } from "@/lib/soc";
import { TRACKS } from "@/lib/tracks";

// A chapter and where its task stands, for the pages that point at chapters (Career, Certification). Hues are labState's:
// green passed, amber not passed, cobalt started, grey not started.

export type ChapterMap = Record<string, RecordChapter> | null;
const FILL = { mute: "bg-slate-200", steel: "bg-sky-600", green: "bg-emerald-500", amber: "bg-amber-400" } as const;
const INK = { mute: "text-slate-500", steel: "text-sky-700", green: "text-emerald-700", amber: "text-amber-800" } as const;
/** The seed's titles, so a row has its name before the record arrives, or when it does not. */
const TITLES: Record<string, string> = Object.fromEntries(TRACKS.flatMap((t) => t.chapters.map((c) => [c.id, c.title])));

/** "T3.1" from the seed: the programme week and the task's place in it. The record's own `taskId` wins once it is here. */
const CODES: Record<string, string> = Object.fromEntries(TRACKS.flatMap((t) => t.chapters.map((c) => [c.id, `T${progWeek(t.slug.replace("-", ""), c.week)}.${t.chapters.filter((x) => x.week === c.week).indexOf(c) + 1}`])));
export const codeOf = (id: string, c?: RecordChapter) => c?.taskId ?? CODES[id] ?? id;

export const passedOf = (ids: string[], chapters: ChapterMap) => ids.filter((id) => chapters?.[id]?.lab.passed).length;
/** Where a group of tasks stands: green all passed, amber one was not, cobalt one is started or passed, grey none begun. */
export function groupTone(ids: string[], chapters: ChapterMap): "mute" | "steel" | "green" | "amber" {
  const t = ids.map((id) => { const c = chapters?.[id]; return c ? labState(c.lab).tone : "mute"; });
  return t.every((x) => x === "green") ? "green" : t.includes("amber") ? "amber" : t.some((x) => x !== "mute") ? "steel" : "mute";
}
export const titleOf = (id: string, c?: RecordChapter) => c?.title ?? TITLES[id] ?? id;

/** One task as a square in its state's colour. The state is always in words beside it. */
export function TaskMark({ chapter, className = "h-3 w-3" }: { chapter?: RecordChapter; className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-[3px] ${FILL[chapter ? labState(chapter.lab).tone : "mute"]} ${className}`} />;
}

/** What the squares' colours mean. */
export function MarkKey() {
  return (
    <ul className="m-0 flex flex-wrap gap-x-5 gap-y-1 p-0 text-[13px] text-slate-600">
      {([["green", "Passed"], ["amber", "Not passed"], ["steel", "Started"], ["mute", "Not started"]] as const).map(([t, w]) => (
        <li key={t} className="flex items-center gap-2"><span aria-hidden className={`h-3 w-3 rounded-[3px] ${FILL[t]}`} />{w}</li>
      ))}
    </ul>
  );
}

/** One chapter as a row: its state's square, its title, its task code and the state in words. Opens the chapter on the desk. */
export function TaskLine({ id, chapter }: { id: string; chapter?: RecordChapter }) {
  const s = chapter && labState(chapter.lab);
  return (
    <Link href={chapterHref(id)} className="group/line focus-ring -mx-2 flex min-h-11 items-start gap-x-3 rounded-md px-2 py-2 text-[14px] leading-[1.45] no-underline transition-colors duration-150 hover:bg-slate-100 md:min-h-0 md:py-1.5">
      <TaskMark chapter={chapter} className="mt-1 h-3 w-3" />
      <span className="min-w-0 flex-1">
        <span className="block text-slate-900 group-hover/line:text-sky-800">{titleOf(id, chapter)}</span>
        <span className="block text-[13px] text-slate-500"><span className="font-mono">{codeOf(id, chapter)}</span>{s && <span className={INK[s.tone]}> · {s.label}</span>}</span>
      </span>
    </Link>
  );
}
