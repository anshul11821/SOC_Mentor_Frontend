"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { CookieNotice } from "@/components/cookie-notice";
import { sealed, stepsDone, taskCode, type ChapterOut } from "@/lib/soc";
import type { LearnerRecord } from "@/lib/record";
import { WEEKS, aboutMin, currentWeek, nextUp, parseDeskLink, progWeek, stepMinutes, stepState } from "@/lib/desk";
import { DeskUiProvider, useDesk, type DeskUi } from "./desk-context";
import { TaskSheet, SheetSkeleton } from "./task-sheet";
import { CheckScreen, checkWeek, parseCheckLink } from "./check-screen";
import { QueueScreen, parseQueueLink } from "./queue-screen";
import { LOOK_WEEK, SiemLook, parseLookLink } from "./siem-look";
import { FocusEnd, ReadingText, StepModal } from "./step-modal";
import { ChapterPills, WeekOverview, WeekPanel, WeekRail, WeekTimeline, weekChapters } from "./week-panel";
import { Toolbar } from "./toolbar";
import { FloatWindow } from "./float-window";
import { EvidencePane, blockTitle, winWidth } from "./lab-step";
import { StepHelp, hasHelp } from "./step-help";
import { GlossaryPage } from "./gloss";
import { Inbox } from "./inbox";
import { DeskIntro } from "./desk-intro";
import { AlertQueue, AttackRef, DefangHelper, FindInEvidence, GuideWindow, MyNotes, MyScores, PlayReading, Playbooks, SourceWindow, TimeHelper } from "./tools";
import { OTHER, appOf, placeOf, toolOf, type SourceKey } from "@/lib/desk-tools";
import { PLAYBOOKS } from "@/lib/playbooks";

/**
 * The Working Desk: the sixteen weeks in a slim strip across the top, the week's tasks down the left, the task sheet
 * in the middle, a step worked in a window over it, and the toolbar floating at the foot. A week is the
 * programme week, a task is a chapter's lab (docs/TASKS.md), and a step is the reading (0) or a lab step (1..n).
 * Tasks open in order inside a tier; the desk opens on the next open one that is not submitted.
 *
 * Where the desk is open is its hash and nothing else: `#V1-C01` a chapter, `#V1-C01-4` step 4 of it, `#W5` a week,
 * `#KC-03` a knowledge check, `#TQ1` a triage queue, `#SIEM` the guided look at the SIEM.
 * `initial` is an old address (`/app/desk/<chapter>/<step>`), read once and rewritten to that form.
 */
export function DeskApp({ initial }: { initial?: string[] }) {
  const { rec, error } = useDesk();
  if (error)
    return (
      <div className="grid h-desk place-items-center bg-white px-4 text-center">
        <div className="grid gap-2">
          <p className="text-[16px] font-semibold text-slate-900">Your desk did not load.</p>
          <p role="alert" className="text-[14px] text-slate-600">{error} Check your connection, then reload the page.</p>
        </div>
      </div>
    );
  if (!rec) return <DeskSkeleton />;
  return <DeskLoaded rec={rec} initial={initial} />;
}

/** Shaped like the desk, so nothing jumps when the record lands. */
function DeskSkeleton() {
  const bar = "animate-pulse rounded-md bg-slate-200/70 motion-reduce:animate-none";
  return (
    <div className="flex h-desk flex-col bg-white" aria-busy="true" aria-label="Opening your desk">
      <div className="flex h-11 shrink-0 items-center gap-4 border-b border-slate-200 px-4">
        <div className={`h-5 w-28 ${bar}`} />
        <div className={`h-5 flex-1 ${bar}`} />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-[264px] shrink-0 border-r border-slate-200 p-4 lg:block"><div className={`h-8 ${bar}`} /><div className={`mt-5 h-16 ${bar}`} /></div>
        <div className="min-w-0 flex-1"><SheetSkeleton /></div>
      </div>
    </div>
  );
}

