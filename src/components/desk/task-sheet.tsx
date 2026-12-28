"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { TIERS, labState, sealed, stepsDone, taskCode, type ChapterOut, type LabSummary, type Step, type StepKind, type Task } from "@/lib/soc";
import { fmtDate } from "@/lib/record";
import { aboutMin, currentWeek, doneWhen, dueDate, krOf, progWeek, sectionOf, stepMinutes, stepState, type StepState, EXTRA_LABEL } from "@/lib/desk";
import { useChapter, useDesk, useDeskUi } from "./desk-context";
import { GlossText } from "./gloss";
import { hasHelp, sourcesOf } from "./step-help";
import { Submit, autoFail } from "./task-submit";
import { taskTone } from "@/lib/desk-look";
import { OrgBadge } from "@/components/org-badge";
import { CaseFile, Fact, StageBand, StepTiles } from "./case-file";

const KIND: Record<StepKind, string> = { read: "Read", pick: "Choose one", multi: "Tick all", fill: "Fill in", verdict: "Verdict", write: "Write", query: "Search" };
/** The fact label of a task shown at one of the learner's own two clients, in the words the app header uses. */
const YOURS = { A: "Your enterprise client", B: "Your education client", AB: "Both your clients" } as const;
const SAYS: Record<StepState, string> = { done: "Done", missed: "Not met", current: "You are here", open: "Open", locked: "Locked" };
const PIN: Record<StepState, string> = {
  done: "bg-emerald-50 text-emerald-700", missed: "bg-amber-50 text-amber-700", current: "bg-sky-700 text-white", open: "bg-slate-100 text-slate-700", locked: "text-slate-400",
};
const hover = "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50";

/** The nearest ancestor that scrolls: on the desk that is the work column, not the window. */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let n = el?.parentElement; n; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n).overflowY)) return n;
  return null;
}

/**
 * What stays in view once the task's own band has scrolled away: the code, the task and its objective (the line the
 * whole task answers to), the key-results icon, and the way back to the top. Sticky with a negative bottom margin equal
 * to its height, so it takes no room shown or hidden. The next action is not repeated here: it is the open row's button.
 */
function StepBar({ code, title, objective, watch, onShow, action }: { code: string; title: string; objective: string; watch: React.RefObject<HTMLElement | null>; /** Told when the bar comes and goes, so the key-results strip shows with it. */ onShow: (on: boolean) => void; action?: React.ReactNode }) {
  const [on, setOn] = useState(false);
  const tell = useRef(onShow);
  useEffect(() => { tell.current = onShow; });
  useEffect(() => {
    const el = watch.current;
    if (!el) return;
    // Only upwards counts: a band below the fold of a short window is not a reason to repeat it.
    const io = new IntersectionObserver(([e]) => { const v = !e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0); setOn(v); tell.current(v); }, { root: scrollParent(el) });
    io.observe(el);
    return () => io.disconnect();
  }, [watch]);
  const toTop = () => watch.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  return (
    <div data-step-bar aria-hidden={!on} inert={!on}
      className={`sticky top-0 z-20 mb-[-48px] flex h-12 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm transition-[opacity,transform,visibility] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none @[640px]:px-6 ${on ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0"}`}>
      <span className="shrink-0 font-mono text-[12px] font-medium text-slate-500">{code}</span>
      <button type="button" onClick={toTop} title={`${objective} (back to top)`} className="focus-ring grid min-w-0 flex-1 rounded-md text-left leading-[1.25]">
        <span className="truncate text-[12px] text-slate-500 max-sm:hidden">Task {code}, {title}</span>
        {/* On a phone the bar is the objective alone, on two lines: one cut line showed about 28 characters of it. */}
        <b data-bar-objective className="text-[14px] font-semibold text-slate-900 max-sm:line-clamp-2 max-sm:text-[13px] sm:truncate">{objective}</b>
      </button>
      {action}
      <button type="button" onClick={toTop} aria-label="Back to top" title="Back to top" className={`focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-500 max-sm:hidden ${hover}`}>
        <Icon name="arrowLeft" size={16} className="rotate-90" />
      </button>
    </div>
  );
}

/** The task's state on the band: the desk's four tones, light enough for the stage. */
const BAND_INK = { mute: "text-[var(--stage-dim)]", steel: "text-white", green: "text-emerald-300", rose: "text-rose-300" } as const;

export function SheetSkeleton() {
  return (
    <div className="grid w-full content-start gap-4 px-4 py-6 sm:px-6 lg:px-8" aria-busy="true" aria-label="Opening the task">
      {["h-8 w-2/3", "h-10 w-1/2", "h-24 max-w-[72ch]", "h-64"].map((h) => <div key={h} className={`${h} animate-pulse rounded-md bg-slate-200/70 motion-reduce:animate-none`} />)}
    </div>
  );
}

