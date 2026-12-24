"use client";

import { Fragment, useEffect, useRef } from "react";
import { Icon } from "@/components/icon";
import { OrgBadge } from "@/components/org-badge";
import { TIERS, labState, sealed, stepsDone, taskCode, taskName, type QueueSummary } from "@/lib/soc";
import { fmtDate, type LearnerRecord, type RecordChapter } from "@/lib/record";
import { WEEK, WEEKS, aboutMin, currentWeek, progWeek, EXTRA_LABEL, coreOf } from "@/lib/desk";
import { TASK_INK, chapterSources, taskTone, techLabel, weekTitle } from "@/lib/desk-look";
import { CaseFile, Fact, StageBand } from "./case-file";
import { useDesk, useDeskUi } from "./desk-context";
import { WeekExtras } from "./week-extras";
import { queueBest, queueLab, queueState } from "./queue-screen";

/*
 * The desk's navigation: the sixteen weeks as one strip, the week's tasks as a list down the left, and the week's
 * own page. One meaning a colour (docs/site-redesign/APP_PATTERN.md, "Desk colour coding"): cobalt is where you are
 * and what to press, green is passed, red is not passed, amber is a date gone by, and each client organisation has
 * its own badge. The week is the programme week, 1 to 16: SOC 100 is weeks 1 to 4 and SOC 101 weeks 5 to 16.
 * Weeks 15 and 16 hold no task: their work is a queue item (the capstone, the L1 triage exam), and every surface
 * here reads its state from that item instead (docs/range/QUEUE_SPEC.md F4).
 * The panel is on the sheet's tint (`--sheet`), one step lighter than the frame around the desk; the work is on white.
 */

export const weekChapters = (rec: LearnerRecord, w: number) => rec.chapters.filter((c) => progWeek(c.tier, c.week) === w);
export const tierOfWeek = (w: number) => (w <= 4 ? "soc100" : "soc101");
/** "SOC 101 week 1": the week as its own tier counts it. */
export const tierWeekLabel = (w: number) => `${TIERS[tierOfWeek(w)].name} week ${w <= 4 ? w : w - 4}`;
/** A state's ink (lib/desk-look.ts): grey not started, cobalt under way, green passed, red not passed, amber waiting. */
export const STATE_INK = TASK_INK;
/** The client organisations of a list of tasks, each once, in task order. */
export const orgsOf = (cs: { tenant?: string | null }[]) => [...new Set(cs.flatMap((c) => c.tenant?.split(" and ") ?? []))];

const fine = "[@media(hover:hover)_and_(pointer:fine)]";
const hover = `${fine}:hover:bg-[var(--frame-hover)]`;
const dim = "text-[#586688]"; // the lightest words on the tint: 5.3:1 on --sheet
const codeChip = (locked: boolean) => `rounded px-1 py-0.5 font-mono text-[12px] font-medium leading-none ${locked ? "bg-[#e3e8f3] text-[#586688]" : "bg-[#e1e9fc] text-sky-800"}`;

/**
 * A task as the panel names it: its id ("T5.1", or "Ch. 3" until the build has worked one out), its title, and whether
 * it is locked behind an earlier task (docs/TASKS.md: tasks open in order inside a tier; dates lock nothing).
 */
function useTask() {
  const { rows } = useDesk();
  return (c: RecordChapter) => {
    const r = rows[c.id];
    const locked = r?.open === false;
    return { code: taskCode({ taskId: r?.taskId ?? c.taskId, n: c.n }), name: taskName({ taskTitle: r?.taskTitle ?? c.taskTitle, title: c.title }), locked, lockedBy: r?.lockedBy ?? null, why: locked ? `Opens when every earlier required ${TIERS[c.tier]?.name ?? ""} task is submitted${r.lockedBy ? `. Next: ${r.lockedBy}` : ""}` : "", owner: r?.owner, hrs: r?.hrs };
  };
}

/**
 * A task's round state mark: a lock, an empty ring (not started), a cobalt ring filling as steps are answered, a full
 * cobalt ring with a dot (every step answered, not submitted), a green tick (passed) or a red cross (not passed).
 */
export function Mark({ c, locked = false, size = 18 }: { c: Pick<RecordChapter, "lab">; locked?: boolean; size?: number }) {
  const box = { width: size, height: size };
  if (locked) return <span className="grid shrink-0 place-items-center rounded-full bg-[#e3e8f3] text-[#586688]" style={box}><Icon name="lock" size={Math.round(size * 0.56)} strokeWidth={2} /></span>;
  const tone = taskTone(c.lab);
  if (tone === "green" || tone === "rose")
    return <span className={`grid shrink-0 place-items-center rounded-full text-white ${tone === "green" ? "bg-emerald-600" : "bg-rose-600"}`} style={box}><Icon name={tone === "green" ? "check" : "x"} size={Math.round(size * 0.6)} strokeWidth={3.2} /></span>;
  const stroke = 3.5, r = 14 - stroke / 2, len = 2 * Math.PI * r;
  const value = c.lab.done / Math.max(1, c.lab.steps);
  return (
    <span className="relative grid shrink-0 place-items-center" style={box}>
      <svg viewBox="0 0 28 28" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle cx="14" cy="14" r={r} fill="none" strokeWidth={stroke} className="stroke-[#c3cee8]" />
        <circle cx="14" cy="14" r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - value)}
          className="stroke-[var(--accent)] transition-[stroke-dashoffset] duration-200 ease-out motion-reduce:transition-none" />
      </svg>
      {stepsDone(c.lab) && <span className="relative h-[30%] w-[30%] rounded-full bg-[var(--accent)]" />}
    </span>
  );
}