/** "Pick up where you left off" (GRC Mentor's ResumeCard): the last step answered and the next thing to do. A returning learner's first sight of the desk. */
function ResumeCard({ rec, onGo, onClose }: { rec: LearnerRecord; onGo: (id: string, n?: number) => void; onClose: () => void }) {
  const { rows } = useDesk();
  const next = nextUp(rec.chapters);
  const last = rec.chapters.flatMap((c) => c.steps.map((s) => ({ c, s }))).reduce<{ c: LearnerRecord["chapters"][number]; s: { n: number; at: number | null } } | null>((a, b) => ((b.s.at ?? 0) > (a?.s.at ?? 0) ? b : a), null);
  if (!next || !last) return null;
  const code = (c: LearnerRecord["chapters"][number]) => taskCode({ taskId: rows[c.id]?.taskId ?? c.taskId, n: c.n });
  const toSubmit = stepsDone(next.chapter.lab);
  // Step 0 is the reading: nowhere else is it called a step, and it has no share of the task's time.
  const toRead = !toSubmit && next.step === 0;
  const hrs = rows[next.chapter.id]?.hrs;
  return (
    <section data-resume className="flex items-center gap-x-4 border-b max-sm:gap-x-2 max-sm:pr-1 border-slate-200 bg-slate-50 px-4 py-2 text-[13px] text-slate-700 sm:px-6 lg:px-8">
      <p className="m-0 min-w-0 flex-1 leading-[1.5]">
        <strong className="font-semibold text-slate-900">Pick up where you left off.</strong> You last finished {code(last.c)} step {last.s.n}. Next: {toSubmit ? `submit ${code(next.chapter)}` : toRead ? `${code(next.chapter)}, read the chapter` : `${code(next.chapter)} step ${next.step}`}{!toSubmit && !toRead && hrs ? `, ${aboutMin(stepMinutes(hrs, next.chapter.lab.steps))}` : ""}.
      </p>
      <button type="button" onClick={() => onGo(next.chapter.id, toSubmit ? undefined : next.step)} className="desk-btn desk-btn-secondary focus-ring shrink-0">{toSubmit ? "Go to Submit" : toRead ? "Read the chapter" : `Go to step ${next.step}`}</button>
      <button type="button" onClick={onClose} aria-label="Hide" className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-500 transition-colors duration-150 max-sm:h-11 max-sm:w-11 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-200"><Icon name="x" size={14} /></button>
    </section>
  );
}

/** The chapter's reading in a window, so it can sit beside a step. `at` is the section a source pointed to. */
function Reading({ data, at }: { data: ChapterOut; at?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (at !== undefined) ref.current?.querySelector(`[data-sec="${at}"]`)?.scrollIntoView({ block: "start" }); }, [at]);
  return (
    <div ref={ref} className="grid grid-cols-1 gap-6 px-5 py-4">
      <ReadingText read={data.chapter.read} diagram={data.chapter.diagram} />
    </div>
  );
}

/** The windows that belong to no task. */
const FREE = ["inbox", "glossary", "guide", "time", "defang", "attackref", "scores", "playbooks", "play"];