const PAD = "px-4 @[640px]:px-6";
const CHIP = "inline-block max-w-full truncate rounded border border-slate-300 bg-white px-1.5 py-0.5 align-top text-[12px] leading-[1.35] text-slate-700";
/** The task's code and title, on the band. */
function BandTitle({ code, title }: { code: string; title: string }) {
  return (
    <h1 className="font-display m-0 min-w-0 text-[20px] font-semibold leading-[1.2] tracking-[-0.02em] text-white [text-wrap:balance] @[620px]:text-[24px]">
      <span data-task-code className="mr-2.5 inline-block rounded-md bg-white px-1.5 py-1 align-[3px] font-mono text-[12px] font-semibold leading-none tracking-normal text-[var(--stage)]">{code}</span>{title}
    </h1>
  );
}

/** A task opened before its turn: the same band, saying when it opens and the way to the task that opens it, over the steps it will ask for (a locked task is served with its brief and step titles, and no evidence). */
function TaskLocked({ ch, lab, code, title, tier, first, firstId, onOpen }: { ch: ChapterOut["chapter"]; lab: LabSummary; code: string; title: string; tier: string; /** The first required task not submitted yet. */ first: string; firstId?: string; onOpen: (id: string) => void }) {
  const task = ch.task;
  const cols = "grid grid-cols-[24px_minmax(0,1fr)] gap-x-2 @[640px]:grid-cols-[32px_minmax(0,1fr)_96px_56px] @[640px]:gap-x-3";
  return (
    <article data-task-locked={code} className="desk-rise @container w-full pb-[104px]">
      <StageBand className={`py-4 ${PAD}`} file={<CaseFile label={code} sheets={(task?.subs ?? []).map((x) => ({ code: x.code, tone: "mute" }))} />}>
        <header className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <BandTitle code={code} title={title} />
          <span data-task-state className="flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-[var(--stage-text)]"><Icon name="lock" size={13} strokeWidth={2.2} />Not open yet</span>
        </header>
        <dl data-facts className="m-0 mt-2.5 flex flex-wrap gap-x-4 gap-y-1 @[620px]:gap-x-9 @[620px]:gap-y-2">
          {ch.tenant && <Fact label="Client organisation" icon="briefcase"><span className="inline-flex max-w-full items-center gap-1.5 align-bottom"><OrgBadge name={ch.tenant} size={18} /><span className="min-w-0">{ch.tenant}</span></span></Fact>}
          {task && <Fact label="Assigned by" icon="user">{task.owner}</Fact>}
          {task && <Fact label="Time" icon="clock">{task.hrs} h</Fact>}
        </dl>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-[var(--stage-hair)] pt-2.5">
          <p className="m-0 min-w-0 flex-1 basis-[260px] text-[14px] leading-[1.45] text-[var(--stage-dim)] [text-wrap:pretty] @[620px]:text-[15px]">Tasks open in order. This one opens when every earlier required {tier} task is submitted. Next to submit: <strong className="font-semibold text-white">{first}</strong>. You do not have to pass them.</p>
          {firstId && <button type="button" onClick={() => onOpen(firstId)} className="btn-stage h-10 min-w-[128px] px-5 text-[14px] @[640px]:order-first @max-[639px]:h-11 @max-[639px]:w-full">Go to {first}<Icon name="arrowRight" size={14} /></button>}
        </div>
      </StageBand>
      <section aria-labelledby="locked-steps">
        <div className={`flex flex-wrap items-baseline gap-x-2.5 pb-2 pt-3.5 ${PAD}`}>
          <h2 id="locked-steps" className="m-0 text-[15px] font-semibold tracking-[-0.01em] text-slate-900">What it will ask for</h2>
          <span className="text-[13px] tabular-nums text-slate-600">the reading, then {lab.steps} steps. Pass at {Math.ceil((lab.passMark * lab.max) / 100)} of {lab.max} points.</span>
        </div>
        <div aria-hidden className={`${cols} hidden border-y border-slate-200 bg-slate-50 py-1.5 text-[12px] font-medium text-slate-500 @[640px]:grid ${PAD}`}><span>#</span><span>Step</span><span>Type</span><span className="text-right">Points</span></div>
        <ol className="m-0 list-none border-b border-slate-200 p-0 @max-[639px]:border-t">
          {ch.lab.steps.map((s) => (
            <li key={s.n} className={`${cols} ${PAD} items-baseline border-t border-slate-200 py-2.5 text-[14px] leading-[1.5] text-slate-700 first:border-t-0`}>
              <span className="text-center font-mono text-[12px] tabular-nums text-slate-500">{s.n}</span>
              <span className="min-w-0 [text-wrap:pretty]">{s.t}<span className="block text-[12px] text-slate-500 @[640px]:hidden">{KIND[s.kind]}, {s.pts} pts</span></span>
              <span className="hidden @[640px]:block"><span className={CHIP}>{KIND[s.kind]}</span></span>
              <span className="hidden text-right font-mono text-[12px] tabular-nums text-slate-500 @[640px]:block">{s.pts}</span>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}

type KrState = "open" | "met" | "not met";
const KR_INK: Record<KrState, string> = { open: "text-slate-500", met: "text-emerald-700", "not met": "text-amber-700" };

/**
 * The key results as the task's checklist, in the desk's rule strip (GRC Mentor's): double cobalt rules top and bottom,
 * no fill, no cards, no tick circles, no progress bar. A result is `open` until every step it names is answered, then
 * `met` when each was met and `not met` when one was not: an answer here is checked and can be wrong, so "met" on a
 * wrong answer would be untrue. The row the open step serves is drawn in full with the cobalt rule on its left; any
 * other opens to read. A step chip opens that row on the sheet, never the step window.
 */
function KrStrip({ task, results, lab, here, onRow, onClose }: { task: Task; results: ChapterOut["results"]; lab: LabSummary; /** The sheet's open row, else the next step. */ here: number | null; onRow: (n: number) => void; onClose: () => void }) {
  const [peek, setPeek] = useState<number[]>([]);
  const rows = task.krs.map((k) => {
    const rs = k.steps.map((n) => results[n]);
    const state: KrState = !k.steps.length || rs.some((r) => !r) ? "open" : rs.every((r) => r.passed) ? "met" : "not met";
    return { ...k, state };
  });
  const met = rows.filter((r) => r.state === "met").length;
  return (
    <div data-kr-strip role="region" aria-label="Key results" className="max-h-[calc(100dvh/var(--app-zoom)-var(--hdr-h,64px)-220px)] overflow-y-auto border-x border-y-4 border-x-slate-200 border-y-sky-700 bg-white px-4 py-2.5 shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)] [border-bottom-style:double] [border-top-style:double]">
      <div className="flex items-center gap-2">
        <p className="m-0 font-mono text-[12px] text-slate-500">{rows.length} key {rows.length === 1 ? "result" : "results"}, {met} met{met === rows.length && rows.length > 0 && <span className="text-emerald-700">, all met</span>}</p>
        <button type="button" onClick={onClose} aria-label="Hide key results" title="Hide key results" className={`focus-ring -mr-2 ml-auto grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-500 max-sm:h-11 max-sm:w-11 ${hover}`}><Icon name="x" size={13} /></button>
      </div>
      <ol className="m-0 mt-1 list-none p-0">
        {rows.map((r, i) => {
          const at = here !== null && r.steps.includes(here);
          const full = at || peek.includes(i);
          const line = (
            <>
              <span className={`font-mono text-[12px] font-semibold tabular-nums ${at ? "text-sky-700" : r.state === "met" ? "text-emerald-700" : "text-slate-500"}`}>KR{i + 1}</span>
              <span className={`text-[13px] ${full ? "leading-[1.45] [text-wrap:pretty]" : "truncate"} ${r.state === "met" ? "text-slate-500 line-through decoration-slate-400" : at ? "text-slate-900" : "text-slate-700"}`}>{r.t}</span>
              <i className={`whitespace-nowrap text-right text-[12px] not-italic ${KR_INK[r.state]}`}>{r.state}</i>
              {at ? <span /> : <Icon name="chevronDown" size={12} className={`self-center text-slate-400 transition-transform duration-150 ${full ? "rotate-180" : ""}`} />}
            </>
          );
          const grid = "grid w-full grid-cols-[36px_minmax(0,1fr)_48px_14px] items-baseline gap-2 text-left";
          return (
            <li key={i} data-kr-row={i + 1} data-state={r.state} data-here={at || undefined} className={`-mx-2 border-b border-dashed border-slate-200 px-2 last:border-b-0 ${at ? "shadow-[inset_2px_0_0_#2644a8]" : ""}`}>
              {at ? <div className={`${grid} pt-2`}>{line}</div>
                : <button type="button" onClick={() => setPeek((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))} aria-expanded={full} title={full ? undefined : r.t} className={`${grid} focus-ring rounded max-sm:min-h-11 max-sm:items-center ${full ? "pt-2" : "py-1.5"} ${hover}`}>{line}</button>}
              {full && r.steps.length > 0 && (
                <span className="flex flex-wrap gap-1 pb-2 pl-[44px] pt-1.5">
                  {r.steps.map((n) => {
                    // Coloured by the result, as the row pins are: emerald is "answered and met", never just "answered".
                    const res = results[n];
                    const open = !!lab.browse || n <= lab.done + 1;
                    return (
                      <button key={n} type="button" data-kr-step={n} disabled={!open} onClick={() => onRow(n)} data-met={res ? res.passed : undefined} aria-label={`Show step ${n} in the list${res ? (res.passed ? ", met" : ", not met") : open ? "" : ", locked"}`}
                        className={`focus-ring h-5 min-w-5 rounded px-1 font-mono text-[12px] tabular-nums transition-transform duration-150 active:scale-[0.96] disabled:cursor-not-allowed max-sm:h-11 max-sm:min-w-11 ${res ? (res.passed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700") : open ? "bg-slate-100 text-slate-700" : "text-slate-400"} ${n === here ? "ring-2 ring-sky-600" : open ? "" : "ring-1 ring-inset ring-slate-200"}`}>
                        {n}
                      </button>
                    );
                  })}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * The task sheet, GRC Mentor's: the title, a strip of facts, the objective as one tinted row, the step table with one
 * line a row and one row open at a time, the Inbox row where the task's message arrives, then the Submit footer. Key
 * results are the table's column and the rule strip under the scroll bar, and nowhere else. There is no brief, no
 * marking window and no button in the title row: what they said is on the sheet, the step and the footer. A step is
 * opened from its row and worked in the step window; nothing is answered on this sheet. A chapter whose task block has
 * not landed yet falls back to its lab's own title.
 */
export function TaskSheet({ id, covered, onStep, onChapter }: { id: string; /** The step window is over the sheet: its tiles wait, and turn when the learner is back to see them. */ covered?: boolean; onStep: (n: number) => void; onChapter: (id: string) => void }) {
  const { data, error } = useChapter(id);
  if (error) return <p role="alert" className="px-4 py-6 text-[14px] text-amber-800 sm:px-6 lg:px-8">{error} Reload the page to try again.</p>;
  if (!data) return <SheetSkeleton />;
  return <Sheet data={data} covered={covered} onStep={onStep} onChapter={onChapter} />;
}

const wideKr = () => matchMedia("(min-width: 90rem)").matches;
/** The sheet width from which the key-results strip gets a column of its own: the step table gives up 360px and still
 * keeps one line a row. The same figure as the `@[1000px]:` classes below. A 1440px window is always over it (1116px
 * with the week panel open); a 1024px window never is (912px at most). */
const KR_ROOM = 1000;

function Sheet({ data, covered, onStep, onChapter }: { data: ChapterOut; covered?: boolean; onStep: (n: number) => void; onChapter: (id: string) => void }) {
  const band = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const { rec, rows } = useDesk();
  const { openWin, setRow } = useDeskUi();
  const { chapter: ch, results, lab } = data;
  // The one step to do next: the reading until the task has an answer, then the first unanswered step.
  const next = stepsDone(lab) ? null : lab.done ? lab.done + 1 : 0;
  // One row is open at a time, as on GRC Mentor's desk: it shows the step in full and what "done" is. It starts
  // on the step to do next and follows the learner: when a step is answered, the open row is the next one again.
  const [openRow, setOpenRow] = useState<number | null>(next);
  const [doneSeen, setDoneSeen] = useState(lab.done);
  if (doneSeen !== lab.done) { setDoneSeen(lab.done); setOpenRow(next); }
  // What the tiles last showed, kept while the step window covers them, so a tile turns in front of the learner.
  const [seen, setSeen] = useState(results);
  if (!covered && seen !== results) setSeen(results);
  // Sealed while this sheet was open: only then does the stamp come down. A sealed task opened again is already stamped.
  const [openedSealed, setOpenedSealed] = useState(sealed(lab));
  if (openedSealed && !sealed(lab)) setOpenedSealed(false); // started again: the next submit is a new one
  const justSealed = sealed(lab) && !openedSealed;
  // The key-results strip: shown with the scroll bar. null = not chosen yet, which reads as open on a wide screen and
  // closed below it, where the strip would cover most of a phone. Not remembered between tasks.
  const [krOpen, setKrOpen] = useState<boolean | null>(null);
  const [barOn, setBarOn] = useState(false);
  const task = ch.task;
  const row = rows[ch.id];
  const code = taskCode({ taskId: row?.taskId ?? task?.id, n: ch.n });
  const title = task?.title ?? ch.title;
  const tier = TIERS[ch.tier];
  const locked = data.open === false;

  // The desk's step in hand follows the open row, so the toolbar's dot and the Where chip name the same place.
  useEffect(() => { setRow(locked ? null : openRow); return () => setRow(null); }, [openRow, locked, setRow]);
  // The strip floats over the right of the sheet (300px, 52px in), and is up while it is switched on and the scroll
  // bar shows. On a sheet of KR_ROOM or more it has a column of its own for as long as it is up: the step table (its
  // Where, Step help and arrow columns, the open card, the Inbox row) and the Submit footer or the result stop short
  // of it. With the strip down nothing is held back. On a narrower sheet there is no room to give, so the strip lies
  // over the sheet as a thing the learner opened, and puts itself away: when a row is picked, when the open card, the
  // Inbox button or the footer scrolls under it, and on a folded sheet at any scroll, so it is never left on a button.
  // ponytail: "switched on by default" is read from the window's width at render, not watched; a resize across 1440px
  // corrects itself at the next click.
  const krOn = !!task && !locked && (krOpen ?? (typeof window !== "undefined" && wideKr()));
  const stripUp = barOn && krOn;
  const hasRoom = () => (sheet.current?.clientWidth ?? 0) >= KR_ROOM;
  const pickRow = (n: number | null) => { setOpenRow(n); if (n !== null && krOn && !hasRoom()) setKrOpen(false); };
  useEffect(() => {
    if (!stripUp) return;
    // Escape hides the strip, after any window, menu or step on top of the sheet has taken its own.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector('[role="dialog"]:not([hidden]), [data-desk-dock] [aria-expanded="true"], [data-tour]')) return;
      setKrOpen(false);
    };
    const el = sheet.current;
    const sc = scrollParent(el);
    const away = () => {
      const k = el?.querySelector("[data-kr-strip]")?.getBoundingClientRect();
      if (!el || !k?.height || el.clientWidth >= KR_ROOM) return;
      const under = (x: Element) => { const r = x.getBoundingClientRect(); return r.height > 0 && r.bottom > k.top && r.top < k.bottom && r.right > k.left && r.left < k.right; };
      if (el.clientWidth < 640 || [...el.querySelectorAll("[data-step-open], [data-inbox-row] button, article footer")].some(under)) setKrOpen(false);
    };
    document.addEventListener("keydown", esc);
    sc?.addEventListener("scroll", away, { passive: true });
    return () => { document.removeEventListener("keydown", esc); sc?.removeEventListener("scroll", away); };
  }, [stripUp]);

  if (locked) {
    const firstId = Object.values(rows).find((r) => r.taskId === data.lockedBy)?.id;
    return <TaskLocked ch={ch} lab={lab} code={code} title={title} tier={tier?.name ?? ""} first={data.lockedBy ?? "the task before this one"} firstId={firstId} onOpen={onChapter} />;
  }

  const isSealed = sealed(lab);
  const state = labState(lab);
  const stateOf = (n: number) => stepState(lab, (k) => results[k]?.passed, n);
  const due = rec ? dueDate(rec.startedAt, ch.tier, ch.week) : 0;
  const late = !isSealed && !!rec && currentWeek(rec.startedAt) > progWeek(ch.tier, ch.week);
  const mine = rec?.chapters.find((c) => c.id === ch.id);
  const submittedAt = mine?.submittedAt ?? row?.submittedAt ?? mine?.finishedAt;
  const mins = stepMinutes(task?.hrs ?? 0, lab.steps);
  const objective = task ? task.obj : ch.lab.title;
  const pass = Math.ceil((lab.passMark * lab.max) / 100);
  // The Inbox message: worth the task's total less its steps, and drawn as its own row after the step it arrives at.
  const msg = task?.msg;
  const msgPts = msg ? lab.max - ch.lab.steps.reduce((n, s) => n + s.pts, 0) : 0;
  const msgState = data.message?.state ?? "locked";
  // The reply earned its whole worth: only then is the Inbox row's mark green.
  const msgFull = (data.message?.result?.score ?? (data.message?.result?.correct ? msgPts : 0)) >= msgPts;
  // The step a waiting message holds: the Inbox is the next thing to do, not that step.
  const heldStep = msgState === "waiting" ? data.message?.holdStep ?? null : null;
  const waitsFor = msg && (msg.at < lab.steps && !results[msg.at + 1] ? `Step ${msg.at + 1} waits for your reply.` : "Submit waits for your reply.");
  // The key result the strip marks: the one the open row serves; with no row open, the next step's.
  const krHere = openRow ?? next;
  const showRow = (n: number) => {
    pickRow(n);
    requestAnimationFrame(() => document.querySelector(`[data-step="${n}"]`)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  };

  // # · step · type · key result · where · help · chevron. The Help button sits over its own cell, beside the row (a
  // button cannot hold another). Three widths of sheet: from 900px the full table; from 640px (a 1024px window with
  // the week panel open) the same one line a row with tighter columns, the key result as its tag alone and no time
  // estimate; below 640px the three middle columns fold into a line under the instruction.
  // From 1100px (a 1440px window) Where is 264px, so the longest place name, "Threat Intel › Intel and sandbox records", is whole.
  // Below that no column can hold every name, and half a name ("Queue › Handov…") tells no two rows apart: the chip is
  // the section word and the count ("Queue +1"), with the names in its title and in full on the open row's card.
  // The widths are the table's own (it is a container), so they also hold while the strip has taken its column.
  const cols = "grid grid-cols-[24px_minmax(0,1fr)_40px_24px] gap-x-2 @[640px]:grid-cols-[32px_minmax(0,1fr)_84px_36px_132px_62px_24px] @[900px]:grid-cols-[44px_minmax(0,2fr)_96px_minmax(0,1fr)_172px_66px_40px] @[900px]:gap-x-3 @[1100px]:grid-cols-[44px_minmax(0,2fr)_96px_minmax(0,1fr)_264px_66px_40px]";
  const cell = "hidden min-w-0 @[640px]:block";
  // The chip names the step's own evidence before the chapter reading: nearly every step also cites the reading, and a
  // column that says "Learn › Chapter reading" on every row tells no two rows apart. The reading is still counted.
  const READING = "Runbooks › Chapter reading";
  const places = (s: Step) => { const all = [...new Set(sourcesOf(ch, s).map((x) => `${x.section} › ${x.tool}`))]; return [...all.filter((x) => x !== READING), ...all.filter((x) => x === READING)]; };
  const rowsOf = [{ n: 0, t: "Read the chapter", pts: 0, kind: "Reading", o: `${ch.read.length} sections read. Nothing to submit.`, where: [READING], help: false },
    ...ch.lab.steps.map((s) => ({ n: s.n, t: s.t, pts: s.pts, kind: KIND[s.kind], o: doneWhen(s.o ?? ""), where: places(s), help: hasHelp(s) }))];

  return (
    <div ref={sheet} className="@container w-full pb-[104px]">
      <StepBar code={code} title={title} objective={objective} watch={band} onShow={setBarOn}
        action={task && (
          <button type="button" data-kr-toggle onClick={() => setKrOpen(!krOn)} aria-label="Key results" aria-expanded={krOn} title="Key results"
            className={`focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-md transition-colors duration-150 max-sm:h-11 max-sm:w-11 ${krOn ? "bg-sky-100 text-sky-800" : `text-sky-700 ${hover}`}`}>
            <Icon name="checkSquare" size={16} />
          </button>
        )} />
      {/* The strip floats over the steps and takes no room: a zero-height sticky row under the bar, at the sheet's right edge. */}
      {task && (
        <div className="pointer-events-none sticky top-[60px] z-20 flex h-0 justify-end pr-[52px]">
          <div className={`pointer-events-auto w-[300px] max-w-full ${stripUp ? "block" : "hidden"}`}>
            <KrStrip task={task} results={results} lab={lab} here={krHere} onRow={showRow} onClose={() => setKrOpen(false)} />
          </div>
        </div>
      )}

      <article className="desk-rise">
        {/* The band: what this task is, whose it is, what it asks for, how far it has got. The file beside it holds a sheet for each thing the task hands in. */}
        <div ref={band}>
        <StageBand className={`py-4 ${PAD}`}
          file={<CaseFile label={code} now={justSealed} stamp={isSealed ? { text: lab.passed ? "Passed" : "Not passed", passed: lab.passed } : undefined}
            sheets={(task?.subs ?? []).map((x) => ({ code: x.code, tone: isSealed ? taskTone(lab) : stepsDone(lab) ? "steel" : "mute" }))} />}>
          <header className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <BandTitle code={code} title={title} />
            <span data-task-state className={`flex shrink-0 items-center gap-1.5 text-[13px] font-medium ${BAND_INK[taskTone(lab)]}`}><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />{state.label}</span>
          </header>
          {mine?.extra && <p data-extra className="m-0 mt-1.5 text-[13px] text-[var(--stage-dim)]"><span className="mr-2 rounded border border-[var(--stage-edge)] px-1.5 py-0.5 text-[12px] font-medium text-white">{EXTRA_LABEL}</span>Not required. It does not count towards the certificate and locks no later task.</p>}

          <dl data-facts className="m-0 mt-2.5 flex flex-wrap gap-x-4 gap-y-1 @[620px]:gap-x-9 @[620px]:gap-y-2">
            {isSealed
              ? <Fact label="Submitted" icon="check" tone={lab.passed ? "green" : "plain"}>{submittedAt ? fmtDate(submittedAt) : "Yes"}</Fact>
              : due > 0 && <Fact label="Planned for" icon="calendar" tone={late ? "amber" : "plain"}>{fmtDate(due)}{late && <span className="font-normal">, past</span>}</Fact>}
            {/* Whose case this is: every task is shown at the learner's own client (`yours`, docs/orgs/ORG_PLAN.md), and the label says which of their two. */}
            {ch.tenant && (
              <Fact label={data.yours ? YOURS[data.yours] : "Client organisation"} icon="briefcase">
                <span className="inline-flex max-w-full items-center gap-1.5 align-bottom"><OrgBadge name={ch.tenant} size={18} /><span className="min-w-0">{ch.tenant}</span></span>
              </Fact>
            )}
            {task ? <Fact label="Assigned by" icon="user">{task.owner}</Fact> : <Fact label="Tier" icon="shield">{tier?.name} {tier?.volume}<span className="font-normal text-[var(--stage-dim)]">, week {ch.week}</span></Fact>}
            {task && <Fact label="Time" icon="clock">{task.hrs} h<span className="font-normal text-[var(--stage-dim)]">, {aboutMin(mins)} a step</span></Fact>}
          </dl>

          {/* The objective: the one sentence the task answers to. */}
          <section aria-label="Objective" className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-t border-[var(--stage-hair)] pt-2.5">
            <h2 className="m-0 flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#9db6f3]"><Icon name="target" size={14} />{task ? "Objective" : "The lab"}</h2>
            <p className="m-0 min-w-0 flex-1 basis-[280px] text-[14px] font-medium leading-[1.45] text-white @[620px]:text-[15px] [text-wrap:pretty]">{objective}</p>
          </section>
          <div className="mt-3 flex items-center gap-3">
            <StepTiles steps={lab.steps} results={covered ? seen : results} here={next} />
            <span className="shrink-0 text-[13px] tabular-nums text-[var(--stage-dim)] @max-[619px]:hidden">{lab.done}/{lab.steps} answered</span>
          </div>
        </StageBand>
        </div>

        <section aria-label="Steps">
          <div className={`flex flex-wrap items-baseline gap-x-2.5 pb-2 pt-3.5 ${PAD}`}>
            <h2 className="m-0 text-[15px] font-semibold tracking-[-0.01em] text-slate-900">Step by step</h2>
            <span data-steps-head className="text-[13px] tabular-nums text-slate-600">the reading, then {lab.steps} steps. Pass at {pass} of {lab.max} points.{autoFail(ch)}</span>
          </div>
          <div data-step-table className={`@container ${stripUp ? "@[1000px]:pr-[360px]" : ""}`}>
          <div aria-hidden className={`${cols} hidden border-y border-slate-200 bg-slate-50 py-1.5 text-[12px] font-medium text-slate-500 @[640px]:grid ${PAD}`}>
            <span>#</span><span>Step</span><span>Type</span><span><span className="@[900px]:hidden">KR</span><span className="hidden @[900px]:inline">Key result</span></span><span title="Where this step's facts are">Where</span><span className="whitespace-nowrap text-center">Step help</span><span />
          </div>
          <ol className="m-0 list-none border-b border-slate-200 p-0 @max-[639px]:border-t">
            {rowsOf.map(({ n, t, pts, kind, o, where, help }) => {
              const s = stateOf(n);
              const r = results[n];
              const says = s === "missed" && r && r.score > 0 ? "Partly met" : SAYS[s];
              const ink = s === "missed" ? "font-medium text-amber-700" : s === "done" ? "font-medium text-emerald-700" : "text-slate-500";
              const points = pts > 0 ? `${r ? `${r.score} / ` : ""}${pts} pts` : "not marked";
              const kr = n > 0 ? krOf(task, n) : -1;
              const isOpen = openRow === n && s !== "locked";
              const whereChip = where.length
                ? <><span className={`${CHIP} min-w-0`} title={where.join(", ")}><span className="@[640px]:hidden @[1100px]:inline">{where[0]}</span><span className="hidden @[640px]:inline @[1100px]:hidden">{sectionOf(where[0])}</span></span>{where.length > 1 && <span className="shrink-0 text-[12px] tabular-nums text-slate-500" title={where.slice(1).join(", ")}>+{where.length - 1}</span>}</>
                : <span className="text-[12px] text-slate-500">On this step</span>;
              const body = (
                <>
                  <span className={`grid h-6 w-6 place-items-center rounded-full font-mono text-[12px] font-medium tabular-nums ${PIN[s]}`}>
                    {s === "locked" ? <Icon name="lock" size={13} /> : s === "done" ? <Icon name="check" size={13} strokeWidth={3} /> : n}
                  </span>
                  <span className="flex min-w-0 flex-col gap-x-2.5 gap-y-0.5 @[640px]:flex-row @[640px]:items-center">
                    {/* From 640px of sheet: one cut line, open or closed, and the open card prints the instruction in full.
                        Folded: the open row shows its instruction whole and the card does not repeat it. */}
                    <span data-step-text title={t}
                      className={`min-w-0 text-[14px] leading-[1.5] ${isOpen ? "@max-[639px]:[text-wrap:pretty]" : "@max-[639px]:line-clamp-2"} @[640px]:block @[640px]:flex-1 @[640px]:truncate ${s === "locked" ? "text-slate-500" : s === "current" ? "font-medium text-slate-900" : "text-slate-800"}`}>
                      {n > 0 && <span className="sr-only">Step {n}: </span>}{isOpen ? <><span className="@[640px]:hidden"><GlossText text={t} /></span><span className="hidden @[640px]:inline">{t}</span></> : t}
                    </span>
                    <span className="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-slate-500 @[640px]:flex-nowrap @[640px]:whitespace-nowrap">
                      {s === "current" && n !== heldStep && <span className="rounded bg-sky-700 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">Up next</span>}
                      {(s === "done" || s === "missed") && <span className={ink}>{says}</span>}
                      {n > 0 && !r && <span className="@[640px]:hidden @[900px]:inline">{aboutMin(mins)}</span>}
                      <span className="tabular-nums">{points}</span>
                      <span className="@[640px]:hidden">{kind}</span>
                      {kr >= 0 && <span className="font-mono font-semibold text-sky-700 @[640px]:hidden">KR{kr + 1}</span>}
                      <span className="flex min-w-0 max-w-full items-center gap-1.5 @[640px]:hidden">{whereChip}</span>
                    </span>
                  </span>
                  <span className={cell}><span className={`${CHIP} whitespace-nowrap`}>{kind}</span></span>
                  <span data-kr-cell className={`${cell} truncate text-[13px] leading-[1.5]`} title={kr >= 0 && task ? `KR${kr + 1}: ${task.krs[kr].t}` : undefined}>
                    {kr >= 0 && task ? <><span className="mr-2 font-mono text-[12px] font-semibold text-sky-700">KR{kr + 1}</span><span className="hidden text-slate-600 @[900px]:inline">{task.krs[kr].t}</span></> : <span className="text-slate-400" aria-label="No key result">-</span>}
                  </span>
                  <span data-where-cell className={`${cell} @[640px]:flex @[640px]:items-center @[640px]:gap-1.5`}>{whereChip}</span>
                  <span />
                  <span className="grid h-6 place-items-center text-slate-400">{s !== "locked" && <Icon name="arrowLeft" size={14} className={`transition-transform duration-150 ${isOpen ? "rotate-90" : "-rotate-90"}`} />}</span>
                </>
              );
              const rowClass = `${cols} ${PAD} min-w-0 w-full py-2.5 items-start @[640px]:items-center`;
              return (
                <Fragment key={n}>
                  <li className={`relative border-t border-slate-200 first:border-t-0 ${s === "current" || isOpen ? "bg-sky-50/70 shadow-[inset_3px_0_0_#2644a8]" : ""}`}>
                    {s === "locked" ? (
                      <div data-step={n} aria-disabled="true" title={`Opens when you have answered step ${n - 1}`} className={`${rowClass} cursor-not-allowed`}>
                        {body}<span className="sr-only">Opens when you have answered step {n - 1}.</span>
                      </div>
                    ) : (
                      <button type="button" data-step={n} aria-expanded={isOpen} aria-current={s === "current" ? "step" : undefined} onClick={() => pickRow(isOpen ? null : n)}
                        className={`${rowClass} focus-ring text-left transition-colors duration-150 ${isOpen || s === "current" ? "" : hover}`}>
                        {body}
                      </button>
                    )}
                    {help && s !== "locked" && (
                      <button type="button" data-help={n} onClick={() => openWin(`help:${n}`)} aria-label={`Step help for step ${n}`} title="Step help: what to do, why, and hints"
                        className={`focus-ring absolute right-[48px] top-0 grid h-11 w-10 place-items-center rounded-md text-slate-500 transition-colors duration-150 @[640px]:right-[56px] @[900px]:right-[76px] @[900px]:w-12 [@media(hover:hover)_and_(pointer:fine)]:hover:text-sky-700`}>
                        <span className="grid h-6 w-6 place-items-center rounded-full border border-slate-300 bg-white"><Icon name="help" size={14} /></span>
                      </button>
                    )}
                    {isOpen && (
                      <div data-step-open={n} className={`desk-rise mx-4 mb-3 flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-lg border border-sky-200 bg-white px-3.5 py-3 @[640px]:ml-[64px] @[900px]:ml-[80px] @[640px]:mr-6`}>
                        {/* The card reads: the instruction in full, the button, done when. The instruction is printed
                            here only where the row's own line is cut: not on the folded sheet, whose open row shows it
                            whole, and not for the reading, whose three words are already the row and the button. */}
                        {n > 0 && <p data-step-full className="m-0 hidden basis-full text-[14px] leading-[1.55] text-slate-900 [text-wrap:pretty] @[640px]:block"><GlossText text={t} /></p>}
                        <button type="button" data-step-go={n} onClick={() => onStep(n)} className={`desk-btn focus-ring ${n !== heldStep && (s === "current" || (!r && n > 0)) ? "desk-btn-primary" : "desk-btn-secondary"}`}>
                          {n === 0 ? "Read the chapter" : r ? `See your answer to step ${n}` : `Open step ${n}`}
                        </button>
                        {o && <p className="m-0 min-w-0 flex-1 basis-[240px] text-[13px] leading-[1.5] text-slate-600"><span className="font-medium text-slate-800">Done when: </span>{o}</p>}
                        {n > 0 && where.length > 0 && <p data-step-where className="m-0 basis-full text-[13px] leading-[1.5] text-slate-600"><span className="font-medium text-slate-800">Where its facts are: </span>{where.join(", ")}</p>}
                      </div>
                    )}
                  </li>
                  {msg && n === msg.at && (
                    <li data-inbox-row data-state={msgState} className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 py-2.5 text-[13px] leading-[1.5] ${PAD} ${msgState === "waiting" ? "bg-amber-50 text-amber-900 shadow-[inset_3px_0_0_#d97706]" : "text-slate-600"}`}>
                      <span className={`grid h-6 w-6 shrink-0 place-items-center @[640px]:mr-1 @[900px]:mr-5 ${msgState === "waiting" || (msgState === "answered" && !msgFull) ? "text-amber-700" : msgState === "answered" ? "text-emerald-700" : "text-slate-500"}`}><Icon name={msgState !== "answered" ? "mail" : msgFull ? "check" : "minus"} size={15} strokeWidth={msgState === "answered" ? 3 : 1.7} /></span>
                      <p className="m-0 min-w-0 flex-1 basis-[240px]">
                        <strong className={`font-semibold ${msgState === "waiting" ? "" : "text-slate-900"}`}>Mail, {msgPts} points. </strong>
                        {msgState === "answered" ? `Replied, ${data.message?.result?.score ?? (data.message?.result?.correct ? msgPts : 0)} of ${msgPts}.`
                          : msgState === "waiting" ? `A message from the ${msg.role} is waiting. ${waitsFor}`
                            : `A message from the ${msg.role} arrives when you reach step ${msg.at}. You reply once, in Mail. ${waitsFor}`}
                      </p>
                      {msgState === "waiting" && <button type="button" onClick={() => openWin("inbox")} className="desk-btn desk-btn-primary focus-ring">Open Mail</button>}
                    </li>
                  )}
                </Fragment>
              );
            })}
          </ol>
          </div>
        </section>

        <div className={`pt-4 ${PAD}`}>
          <div className={stripUp ? "@[1000px]:pr-[340px]" : ""}><Submit data={data} onStep={onStep} onChapter={onChapter} /></div>
        </div>
      </article>
    </div>
  );
}