/** One week, counted: steps answered over steps in the week, and where its tasks have got to. */
function weekState(all: RecordChapter[]) {
  const cs = coreOf(all); // an extra practice task is never counted
  const total = cs.reduce((n, c) => n + c.lab.steps, 0);
  const done = cs.reduce((n, c) => n + c.lab.done, 0);
  const passed = cs.filter((c) => c.lab.passed).length;
  const failed = cs.some((c) => taskTone(c.lab) === "rose");
  return { total, done, passed, value: total ? done / total : 0, tone: cs.length > 0 && passed === cs.length ? "green" as const : failed ? "rose" as const : "steel" as const };
}
const BAR = { green: "bg-emerald-600", rose: "bg-rose-600", steel: "bg-[var(--accent)]" };

/**
 * The header timeline: sixteen cells in a strip, under their tier's name. Each cell: the week, the badges of the
 * organisations it works for, and a rule along its foot that fills as the week's steps are answered: cobalt under
 * way, green when every task in it is passed, red when one was not. The week on screen is the white cell. The week
 * the start date puts today in carries a dot. No date locks a week; a week whose tasks all wait shows a lock.
 */
export function WeekTimeline({ rec, week, onWeek }: { rec: LearnerRecord; week: number; onWeek: (n: number) => void }) {
  const today = currentWeek(rec.startedAt);
  const task = useTask();
  const { queues } = useDesk();
  // On a screen too narrow for sixteen cells the strip scrolls; keep the week on screen in view.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = nav.current;
    const cell = el?.querySelector<HTMLElement>("[aria-current=true]");
    if (el && cell && el.scrollWidth > el.clientWidth) el.scrollTo({ left: cell.offsetLeft - (el.clientWidth - cell.offsetWidth) / 2 });
  }, [week]);
  return (
    <nav ref={nav} aria-label="Weeks" className="@container flex h-full min-w-0 flex-1 overflow-x-auto overscroll-x-contain bg-[var(--sheet)] [scrollbar-width:none]">
      {Array.from({ length: WEEKS }, (_, i) => i + 1).map((w) => {
        const cs = weekChapters(rec, w);
        // A week with no task is its queue item: the rule along its foot, the lock and the tooltip all come from it.
        const q = cs.length ? undefined : queues.find((x) => x.week === w);
        const qs = q && queueState(q);
        const s = q && qs ? { ...weekState(cs), value: queueLab(q).done / 100, tone: qs.tone === "green" ? "green" as const : qs.tone === "rose" ? "rose" as const : "steel" as const } : weekState(cs);
        const here = w === week;
        const locked = q ? !q.open : cs.length > 0 && cs.every((c) => task(c).locked);
        const orgs = orgsOf(cs);
        const tier = TIERS[tierOfWeek(w)];
        return (
          <Fragment key={w}>
            {(w === 1 || w === 5) && (
              <span aria-hidden data-tier-head className={`flex shrink-0 flex-col justify-center whitespace-nowrap pl-4 pr-2 leading-tight ${w === 5 ? "ml-1 border-l border-[var(--frame-hair)]" : ""}`}>
                <span className="text-[12px] font-semibold text-[var(--frame-ink)]">{tier.name}</span>
                <span className={`text-[12px] ${dim} max-md:hidden`}>{tier.volume}</span>
              </span>
            )}
            <button type="button" aria-current={here} onClick={() => onWeek(w)}
              title={`Week ${w}, ${weekTitle(w)} (${tierWeekLabel(w)})${q && qs ? `: ${q.title}. ${qs.label}` : cs.length ? `: ${cs.map((c) => task(c).name).join("; ")}. ${locked ? task(cs[0]).why : `${s.done} of ${s.total} steps done`}` : ""}${w === today ? ". Today is in this week" : ""}`}
              className={`focus-ring relative flex min-w-[52px] flex-[1_0_52px] touch-manipulation select-none items-center justify-center gap-1.5 px-1 transition-colors duration-150 [outline-offset:-2px] ${here ? "bg-white text-[var(--frame-ink)] shadow-[inset_1px_0_0_var(--frame-hair),inset_-1px_0_0_var(--frame-hair)]" : `text-[var(--frame-dim)] ${hover}`}`}>
              <span className={`font-mono text-[12px] tabular-nums ${here ? "font-semibold" : "font-medium"}`}>W{w}</span>
              {locked && <><Icon name="lock" size={11} strokeWidth={2} className="text-[#586688]" /><span className="sr-only">locked</span></>}
              {/* The badges need the room of a wide strip: under about 1100px of strip the week and its rule carry it. */}
              <span className="hidden items-center gap-0.5 @[1100px]:flex">{orgs.map((o) => <OrgBadge key={o} name={o} size={16} ring={here ? "#fff" : "var(--sheet)"} />)}</span>
              {w === today && <span className="absolute left-1/2 top-[5px] h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[var(--accent)]" aria-label="today" />}
              <span aria-hidden className="absolute inset-x-2 bottom-0 h-[3px] overflow-hidden rounded-full bg-[#d2dbee]">
                <span className={`block h-full origin-left ${BAR[s.tone]}`} style={{ transform: `scaleX(${s.tone === "steel" ? s.value : 1})` }} />
              </span>
            </button>
          </Fragment>
        );
      })}
    </nav>
  );
}