/** One floating window of the desk, from its key (desk-context.tsx). A key whose content is not there draws nothing. */
function deskWindow(key: string, data: ChapterOut | undefined, code: string, tier: string): { title: string; /** The application it belongs to; none for Step help. */ app?: { label: string; icon: string }; eyebrow?: string; body: React.ReactNode; width?: number; height?: number | "auto"; side?: "right" } | null {
  const [kind, a, b] = key.split(":");
  // The windows that belong to no task: they stay open from one task to the next (`FREE`).
  if (kind === "inbox") return { title: "Mail", app: appOf("inbox"), eyebrow: "Messages about your tasks", body: <Inbox />, width: 560, height: 680 };
  if (kind === "glossary") return { title: "Glossary", app: appOf("learn"), body: <GlossaryPage />, width: 520 };
  if (kind === "guide") return { title: "Desk guide", app: appOf("help"), eyebrow: "How the desk works and how a task is marked", body: <GuideWindow key={a} at={a} />, width: 560, height: 680, side: "right" };
  if (kind === "time") return { title: "Time helper", app: appOf("logs"), body: <TimeHelper />, width: 400, height: "auto" };
  if (kind === "defang") return { title: "Defang helper", app: appOf("case", tier), body: <DefangHelper />, width: 400, height: "auto" };
  if (kind === "attackref") return { title: "ATT&CK reference", app: appOf("intel"), body: <AttackRef />, width: 480, height: 560 };
  if (kind === "scores") return { title: "My Submissions", app: appOf("home"), body: <MyScores />, width: 520, height: "auto" };
  if (kind === "playbooks") return { title: "Playbooks", app: appOf("learn"), body: <Playbooks />, width: 460, height: "auto" };
  if (kind === "play") { const p = PLAYBOOKS.find((x) => x.chapterId === a && x.section === b); return p ? { title: p.name, app: appOf("learn"), eyebrow: `Playbooks, ${b}`, body: <PlayReading key={key} id={a} section={b} />, width: 680, height: 600 } : null; }
  if (!data) return null;
  // What belongs to the task in hand. The evidence tools draw nothing on a locked task: it has no evidence to show.
  if (kind === "notes") return { title: "My notes", app: appOf("case", tier), eyebrow: `${code}, your own scratchpad`, body: <MyNotes key={data.chapter.id} />, width: 400, height: 360 };
  if (kind === "find") return { title: "Find in evidence", app: appOf("logs"), eyebrow: code, body: <FindInEvidence />, width: 560, height: 560 };
  if (kind === "src") {
    const p = a === "other" ? { cell: placeOf("other").cell, tool: OTHER } : placeOf(a as SourceKey);
    if (p.tool.src !== a) return null;
    // The Client file's second line is the tenant: whose rules these are.
    return { title: p.tool.name, app: appOf(p.cell.k, tier), eyebrow: a === "client" && data.chapter.tenant ? data.chapter.tenant : code, body: a === "alerts" ? <AlertQueue /> : <SourceWindow key={a} tool={a as SourceKey} />, width: a === "alerts" && matchMedia("(max-width: 1099px)").matches ? 560 : 820, height: 520 };
  }
  const ch = data.chapter;
  // A locked task keeps its reading and nothing else.
  if (data.open === false && kind !== "read") return null;
  if (kind === "read") return { title: ch.title, app: appOf("learn"), eyebrow: `${code}, chapter reading`, body: <Reading data={data} at={a === undefined ? undefined : +a} />, width: 680, height: 600 };
  const s = ch.lab.steps[+a - 1];
  if (!s || (s.n > data.lab.done + 1 && !data.lab.browse)) return null;
  if (kind === "help") return hasHelp(s) ? { title: "Step help", eyebrow: `${code}, step ${s.n} of ${ch.lab.steps.length}`, body: <StepHelp key={s.n} ch={ch} s={s} />, width: 460, height: "auto", side: "right" } : null; // at the right with no step open; beside a step FloatWindow keeps it left, clear of the panel
  const block = s.data?.[+b];
  return kind === "ev" && block ? { title: blockTitle(block), app: appOf(placeOf(toolOf(ch.id, blockTitle(block), block)).cell.k, tier), eyebrow: `Evidence, ${code} step ${s.n}`, body: <EvidencePane b={block} />, width: winWidth(block) } : null;
}