const label = `text-[12px] font-semibold ${dim}`;

interface PanelProps { rec: LearnerRecord; week: number; /** The chapter on screen, or null when the week's own page is. */ chapterId: string | null; onOverview: () => void; onChapter: (id: string) => void }

/** The left column: the week, its overview card and its tasks, then the long view at the foot. */
export function WeekPanel({ rec, week, chapterId, onOverview, onChapter, onCollapse }: PanelProps & { onCollapse: () => void }) {
  const task = useTask();
  const { queues } = useDesk();
  const all = coreOf(rec.chapters);
  const cs = weekChapters(rec, week);
  const steps = all.reduce((n, c) => n + c.lab.steps, 0);
  const done = all.reduce((n, c) => n + c.lab.done, 0);
  const passed = all.filter((c) => c.lab.passed).length;
  // A week counts when every task in it is passed; a week with no task (15, 16) when its queue item is.
  const weeksDone = Array.from({ length: WEEKS }, (_, i) => i + 1).filter((w) => { const x = coreOf(weekChapters(rec, w)); return x.length ? x.every((c) => c.lab.passed) : !!queues.find((q) => q.week === w)?.passed; }).length;
  // The same figure as the top bar (components/app/program-progress.tsx): the share of task steps answered.
  const pct = Math.round((done / Math.max(1, steps)) * 100);
  const overview = chapterId === null;
  const count = "flex items-center gap-1.5 whitespace-nowrap";
  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--sheet)]">
      <div className="flex shrink-0 items-center justify-between py-2 pl-4 pr-2">
        <h2 className="m-0 text-[15px] font-semibold text-[var(--frame-ink)]">Week {week}<span className={`ml-2 text-[12px] font-normal ${dim}`}>{tierWeekLabel(week)}</span></h2>
        <button type="button" onClick={onCollapse} aria-label="Hide the week panel" title="Hide the week panel"
          className={`focus-ring grid h-8 w-8 place-items-center rounded-md ${dim} transition-colors duration-150 ${hover}`}>
          <Icon name="chevronLeft" size={16} />
        </button>
      </div>

      <div className="desk-scroll min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
        <button type="button" onClick={onOverview} aria-current={overview ? "page" : undefined} data-week-card
          className={`focus-ring flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors duration-150 ${overview ? "border-[var(--accent)] bg-[#dfe8fd]" : `border-[#c9d7f8] bg-[#e9effd] ${fine}:hover:bg-[#dfe8fd]`}`}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-[var(--accent)] text-white"><Icon name="layers" size={18} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold leading-tight text-[var(--frame-ink)]">Week {week} overview</span>
            <span className="mt-0.5 block text-[12px] leading-snug text-[var(--frame-dim)] [text-wrap:pretty]">{weekTitle(week)}</span>
          </span>
          <Icon name="chevronRight" size={14} className="shrink-0 text-sky-700" />
        </button>

        {cs.length > 0 && <h3 className={`${label} m-0 flex items-baseline justify-between px-1.5 pb-1.5 pt-4`}>Tasks<span className="font-mono font-normal tabular-nums">{coreOf(cs).filter((c) => c.lab.passed).length}/{coreOf(cs).length} passed</span></h3>}
        <ul className="m-0 grid list-none gap-1 p-0">
          {cs.map((c) => {
            const here = c.id === chapterId;
            const s = labState(c.lab);
            const t = task(c);
            return (
              <li key={c.id}>
                <button type="button" onClick={() => onChapter(c.id)} aria-current={here ? "page" : undefined}
                  className={`focus-ring grid w-full grid-cols-[20px_minmax(0,1fr)] gap-2.5 rounded-lg border px-2 py-2.5 text-left transition-colors duration-150 ${here ? "border-[#9db6f3] bg-white shadow-[0_1px_2px_rgba(20,31,66,0.1),0_10px_18px_-8px_rgba(20,31,66,0.32)]" : `border-transparent ${hover}`}`}>
                  <span className="pt-px"><Mark c={c} locked={t.locked} size={20} /></span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className={codeChip(t.locked)}>{t.code}</span>
                      {c.tenant && <OrgBadge name={c.tenant} size={16} />}
                      {!!t.hrs && <span className={`ml-auto flex items-center gap-1 text-[12px] tabular-nums ${dim}`}><Icon name="clock" size={12} />{t.hrs} h</span>}
                    </span>
                    <span className={`mt-1.5 block text-[13px] leading-[1.4] [text-wrap:pretty] ${t.locked ? "text-[var(--frame-dim)]" : "font-medium text-[var(--frame-ink)]"}`}>{t.name}</span>
                    {c.extra && <span data-extra className={`mt-1 block text-[12px] font-medium ${dim}`}>{EXTRA_LABEL}, not required</span>}
                    <span className={`mt-1 block text-[12px] tabular-nums ${dim}`}>
                      {t.locked ? <span title={t.why}>Locked</span> : <><span className={`font-medium ${STATE_INK[taskTone(c.lab)]}`}>{s.label}</span>, {c.lab.done} of {c.lab.steps} steps</>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <WeekExtras week={week} tier={tierOfWeek(week)} placement="rail" />
      </div>

      <section aria-labelledby="programme" className="shrink-0 border-t border-[var(--frame-hair)] px-4 pb-4 pt-3">
        <div className="flex items-baseline justify-between">
          <h2 id="programme" className="m-0 text-[13px] font-semibold text-[var(--frame-ink)]">Your programme</h2>
          <span className="font-mono text-[13px] font-semibold tabular-nums text-[var(--frame-ink)]">{pct}%</span>
        </div>
        <div className="my-2 h-1.5 overflow-hidden rounded-full bg-[#d2dbee]">
          <div className={`h-full origin-left rounded-full transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${pct === 100 ? "bg-emerald-600" : "bg-[var(--accent)]"}`} style={{ transform: `scaleX(${pct / 100})` }} />
        </div>
        <p className={`m-0 flex flex-wrap justify-between gap-x-3 gap-y-1 text-[12px] tabular-nums ${dim}`}>
          <span className={count}><Icon name="checkSquare" size={13} />{passed}/{all.length} tasks passed</span>
          <span className={count}><Icon name="list" size={13} />{done}/{steps} steps</span>
          <span className={count}><Icon name="calendar" size={13} />{weeksDone}/{WEEKS} weeks</span>
        </p>
      </section>
    </div>
  );
}

/** The panel folded: a slim rail that still says where you are. Each task's mark stays one click away. */
export function WeekRail({ rec, week, chapterId, onOverview, onChapter, onExpand }: PanelProps & { onExpand: () => void }) {
  const task = useTask();
  const cell = "focus-ring grid w-full place-items-center transition-colors duration-150 [outline-offset:-2px]";
  return (
    <div className="flex min-h-full flex-col bg-[var(--sheet)]">
      <button type="button" onClick={onExpand} aria-label="Show the week panel" title="Show the week panel" className={`${cell} h-11 ${dim} ${hover}`}>
        <Icon name="chevronRight" size={16} />
      </button>
      <button type="button" onClick={onOverview} aria-label={`Week ${week} overview`} title={`Week ${week} overview: ${weekTitle(week)}`} aria-current={chapterId === null ? "page" : undefined} className={`${cell} h-12 ${hover}`}>
        <span className={`grid h-8 w-8 place-items-center rounded-md ${chapterId === null ? "bg-[var(--accent)] text-white" : "bg-[#dfe8fd] text-sky-700"}`}><Icon name="layers" size={16} /></span>
      </button>
      {weekChapters(rec, week).map((c) => {
        const t = task(c);
        const here = c.id === chapterId;
        return (
          <button key={c.id} type="button" onClick={() => onChapter(c.id)} aria-label={`${t.code}: ${t.name}`} title={`${t.code}: ${t.name}. ${c.extra ? `${EXTRA_LABEL}, not required. ` : ""}${t.locked ? t.why : labState(c.lab).label}`}
            aria-current={here ? "page" : undefined} className={`${cell} gap-1 py-2.5 ${here ? "bg-white shadow-[inset_0_1px_0_var(--frame-hair),inset_0_-1px_0_var(--frame-hair)]" : hover}`}>
            <Mark c={c} locked={t.locked} size={18} />
            <span className={`font-mono text-[11px] font-medium ${here ? "text-sky-800" : dim}`}>{t.code}</span>
          </button>
        );
      })}
      <WeekExtras week={week} tier={tierOfWeek(week)} placement="fold" />
    </div>
  );
}

/** Below `lg` there is no left column: the week's tasks ride above the sheet as pills, each with its mark. */
export function ChapterPills({ rec, week, chapterId, onOverview, onChapter }: PanelProps) {
  const task = useTask();
  const pill = "focus-ring flex h-11 min-w-0 shrink-0 touch-manipulation select-none items-center gap-2 rounded-md px-2.5 text-left text-[13px] transition-colors duration-150 md:h-9";
  const on = "bg-white font-medium text-[var(--frame-ink)] shadow-[inset_0_0_0_1px_#9db6f3]";
  // The row scrolls: keep the pill of the page on screen in view.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = nav.current, pill = el?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && pill) el.scrollLeft = pill.offsetLeft - (el.clientWidth - pill.offsetWidth) / 2;
  }, [chapterId, week]);
  return (
    <nav ref={nav} aria-label={`Week ${week} tasks`} className="relative flex min-w-0 items-center gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
      <button type="button" onClick={onOverview} aria-current={chapterId === null ? "page" : undefined} className={`${pill} ${chapterId === null ? on : `text-[var(--frame-dim)] ${hover}`}`}>
        <span className="grid h-6 w-6 place-items-center rounded bg-[var(--accent)] text-white"><Icon name="layers" size={13} /></span> Week {week}
      </button>
      {weekChapters(rec, week).map((c) => {
        const t = task(c);
        return (
          <button key={c.id} type="button" onClick={() => onChapter(c.id)} aria-current={c.id === chapterId ? "page" : undefined} title={t.locked ? `${t.name}. ${t.why}` : t.name}
            className={`${pill} max-w-[70vw] ${c.id === chapterId ? on : `text-[var(--frame-dim)] ${hover}`}`}>
            <Mark c={c} locked={t.locked} size={18} />
            <span className={codeChip(t.locked)}>{t.code}</span>
            <span className="truncate">{t.name}</span>
            {c.extra && <span data-extra className={`shrink-0 text-[12px] ${dim}`}>{EXTRA_LABEL}</span>}
          </button>
        );
      })}
    </nav>
  );
}

/** Where the week stands, on the band: the desk's four tones, light enough for the stage. */
const BAND = {
  steel: { ink: "text-white", glyph: "" }, // its button says it
  green: { ink: "text-emerald-300", glyph: "check" },
  rose: { ink: "text-rose-300", glyph: "x" },
  mute: { ink: "text-[var(--stage-text)]", glyph: "lock" },
} as const;

/** The tries at a week's queue item, every one drawn, used or not: the week's task table, with a row a try. */
function QueueAttempts({ q, allowed, over, onOpen }: { q: QueueSummary; allowed: number; /** Not passed and none left: only then is a try red. */ over: boolean; /** Where the band's button goes elsewhere, the way back in. */ onOpen?: () => void }) {
  const exam = q.kind === "exam", noun = exam ? "Sitting" : "Attempt";
  const pct = (n: number | null) => (n === null ? null : `${n}%`);
  const heads = [...(exam ? ["Hostile or not", "What settles it"] : ["Days", "Score"]), "Verdicts right", "Result", "Date"];
  const cols = "@[720px]:grid @[720px]:grid-cols-[84px_repeat(5,minmax(0,1fr))] @[720px]:gap-x-5";
  const pad = "px-4 @[640px]:px-6";
  return (
    <section data-week-attempts aria-labelledby="week-attempts">
      <div className={`flex items-baseline justify-between gap-x-4 pb-2 pt-3.5 ${pad}`}>
        <h2 id="week-attempts" className="m-0 text-[15px] font-semibold tracking-[-0.01em] text-slate-900">Your {exam ? "sittings" : "attempts"}</h2>
        {onOpen && <button type="button" data-q-item={q.id} onClick={onOpen} className="focus-ring rounded text-[13px] font-medium text-sky-700 underline underline-offset-2">Open {q.id}</button>}
      </div>
      <div aria-hidden className={`hidden border-y border-slate-200 bg-slate-50 py-1.5 text-[12px] font-medium text-slate-500 ${pad} ${cols}`}><span>{noun}</span>{heads.map((h) => <span key={h}>{h}</span>)}</div>
      <ol className="m-0 list-none border-b border-slate-200 p-0 @max-[719px]:border-t">
        {Array.from({ length: allowed }, (_, i) => i + 1).map((n) => {
          const a = q.attempts.find((x) => x.n === n), now = q.live?.attempt === n;
          const fail = over ? { ink: "text-rose-700", bar: "bg-rose-600" } : { ink: "text-amber-700", bar: "bg-amber-500" };
          const days = (
            <span className="flex gap-1">
              {Array.from({ length: q.parts }, (_, d) => <span key={d} aria-hidden title={`Day ${d + 1}`} className={`h-2 w-6 rounded-[2px] ${a ? (a.passed ? "bg-emerald-500" : fail.bar) : now && d + 1 < q.live!.part ? "bg-[var(--accent)]" : now && d + 1 === q.live!.part ? "bg-[#9db6f3]" : "bg-slate-200"}`} />)}
              {now && <span className="sr-only">day {q.live!.part} of {q.parts}</span>}
            </span>
          );
          const cells = [...(exam ? [a && pct(a.hostile), a && pct(a.cause)] : [days, a && pct(a.score)]), a && `${a.right} of ${a.total}`,
            <span key="r" className={`font-medium ${a ? (a.passed ? "text-emerald-700" : fail.ink) : now ? "text-sky-700" : "text-slate-500"}`}>{a ? (a.passed ? "Passed" : "Not passed") : now ? "In progress" : "Not used"}</span>, a && fmtDate(a.at)];
          return (
            <li key={n} className={`flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 py-2.5 text-[14px] tabular-nums text-slate-900 first:border-t-0 ${pad} ${cols} ${now ? "bg-sky-50/70 shadow-[inset_3px_0_0_#2644a8]" : ""}`}>
              <span className={`font-medium ${a || now ? "" : "text-slate-500"}`}><span className="@[720px]:sr-only">{noun} </span>{n}</span>
              {cells.map((x, i) => (
                <span key={i} className={x ? "" : "hidden text-slate-400 @[720px]:block"}>{x ? <>{typeof x === "string" && i < 3 && <span className="text-[13px] text-slate-500 @[720px]:sr-only">{heads[i]} </span>}{x}</> : <span aria-hidden>-</span>}</span>
              ))}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** The week, before its tasks: what it is, where it stands and the one thing to do next, then its tasks, who they are for and how far each has got. */
export function WeekOverview({ rec, week, onChapter, onWeek }: { rec: LearnerRecord; week: number; onChapter: (id: string) => void; onWeek: (w: number) => void }) {
  const task = useTask();
  const { rows, queues } = useDesk();
  const { openQueue } = useDeskUi();
  // An API older than docs/TASKS.md has no task order: there every chapter is open.
  const ordered = Object.values(rows).some((r) => r.open !== undefined);
  const tier = TIERS[tierOfWeek(week)];
  const cs = weekChapters(rec, week);
  const today = currentWeek(rec.startedAt);
  const start = rec.startedAt + (week - 1) * WEEK;
  const s = weekState(cs);
  const req = coreOf(cs);
  const hrs = req.reduce((n, c) => n + (task(c).hrs ?? 0), 0);

  // Where the week stands, and the one move it offers.
  const next = req.find((c) => !sealed(c.lab) && !task(c).locked);
  const allSealed = req.length > 0 && req.every((c) => sealed(c.lab));
  const shut = req.find((c) => task(c).locked);
  const blocker = shut && !next && !allSealed ? rec.chapters.find((c) => task(c).code === task(shut).lockedBy) : undefined;
  const nextWeek = week < WEEKS ? week + 1 : null;
  // A week with no task (15, 16): where it stands is where its queue item stands.
  const q = cs.length ? undefined : queues.find((x) => x.week === week);
  const qs = q && queueState(q);
  const last = "That was the last week of the programme.";
  const band: { tone: keyof typeof BAND; head: string; text: string; go?: { label: string; run: () => void } } =
    q && qs ? (
      qs.locked ? { tone: "mute", head: `Week ${week} is not open yet.`, text: `${q.whyClosed ?? ""} You can read the rules now.`, go: { label: "See the rules", run: () => openQueue(q.id) } }
      : q.live ? { tone: "steel", head: `${q.title} is under way.`, text: `${qs.label}. Your decisions so far are saved.`, go: { label: `Continue ${q.id}`, run: () => openQueue(q.id) } }
      : qs.tone === "green" ? { tone: "green", head: `Week ${week} is complete.`, text: `${qs.label}. ${nextWeek ? `Week ${nextWeek} is next.` : last}`, go: nextWeek ? { label: `Go to week ${nextWeek}`, run: () => onWeek(nextWeek) } : { label: `Open ${q.id}`, run: () => openQueue(q.id) } }
      : qs.tone === "rose" ? { tone: "rose", head: `Week ${week} is finished.`, text: `${qs.label}, and no ${q.kind === "exam" ? "sitting" : "attempt"} is left. Each review stays open.`, go: { label: `Open ${q.id}`, run: () => openQueue(q.id) } }
      : { tone: "steel", head: q.attemptsUsed ? `${qs.label}.` : `Week ${week} is open.`, text: q.kind === "exam" ? "This week's work is the L1 triage exam: 40 alerts from two clients, against the clock." : `${q.title}, with a handover note each day.`, go: { label: `Open ${q.id}`, run: () => openQueue(q.id) } }
    ) : next ? {
      tone: "steel", head: next.lab.done ? `${task(next).code} is under way.` : s.done ? `${task(next).code} is next.` : `Week ${week} is open.`,
      text: stepsDone(next.lab) ? "Every step is answered. Submit it to seal the task and see your score." : next.lab.done ? `Step ${next.lab.done + 1} of ${next.lab.steps} is next.` : `Start with ${task(next).code}: read the chapter, then answer its ${next.lab.steps} steps.`,
      go: { label: `Open ${task(next).code}`, run: () => onChapter(next.id) },
    } : allSealed && s.tone === "green" ? {
      tone: "green", head: `Week ${week} is complete.`, text: nextWeek ? `Every task in it is passed. Week ${nextWeek} is next.` : `Every task in it is passed. ${last}`,
      go: nextWeek ? { label: `Go to week ${nextWeek}`, run: () => onWeek(nextWeek) } : undefined,
    } : allSealed ? {
      tone: "rose", head: `Week ${week} is submitted.`, text: `${s.passed} of ${req.length} tasks passed. Open a task that did not pass to see where the marks went.`,
      go: { label: `Open ${task(req.find((c) => !c.lab.passed)!).code}`, run: () => onChapter(req.find((c) => !c.lab.passed)!.id) },
    } : {
      tone: "mute", head: `Week ${week} is not open yet.`, text: cs.length ? `${task(shut ?? cs[0]).why}.` : "No task is planned for this week.",
      go: blocker ? { label: `Go to ${task(blocker).code}`, run: () => onChapter(blocker.id) } : undefined,
    };
  const b = BAND[band.tone];
  const late = week < today && (band.tone === "steel" || band.tone === "mute"); // the week's last day is behind the calendar
  // What the capstone and the exam draw on.
  const learned = q ? coreOf(rec.chapters).filter((c) => c.tier === tierOfWeek(week)) : [];

  const pad = "px-4 @[640px]:px-6"; // the task sheet's own, so the two pages line up
  const cols = "@[720px]:grid-cols-[84px_minmax(0,2fr)_minmax(112px,1.4fr)_170px]";
  const sources = [...new Set(cs.flatMap((c) => chapterSources(c.id)))];
  const techs = [...new Set(cs.flatMap((c) => c.attack ?? []))];
  const chip = "inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-[12px] leading-none text-slate-700";
  return (
    <article className="desk-rise @container w-full pb-[104px]">
      {/* The band: what the week is, where it stands and the one thing to press. The file beside it holds a sheet for each task of the week. */}
      <StageBand className={`py-4 ${pad}`}
        file={<CaseFile label={`W${week}`} stamp={band.tone === "green" ? { text: "Passed", passed: true } : undefined}
          sheets={q && qs ? [{ code: q.id, tone: qs.tone === "amber" ? "steel" : qs.tone }] : cs.map((c) => ({ code: task(c).code, tone: taskTone(c.lab) }))} />}>
        <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
          <h1 className="font-display m-0 min-w-0 text-[20px] font-semibold leading-[1.2] tracking-[-0.02em] text-white [text-wrap:balance] @[620px]:text-[24px]">
            <span data-week-badge className="mr-2.5 inline-block rounded-md bg-white px-1.5 py-1 align-[3px] font-mono text-[12px] font-semibold leading-none tracking-normal text-[var(--stage)]">W{week}</span>{weekTitle(week)}
          </h1>
          {/* From md the app's header says it (app-shell.tsx, Where). */}
          <p className="m-0 text-[13px] text-[var(--stage-dim)] md:hidden">{tier.name} {tier.volume}, week {week} of {WEEKS}</p>
        </header>

        <dl data-week-facts className="m-0 mt-2.5 flex flex-wrap gap-x-4 gap-y-1 @[620px]:gap-x-9 @[620px]:gap-y-2">
          <Fact label={week === today ? "This week" : "Planned for"} icon="calendar" tone={late ? "amber" : "plain"}><span title="Planned from the day you joined. Dates lock nothing.">{fmtDate(start)} to {fmtDate(start + WEEK - 86400)}{late && <span className="font-normal">, past</span>}</span></Fact>
          {q ? <>
            <Fact label="Alerts" icon="list">{q.alerts}</Fact>
            <Fact label="Best so far" icon="target">{queueBest(q) === null ? "None yet" : `${queueBest(q)}%`}</Fact>
            <Fact label={q.kind === "exam" ? "Sittings left" : "Attempts left"} icon="refresh">{q.attemptsLeft}/{q.attemptsAllowed}</Fact>
            <Fact label="Time" icon="clock">{q.minutes ? `${q.minutes} minutes, on the clock` : "No limit"}</Fact>
          </> : <>
            <Fact label="Tasks passed" icon="checkSquare">{s.passed}/{req.length}</Fact>
            <Fact label="Steps answered" icon="list">{s.done}/{s.total}</Fact>
            <Fact label="Planned time" icon="clock">{hrs ? aboutMin(Math.round(hrs * 60)) : "Not set"}</Fact>
            <Fact label="Pass mark" icon="target">{rec.passMark}% in each task</Fact>
          </>}
        </dl>
        {q && <p className="m-0 mt-2.5 text-[13px] leading-[1.45] text-[var(--stage-dim)] [text-wrap:pretty]">You pass with {q.passRule} The SOC 101 certificate needs this passed, as well as every SOC 101 task. It does not change your task marks. The result shows in My scores. Dates lock nothing.</p>}

        <section data-week-band aria-label="Where this week stands" className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-[var(--stage-hair)] pt-2.5">
          <p className="m-0 min-w-0 flex-1 basis-[260px] text-[14px] leading-[1.45] text-[var(--stage-dim)] @[620px]:text-[15px]">{b.glyph && <Icon name={b.glyph} size={15} strokeWidth={2.4} className={`mr-1.5 inline-block align-[-2px] ${b.ink}`} />}<strong className={`font-semibold ${b.ink}`}>{band.head}</strong> {band.text}</p>
          {/* First on the line where there is room, so it stands in one place on every week; under its sentence on a phone. */}
          {band.go && <button type="button" onClick={band.go.run} className="btn-stage h-10 min-w-[128px] px-5 text-[14px] @[640px]:order-first @max-[639px]:h-11 @max-[639px]:w-full">{band.go.label}<Icon name="arrowRight" size={14} /></button>}
        </section>
      </StageBand>

      {cs.length > 0 && <section aria-labelledby="week-tasks">
        <div className={`flex flex-wrap items-baseline gap-x-2.5 pb-2 pt-3.5 ${pad}`}>
          <h2 id="week-tasks" className="m-0 text-[15px] font-semibold tracking-[-0.01em] text-slate-900">This week&rsquo;s tasks</h2>
          {/* A week still shut has said on the band what opens it. */}
          {band.tone !== "mute" && <span className="text-[13px] text-slate-600">{ordered ? "Tasks open in order: each opens when every earlier required task of its tier is submitted. The dates are a plan and lock nothing." : "The dates are a plan, not a lock: every chapter is open and you work in your own order."}</span>}
        </div>
        <div aria-hidden className={`hidden gap-x-5 border-y border-slate-200 bg-slate-50 py-1.5 text-[12px] font-medium text-slate-500 @[720px]:grid ${pad} ${cols}`}>
          <span>Task</span><span>What you do</span><span>Organisation</span><span>Progress</span>
        </div>
        <ol className="m-0 list-none border-b border-slate-200 p-0 @max-[719px]:border-t">
          {cs.map((c) => {
            const st = labState(c.lab);
            const tone = taskTone(c.lab);
            const t = task(c);
            return (
              <li key={c.id} className={`border-t border-slate-200 first:border-t-0 ${c === next ? "bg-sky-50/70 shadow-[inset_3px_0_0_#2644a8]" : ""}`}>
                <button type="button" onClick={() => onChapter(c.id)} className={`focus-ring grid w-full grid-cols-1 items-start gap-x-5 gap-y-1.5 py-2.5 text-left transition-colors duration-150 [outline-offset:-2px] ${pad} ${cols} ${c === next ? "" : `${fine}:hover:bg-slate-50`}`}>
                  <span className="flex items-center gap-2"><Mark c={c} locked={t.locked} size={18} /><span className={codeChip(t.locked)}>{t.code}</span></span>
                  <span className="min-w-0">
                    <span className={`block text-[14px] leading-snug ${t.locked ? "text-slate-600" : "font-medium text-slate-900"}`}>{t.name}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-slate-600">{t.name === c.title ? c.labTitle : c.n % 1 ? c.title /* 7.5: put between two others, so it has no number of its own */ : `Chapter ${c.n}: ${c.title}`}</span>
                    {c.extra && <span data-extra className="mt-1 inline-block rounded border border-slate-300 px-1.5 py-0.5 text-[12px] leading-none text-slate-700">{EXTRA_LABEL}, not required</span>}
                  </span>
                  <span className="min-w-0 text-[13px] leading-snug text-slate-700">
                    {c.tenant ? <span className="flex items-start gap-2"><OrgBadge name={c.tenant} size={18} /><span className="min-w-0">{c.tenant}</span></span> : <span className="hidden text-slate-500 @[720px]:inline">No client: a general task</span>}
                    {t.owner && <span className="mt-0.5 block text-[12px] text-slate-500 @[720px]:pl-[26px]">Assigned by {t.owner}</span>}
                  </span>
                  <span className="text-[13px] leading-snug">
                    {t.locked ? <span className="block text-slate-600" title={t.why}>Locked</span> : <>
                      <span className={`block font-medium ${STATE_INK[tone]}`}>{st.label}</span>
                      <span className="mt-1 flex items-center gap-2 text-[12px] tabular-nums text-slate-500">
                        <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-slate-200"><span className={`block h-full origin-left rounded-full ${tone === "green" ? "bg-emerald-600" : tone === "rose" ? "bg-rose-600" : "bg-[var(--accent)]"}`} style={{ transform: `scaleX(${c.lab.done / Math.max(1, c.lab.steps)})` }} /></span>
                        {c.lab.done} of {c.lab.steps} steps
                      </span>
                    </>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>}

      {q && qs && q.attemptsAllowed !== null && <QueueAttempts q={q} allowed={q.attemptsAllowed} over={qs.tone === "rose"} onOpen={band.tone === "green" && nextWeek ? () => openQueue(q.id) : undefined} />}
      {learned.length > 0 && (
        <section data-week-learned aria-labelledby="week-learned">
          <div className={`flex flex-wrap items-baseline gap-x-2.5 pb-2 pt-5 ${pad}`}>
            <h2 id="week-learned" className="m-0 text-[15px] font-semibold tracking-[-0.01em] text-slate-900">The {tier.name} tasks</h2>
            <span className="text-[13px] tabular-nums text-slate-600">You apply what their chapters taught. {learned.filter((c) => c.lab.passed).length} of {learned.length} passed.</span>
          </div>
          <ul className={`m-0 grid list-none grid-cols-1 gap-x-8 border-t border-slate-200 p-0 @[720px]:grid-cols-2 ${pad}`}>
            {learned.map((c) => {
              const t = task(c);
              return (
                <li key={c.id} className="border-b border-slate-200">
                  <button type="button" onClick={() => onChapter(c.id)} title={t.locked ? `${t.name}. ${t.why}` : t.name} className={`focus-ring flex min-h-11 w-full items-center gap-2 py-2 text-left text-[14px] transition-colors duration-150 @[720px]:min-h-0 ${fine}:hover:bg-slate-50`}>
                    <Mark c={c} locked={t.locked} size={18} /><span className={`w-12 shrink-0 text-center ${codeChip(t.locked)}`}>{t.code}</span>
                    <span className={`min-w-0 flex-1 leading-snug ${t.locked ? "text-slate-600" : "text-slate-900"}`}>{t.name}</span>
                    <span className={`shrink-0 text-[13px] tabular-nums ${t.locked ? "text-slate-600" : `font-medium ${STATE_INK[taskTone(c.lab)]}`}`}>{t.locked ? "Locked" : labState(c.lab).label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* One rhythm for the lists below, WeekExtras' own section included. */}
      <div className={`${pad} [&>section]:mt-5 [&_h2]:text-[15px]`}>
        {/* A week with no task is its queue item, and the band has already said all its row would. */}
        {!q && <WeekExtras week={week} tier={tierOfWeek(week)} placement="overview" />}
        {queues.some((x) => x.week === week && x.kind === "practice") && <p className="m-0 mt-2 text-[13px] leading-[1.5] text-slate-600">Want to work alerts like these in a real SIEM? The optional <a href="/app/lab" className="focus-ring rounded text-slate-700 underline underline-offset-2">Home Lab</a> loads 40 practice alerts into Wazuh on your own computer. They may not be the ones in your queue. It is not marked.</p>}

        {(sources.length > 0 || techs.length > 0) && (
          <section data-week-skills aria-labelledby="week-skills">
            <h2 id="week-skills" className="m-0 font-semibold tracking-[-0.01em] text-slate-900">Skills this week</h2>
            <dl className="m-0 mt-2.5 grid gap-2">
              {sources.length > 0 && (
                <div className="grid gap-1.5 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
                  <dt className="pt-1 text-[13px] text-slate-600">Sources you read</dt>
                  <dd className="m-0 flex flex-wrap gap-1.5">{sources.map((x) => <span key={x} className={chip}><Icon name="table" size={12} className="text-sky-700" />{x}</span>)}</dd>
                </div>
              )}
              {techs.length > 0 && (
                <div className="grid gap-1.5 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
                  <dt className="pt-1 text-[13px] text-slate-600">ATT&amp;CK techniques</dt>
                  <dd className="m-0 flex flex-wrap gap-1.5">{techs.map((x) => <span key={x} className={chip}><Icon name="shield" size={12} className="text-sky-700" /><span className="font-mono">{techLabel(x).split(" ")[0]}</span>{techLabel(x).includes(" ") && <span>{techLabel(x).slice(techLabel(x).indexOf(" ") + 1)}</span>}</span>)}</dd>
                </div>
              )}
            </dl>
          </section>
        )}
      </div>
    </article>
  );
}