function DeskLoaded({ rec, initial }: { rec: LearnerRecord; initial?: string[] }) {
  const { chapters, rows, checks, queues } = useDesk();
  const ids = rec.chapters.map((c) => c.id);
  // Where to open with no link: the next task not submitted (always an open one), else the first not passed, else the last.
  const [fallback] = useState(() => (nextUp(rec.chapters)?.chapter ?? rec.chapters.find((c) => !c.lab.passed) ?? rec.chapters[rec.chapters.length - 1]).id);
  const [link] = useState(() => (initial?.length ? parseDeskLink(initial.join("-"), ids) : parseDeskLink(location.hash, ids)));

  /** A step can be opened unless the steps before it are unanswered. The chapter's own copy is fresher than the record. */
  const canOpen = (id: string, n: number) => {
    const c = rec.chapters.find((x) => x.id === id);
    if (!c || !Number.isInteger(n) || n < 0 || n > c.lab.steps) return false;
    const d = chapters[id];
    // A locked task opens no step: its sheet is the locked card.
    if ((d?.open ?? rows[id]?.open) === false) return false;
    return (d ? stepState(d.lab, (k) => d.results[k]?.passed, n) : stepState(c.lab, (k) => c.steps.find((x) => x.n === k)?.passed, n)) !== "locked";
  };

  const [chapterId, setChapterId] = useState(link?.chapter ?? fallback);
  // A week's own page, when one is open instead of a chapter.
  const [weekView, setWeekView] = useState<number | null>(link?.week ?? null);
  // A knowledge check, a tier exam or the guided look at the SIEM, when one is open in the sheet's place (`#KC-03`, `#SOC100`, `#SIEM`).
  const [checkId, setCheckId] = useState<string | null>(() => (initial?.length ? null : parseCheckLink(location.hash) ?? parseLookLink(location.hash)));
  // A triage queue, the capstone or the L1 triage exam, in the sheet's place the same way (`#TQ1`, `#CAP`, `#L1`).
  const [queueId, setQueueId] = useState<string | null>(() => (initial?.length ? null : parseQueueLink(location.hash)));
  // The step in the window. It stays set while the window is only hidden, so a half-written answer survives a close.
  const [step, setStep] = useState<number | null>(() => (link?.chapter && link.step !== undefined && canOpen(link.chapter, link.step) ? link.step : null));
  const [stepOpen, setStepOpen] = useState(step !== null);
  // The week panel folds to a rail when a chapter is picked from it, so the sheet gets the room.
  const [panelOpen, setPanel] = useState(true);
  // Shown to a learner who comes back with work done and no link to follow; closed for good once hidden or used.
  const [resume, setResume] = useState(!link && !initial?.length && !queueId);
  // The floating windows, in the order they were opened, and the one on top.
  const [wins, setWins] = useState<string[]>([]);
  const [front, setFront] = useState<string | null>(null);
  // The row open on the task sheet (task-sheet.tsx tells the desk), so the toolbar's dot follows it.
  const [row, setRow] = useState<number | null>(null);
  const bound = (k: string) => !FREE.includes(k.split(":")[0]); // a window that belongs to the task in hand
  const openWin = (key: string) => {
    // One help window, one guide and one reading: asking for another step's help, or another section, replaces it.
    const one = ["help", "guide", "read"].find((p) => key.split(":")[0] === p);
    setWins((w) => [...w.filter((x) => x !== key && !(one && x.split(":")[0] === one)), key]);
    setFront(key);
  };
  const closeWin = (key: string) => setWins((w) => w.filter((x) => x !== key));

  // `desk:where` tells the top bar (app-shell.tsx), which reads the hash: replaceState fires no event of its own.
  const show = (hash: string) => { history.replaceState(null, "", `/app/desk#${hash}`); window.dispatchEvent(new Event("desk:where")); };
  const openChapter = (id: string, n?: number) => {
    const withStep = n !== undefined && canOpen(id, n);
    // Another task: its windows go with the old one. Another step: an open help window follows it.
    if (id !== chapterId) setWins((w) => w.filter((k) => !bound(k)));
    else if (withStep) setWins((w) => w.flatMap((k) => (!k.startsWith("help:") ? [k] : n > 0 ? [`help:${n}`] : [])));
    setResume(false);
    setChapterId(id);
    setWeekView(null);
    setCheckId(null);
    setQueueId(null);
    // Back to the same task with no step named: the step in the window is only hidden, as its own X leaves it, so an
    // answer half given is still there when the step is opened again.
    setStep((was) => (withStep ? n : id === chapterId ? was : null));
    setStepOpen(withStep);
    show(withStep ? `${id}-${n}` : id);
  };
  const openWeek = (w: number) => {
    const cs = weekChapters(rec, w);
    // The chapter in hand stays in hand when the week is its own (Home > My tasks, or its week in the strip), and its
    // step is hidden, not thrown away: a half-given answer must survive a look at the week. Otherwise the week's
    // first unfinished chapter becomes the chapter in hand, behind the week's page.
    const stay = cs.some((c) => c.id === chapterId);
    // Weeks 15 and 16 hold a queue item and no chapter: the chapter in hand then stays behind the week's page.
    if (!stay && cs.length) { setChapterId((cs.find((c) => !sealed(c.lab)) ?? cs[0]).id); setStep(null); }
    setWeekView(w);
    setCheckId(null);
    setQueueId(null);
    setWins((x) => x.filter((k) => !bound(k)));
    setStepOpen(false);
    show(`W${w}`);
  };
  /** A check takes the sheet's place, as a week's page does. The chapter in hand stays in hand behind it. */
  const openCheck = (id: string, queue = false) => {
    setResume(false);
    setWeekView(null);
    setCheckId(queue ? null : id);
    setQueueId(queue ? id : null);
    setWins((x) => x.filter((k) => !bound(k)));
    setStepOpen(false);
    show(id);
  };
  const openQueue = (id: string) => openCheck(id, true);
  const openStep = (n: number) => openChapter(chapterId, n);
  const closeStep = () => { setStepOpen(false); show(chapterId); };

  // The address is the desk's own from the first paint, and a hash typed or pasted into it is followed.
  const follow = useRef<() => void>(() => {});
  useEffect(() => {
    follow.current = () => {
      const l = parseDeskLink(location.hash, ids);
      const k = parseCheckLink(location.hash) ?? parseLookLink(location.hash);
      const q = parseQueueLink(location.hash);
      if (q) openQueue(q);
      else if (k) openCheck(k);
      else if (l?.week) openWeek(l.week);
      else if (l?.chapter) openChapter(l.chapter, l.step);
    };
  });
  useEffect(() => {
    show(queueId ?? checkId ?? (weekView ? `W${weekView}` : step !== null ? `${chapterId}-${step}` : chapterId));
    const go = () => follow.current();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arriving
  }, []);

  // A new chapter or week starts at its top, whatever the last one had scrolled to.
  const main = useRef<HTMLElement>(null);
  // The button that brought it (a row of the week's page, "Next chapter") is gone with the old sheet: the keyboard lands on the new one.
  useEffect(() => {
    main.current?.scrollTo(0, 0);
    if (document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [chapterId, weekView, checkId, queueId]);

  const chapter = rec.chapters.find((c) => c.id === chapterId)!;
  const queue = queues.find((q) => q.id === queueId);
  const week = weekView ?? queue?.week ?? (checkId === "SIEM" ? LOOK_WEEK : checkId ? checkWeek(checkId) : progWeek(chapter.tier, chapter.week));
  const today = currentWeek(rec.startedAt);
  // The top bar (app-shell.tsx) says the same week as this header: a check, queue or SIEM address names none.
  useEffect(() => {
    document.documentElement.dataset.weekInView = String(week);
    window.dispatchEvent(new Event("desk:where"));
    return () => { delete document.documentElement.dataset.weekInView; };
  }, [week]);
  // Which week today is in is marked on the strip (a dot) and on the week's page: a second week number here read as a contradiction.
  const calendar = today > WEEKS ? "the planned weeks have passed" : "";
  const data = chapters[chapterId];
  const code = taskCode({ taskId: rows[chapterId]?.taskId ?? chapter.taskId ?? data?.chapter.task?.id, n: chapter.n });
  // The step in hand: the one open in the step window, else the task sheet's open row, else the task's next step.
  const here = stepOpen && step !== null ? step : !data || data.open === false ? null : row !== null ? row : sealed(data.lab) || stepsDone(data.lab) ? null : data.lab.done ? data.lab.done + 1 : 0;
  const ui = useMemo<DeskUi>(() => ({ chapterId, here, openWin, closeWin, openStep, openChapter, setRow, checkId, openCheck, queueId, openQueue }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the four functions read only state setters and the values named here
    [chapterId, here, chapters, rows, checkId, queueId]);
  const shown = weekView || checkId || queue ? wins.filter((k) => !bound(k)) : wins;
  // The open step has evidence: its panel is at the right and the windows keep to the left of it.
  const hasEv = !!(step && data?.chapter.lab.steps[step - 1]?.data?.length);
  // "" is no chapter and not the week's page either: with a check on screen neither is the current item.
  const panel = { rec, week, chapterId: weekView ? null : checkId || queue ? "" : chapterId, onOverview: () => openWeek(week) };

  return (
    <DeskUiProvider value={ui}>
      <div className="relative flex h-desk flex-col bg-white text-[#0d1526]">
        {/* The storage notice, until OK: a row of the desk, so it never lies over the toolbar, a step row or Submit. */}
        <CookieNotice inline />
        {/* The desk's header: what this is and where you are, then the sixteen weeks as one slim strip. */}
        <header className="flex h-12 shrink-0 items-stretch border-b border-[var(--frame-hair)] bg-[var(--sheet)] max-md:h-auto max-md:flex-col">
          <div className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 px-4 max-md:border-b max-md:border-[var(--frame-hair)] max-md:py-2 lg:w-[264px]">
            <span aria-hidden className="row-span-2 grid h-8 w-8 place-items-center rounded-md bg-[#dfe8fd] text-sky-800"><Icon name="desk" size={16} /></span>
            <p className="m-0 self-end text-[13px] font-semibold leading-tight text-[var(--frame-ink)]">Working Desk</p>
            <p className="m-0 self-start truncate text-[12px] leading-tight tabular-nums text-[#586688]">
              <span data-desk-week>Week {week} of {WEEKS}{weekView ? "" : ` · ${queue ? queue.id : checkId ? (checkId.startsWith("SOC") ? "Exam" : checkId) : code}`}</span>
              {calendar && <span title="Counted from the day you joined. Dates lock nothing."> · {calendar}</span>}
            </p>
          </div>
          <div className="flex min-w-0 flex-1 border-[var(--frame-hair)] max-md:h-11 max-md:flex-none lg:border-l"><WeekTimeline rec={rec} week={week} onWeek={openWeek} /></div>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside aria-label="This week" className={`desk-panel hidden shrink-0 border-r border-[var(--frame-hair)] bg-[var(--sheet)] lg:block ${panelOpen ? "w-[264px]" : "w-[52px] overflow-y-auto"}`}>
            {panelOpen
              // On a wide screen the panel stays beside the sheet (there is room for both); below 1280px it folds to give the sheet the width.
              ? <WeekPanel {...panel} onChapter={(id) => { openChapter(id); if (!matchMedia("(min-width: 1280px)").matches) setPanel(false); }} onCollapse={() => setPanel(false)} />
              : <WeekRail {...panel} onChapter={openChapter} onExpand={() => setPanel(true)} />}
          </aside>
          {/* `relative`: the toolbar is centred on this column, the work, and never lies over the week panel. */}
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="shrink-0 border-b border-[var(--frame-hair)] bg-[var(--sheet)] px-2 py-1 lg:hidden"><ChapterPills {...panel} onChapter={openChapter} /></div>
            {/* `relative`: the rows' screen-reader text is absolutely placed, and must scroll with the sheet, not stretch the page. */}
            <main ref={main} tabIndex={-1} className="desk-panel desk-scroll relative min-h-0 min-w-0 flex-1 overflow-y-auto bg-white outline-none">
              {resume && <ResumeCard rec={rec} onGo={openChapter} onClose={() => setResume(false)} />}
              {queue
                ? <QueueScreen key={queue.id} id={queue.id} onBack={() => openWeek(week)} />
                : checkId === "SIEM"
                ? <SiemLook onBack={() => openWeek(week)} />
                : checkId && checks.some((c) => c.id === checkId)
                ? <CheckScreen key={checkId} id={checkId} onBack={() => openWeek(week)} />
                : weekView
                ? <WeekOverview key={weekView} rec={rec} week={weekView} onChapter={openChapter} onWeek={openWeek} />
                : <TaskSheet key={chapterId} id={chapterId} covered={stepOpen} onStep={openStep} onChapter={openChapter} />}
            </main>
            <Toolbar onTasks={() => { openWeek(week); setPanel(true); }} />
          </div>
        </div>
        {/* The first-visit tour: over the whole desk, the toolbar included. */}
        <DeskIntro hold={stepOpen || !!queueId} answered={rec.chapters.some((c) => c.lab.done > 0) || Object.values(chapters).some((d) => d.lab.done > 0)} />
      </div>
      {step !== null && data && data.open !== false && <StepModal key={`${chapterId}-${step}`} data={data} n={step} open={stepOpen} onClose={closeStep} onStep={openStep} />}
      {/* The desk's windows: over the step, under the toolbar. Each is the learner's own click; none opens by itself.
          ponytail: beside a step they start two places down the cascade, so they do not land exactly on an evidence
          window the step itself opened (it keeps its own list). One list for both if windows ever pile up. */}
      {shown.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-[66]">
          {shown.map((k, i) => {
            const w = deskWindow(k, data, code, chapter.tier);
            return w && (
              <FloatWindow key={k} index={stepOpen && step && hasEv ? i + 2 : i} beside={stepOpen && !!step && (hasEv ? true : "centre")} front={front === k} onFront={() => setFront(k)} title={w.title} app={w.app} eyebrow={w.eyebrow} width={w.width} height={w.height} side={w.side} onClose={() => closeWin(k)}>{w.body}</FloatWindow>
            );
          })}
        </div>
      )}
      {stepOpen && <FocusEnd />}
    </DeskUiProvider>
  );
}
