"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { evidenceOf, evidenceOpen, unlockHint } from "@/lib/desk";
import { CELLS, MORE, OTHER, cellFor, firstUse, toolOf, type Cell, type ToolDef } from "@/lib/desk-tools";
import { useDesk, useDeskUi } from "./desk-context";
import { blockTitle } from "./lab-step";
import { orgColour } from "@/lib/desk-look";
import { usePlaybooks } from "./tools";

/**
 * The desk's toolbar (docs/desk-parity/SPEC.md S23 to S26): nine cells on the console surface, floating at the foot of
 * the desk, grouped by where a thing comes from: Home | Queue, Logs, Intel | Client, Case | Learn | Inbox, Desk guide.
 * A cell opens a menu over itself; Client Records, Mail and Desk guide open straight into their window. The cells and their tools
 * are data (lib/desk-tools.ts), the same on every task, so the learner learns the workbench once.
 *
 * A tool's row is one of four things:
 *   open    it has something in this task: a button. Amber, with "Step 7", when the step in hand reads from it.
 *   quiet   it is the learner's, but there is nothing behind it yet: grey and not a button. Either this task has nothing
 *           from it, or its first piece belongs to a step not reached, and the row says which: "First at step 5".
 *   locked  the learner has not reached the first task of the programme that uses it: a lock and "Opens at T3.1 step 5".
 *   absent  no task of the programme in hand uses it: not listed.
 * A cell whose every tool is locked is dimmed and does not open. Client, which opens straight into its one window, is
 * dimmed the same way (no lock) on a task with nothing from the client's file: it never opens an empty window. So is
 * any cell whose every row is grey in this task; its title says so. A cell with one live tool is unchanged. The amber dot sits on the cell the step in hand reads
 * from; Inbox carries it while a message waits. With the server's test shortcut (`lab.browse`) nothing is locked.
 * No row names an alert or a block by its title: a title is evidence, and it arrives with its step.
 *
 * On a phone the bar is seven equal cells: Intel, Learn and Desk guide sit behind More.
 * ponytail: "a phone" is below 768px here, not 640px: nine cells need about 600px beside the Report button, so a
 * window between the two widths gets the seven-cell bar instead of a bar with Help cut off.
 */
/**
 * What an icon's tint says, on a cell with something to open: light cobalt is evidence for the task (Queue, Logs,
 * Intel), teal is reading (Learn). Client wears a dot in its organisation's colour. Home, Case, Inbox and Desk guide
 * are the learner's own and stay plain. A dimmed cell has no tint.
 */
const TINT: Record<string, string> = { queue: "text-[#9db6f3]", logs: "text-[#9db6f3]", intel: "text-[#9db6f3]", learn: "text-teal-300" };

type Row = ToolDef & { state: "open" | "quiet" | "locked"; chip?: string; target?: boolean; /** Quiet for now: the step its first piece arrives at. */ soon?: number };

export function Toolbar({ onTasks }: { /** Home › My tasks: the week's list. */ onTasks: () => void }) {
  const { rec, chapters, rows, inbox, glossary } = useDesk();
  const { chapterId, here, openWin } = useDeskUi();
  // The open menu: a cell's key or "more"; inside More, the cell whose tools are showing.
  const [pop, setPop] = useState<string | null>(null);
  const [inner, setInner] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const close = () => { setPop(null); setInner(null); };

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const cell = ref.current?.querySelector<HTMLElement>('[aria-expanded="true"]');
      if (!cell) return;
      // An open menu takes this Escape alone: the windows and the step under it check defaultPrevented.
      e.preventDefault();
      close();
      cell.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, []);
  // The keyboard lands in the menu it opened, on the tool the step in hand uses when there is one (which also scrolls it into view).
  useEffect(() => {
    if (pop) (menu.current?.querySelector<HTMLElement>("[data-target]") ?? menu.current?.querySelector<HTMLElement>("a, button:not([disabled])"))?.focus();
  }, [pop, inner]);

  const data = chapters[chapterId];
  const live = data && data.open !== false ? data : undefined;
  const ch = live?.chapter;
  const tier = rec?.chapters.find((c) => c.id === chapterId)?.tier ?? "";
  const browse = !!(data?.lab.browse ?? rows[chapterId]?.lab.browse);
  const waiting = data?.message?.state === "waiting";
  const books = usePlaybooks(tier);

  // The tools this task has evidence in, and the ones the step in hand reads from.
  // `firstAt` is the step a tool's first piece arrives at, kept only while none of its pieces has been reached: a tool
  // with nothing reached opens an empty window, so its row is not a button (evidenceOf is in step order).
  const ev = live && ch ? evidenceOf(ch).map((e) => ({ tool: toolOf(chapterId, blockTitle(e.block), e.block), step: e.step, open: evidenceOpen(live.lab, e) })) : [];
  const inTask = new Set(ev.map((e) => e.tool));
  const firstAt = (k: string) => (ev.some((e) => e.tool === k && e.open) ? undefined : ev.find((e) => e.tool === k)?.step);
  const step = here ? ch?.lab.steps[here - 1] : undefined;
  const reads = new Set<string>([...(step?.data ?? []).map((b) => `src:${toolOf(chapterId, blockTitle(b), b)}`), ...(ch && (here === 0 || step?.src?.some((x) => x.k === "read")) ? ["read"] : [])]);
  const chip = here ? `Step ${here}` : "The reading";

  /**
   * Whether the learner has reached the task that first uses a tool: that task is open. Inside that task the tool is
   * theirs from step 1, and its window says how much is still to come. With no programme rows (they may fail to load)
   * nothing is locked.
   */
  const reached = (fu: { chapter: string }) => browse || (fu.chapter === chapterId && data ? data.open : rows[fu.chapter]?.open) !== false;
  const rowsOf = (cell: Cell): Row[] => [...cell.tools, ...(cell.k === "logs" && inTask.has("other") ? [OTHER] : [])].flatMap((t): Row[] => {
    const target = !!t.win && reads.has(t.win);
    if (t.src) {
      const fu = firstUse(t.src, tier);
      if (!fu && !inTask.has(t.src)) return [];
      if (fu && !reached(fu)) return [{ ...t, state: "locked", chip: unlockHint(rows[fu.chapter] ?? { n: 0 }, fu.step) }];
      if (!inTask.has(t.src)) return [{ ...t, state: "quiet", desc: "Nothing from this source in this task" }];
      const soon = firstAt(t.src);
      return [soon === undefined ? { ...t, state: "open", target } : { ...t, state: "quiet", desc: "Nothing from this source has reached you yet", chip: `First at step ${soon}`, soon }];
    }
    if (t.win === "read") return ch?.read.length ? [{ ...t, state: "open", target }] : [];
    if (t.win === "glossary") return glossary.length ? [{ ...t, state: "open" }] : [];
    if (t.win === "playbooks") return !books.all.length ? [] : [books.open.length || browse ? { ...t, state: "open" } : { ...t, state: "locked", chip: `Opens at ${books.all[0].code}` }];
    return [{ ...t, state: "open" }];
  });

  const cells = CELLS.map((cell) => {
    const c = cellFor(cell, tier);
    const list = rowsOf(c);
    const srcOnly = c.tools.length > 0 && c.tools.every((t) => t.src);
    const locked = srcOnly && list.every((r) => r.state === "locked");
    // Nothing to open in this task: Client (one window), or a menu whose every row is grey.
    const quiet = !locked && !list.some((r) => r.state === "open") && (!!c.direct?.startsWith("src:") || list.length > 0);
    return { ...c, list, locked, quiet, dot: c.k === "inbox" ? waiting : list.some((r) => r.target) };
  });
  const cellOf = (k: string) => cells.find((c) => c.k === k)!;
  const shown = pop === "more" ? (inner ? cellOf(inner) : null) : pop ? cellOf(pop) : null;

  const pick = (c: (typeof cells)[number], el: HTMLElement, fromMore = false) => {
    if (c.direct) { close(); openWin(c.direct); return; }
    if (fromMore) { setInner(c.k); return; }
    const dock = el.parentElement!;
    setLeft(Math.max(0, Math.min(el.offsetLeft, dock.offsetWidth - 400)));
    setInner(null);
    setPop(pop === c.k ? null : c.k);
  };
  const run = (t: Row) => { close(); if (t.act === "tasks") onTasks(); else if (t.win) openWin(t.win); };

  const cellClass = (on: boolean, locked = false) => `group focus-ring relative flex h-14 min-w-[56px] touch-manipulation select-none flex-col items-center justify-center gap-1 px-1.5 text-[12px] leading-none transition-[background-color,transform] duration-150 max-md:min-w-[44px] max-md:flex-auto max-md:px-0 md:h-[52px] lg:min-w-[64px] lg:px-2 ${locked ? "cursor-not-allowed text-[var(--stage-muted)]" : `active:scale-[0.97] ${on ? "bg-[var(--stage-active)] text-white" : "text-[var(--stage-text)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/10"}`}`;
  const dot = <span data-dot className="absolute left-[calc(50%+7px)] top-[9px] h-[7px] w-[7px] rounded-full bg-amber-400 ring-2 ring-[var(--stage-top)]" aria-hidden />;
  const rule = <span aria-hidden className="my-3 w-px shrink-0 bg-[var(--stage-hair)] max-md:hidden" />;
  const rowClass = "focus-ring flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left text-[14px] no-underline transition-colors duration-150 [outline-offset:-2px]";
  const hover = "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50";
  const rowBody = (t: { name: string; desc: string }, icon: string, o: { grey?: boolean; lock?: boolean; end?: React.ReactNode } = {}) => (
    <>
      <span className={`grid h-5 w-5 shrink-0 place-items-center ${o.grey ? "text-slate-400" : "text-slate-500"}`}><Icon name={o.lock ? "lock" : icon} size={o.lock ? 14 : 16} strokeWidth={1.7} /></span>
      <span className="min-w-0 flex-1">
        <span className={`block font-medium [text-wrap:pretty] ${o.grey ? "text-slate-500" : "text-slate-900"}`}>{t.name}</span>
        <span className="block text-[12px] leading-[1.4] text-slate-500 [text-wrap:pretty]">{t.desc}</span>
      </span>
      {o.end}
    </>
  );
  const menuClass = "desk-pop absolute bottom-[calc(100%+8px)] z-40 origin-bottom overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)] max-md:inset-x-2 md:left-[var(--menu-left)] md:w-[400px]";

  const dockCell = (c: (typeof cells)[number]) => {
    // The earliest step that puts something behind a quiet cell, when this task has one.
    const soon = Math.min(...c.list.flatMap((r) => (r.soon === undefined ? [] : [r.soon])));
    const why = !c.quiet ? `${c.label} opens as you reach the tasks that use it`
      : Number.isFinite(soon) ? `Nothing from ${c.k === "client" ? "the client's file" : c.label} has reached you yet. First at step ${soon}`
        : c.k === "client" ? "Nothing from the client's file in this task" : `Nothing in ${c.label} for this task`;
    const off = c.locked || c.quiet;
    return (
      <button key={c.k} type="button" data-dock={c.k} aria-expanded={c.direct ? undefined : pop === c.k} aria-disabled={off || undefined}
        onClick={(e) => { if (!off) pick(c, e.currentTarget); }}
        title={off ? why : c.dot ? (c.k === "inbox" ? "Mail · a message about this task is waiting" : `${c.label} · your current step reads from here`) : c.k === "client" && ch?.tenant ? `Client Records · ${ch.tenant}` : c.label}
        className={`${cellClass(pop === c.k, off)} ${MORE.includes(c.k) ? "max-md:hidden" : ""}`}>
        <span className={`relative ${off ? "" : "transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]:group-hover:-translate-y-0.5"}`}>
          <Icon name={c.icon} size={18} strokeWidth={1.7} className={off ? "" : TINT[c.k] ?? ""} />
          {c.k === "client" && !off && ch?.tenant && <span data-client-dot aria-hidden className="absolute -bottom-0.5 -right-1.5 h-[9px] w-[9px] rounded-full ring-[1.5px] ring-white" style={{ background: orgColour(ch.tenant.split(" and ")[0]) }} />}
          {c.locked && <span data-cell-lock className="absolute -bottom-1 -right-1.5 grid h-[13px] w-[13px] place-items-center rounded-full bg-[var(--stage)]"><Icon name="lock" size={9} strokeWidth={2.2} /></span>}
        </span>
        <span className="whitespace-nowrap max-[379px]:whitespace-normal max-[379px]:text-center max-[379px]:leading-[1.1]">{c.label}</span>
        {off && <span className="sr-only">, {why}</span>}
        {c.k === "inbox" && !!inbox?.unread && <span className="absolute left-[calc(50%+4px)] top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--accent)] px-1 text-[11px] font-semibold tabular-nums text-white ring-2 ring-[var(--stage-top)]">{inbox.unread}<span className="sr-only"> unread</span></span>}
        {c.dot && !off && pop !== c.k && !(c.k === "inbox" && inbox?.unread) && <>{dot}<span className="sr-only">, {c.k === "inbox" ? "a message about this task is waiting" : "your current step reads from here"}</span></>}
      </button>
    );
  };
  const [home, queue, logs, intel, client, kase, learn, inboxCell, help] = cells;
  const moreDot = intel.dot || learn.dot;

  return (
    <div ref={ref} data-desk-dock className="pointer-events-none absolute inset-x-0 bottom-0 z-[70] flex justify-center md:inset-x-3 md:bottom-3 md:right-[76px]">
      <div className="pointer-events-auto relative max-w-full max-md:w-full" style={{ "--menu-left": `${left}px` } as React.CSSProperties}>
        {pop === "more" && !shown && (
          <div ref={menu} role="group" aria-label="More" data-dock-menu="more" className={menuClass}>
            <ul className="m-0 list-none p-0 py-1">
              {MORE.map((k) => { const c = cellOf(k); return (
                <li key={k}>
                  <button type="button" data-more-row={k} onClick={(e) => pick(c, e.currentTarget, true)} className={`${rowClass} ${hover}`}>
                    {rowBody({ name: c.label, desc: c.sub }, c.icon, { end: c.dot ? <span data-dot aria-hidden className="h-[7px] w-[7px] shrink-0 rounded-full bg-amber-500" /> : c.direct ? null : <Icon name="chevronRight" size={14} className="shrink-0 text-slate-400" /> })}
                    {c.dot && <span className="sr-only">, your current step reads from here</span>}
                  </button>
                </li>
              ); })}
            </ul>
          </div>
        )}
        {shown && (
          <div ref={menu} role="group" aria-label={shown.label} data-dock-menu={shown.k} className={menuClass}>
            {pop === "more" && (
              <button type="button" data-more-back onClick={() => setInner(null)} className={`${rowClass} border-b border-slate-200 text-slate-700 ${hover}`}><Icon name="chevronLeft" size={16} className="shrink-0 text-slate-500" />Back</button>
            )}
            <div className="border-b border-slate-200 px-3.5 py-2.5">
              <p className="m-0 text-[14px] font-semibold text-slate-900">{shown.label}</p>
              <p className="m-0 text-[13px] text-slate-600">{shown.sub}</p>
            </div>
            <ul className="desk-scroll m-0 max-h-[calc(100dvh/var(--app-zoom)-220px)] list-none overflow-y-auto p-0 py-1">
              {shown.list.map((t) => (
                <li key={t.name} data-tool-row={t.state}>
                  {/* Our own page in a new tab: `rel="opener"` so the tab gets the sign-in a learner without "Remember me" keeps in sessionStorage (see tools.tsx). */}
                  {t.href ? <a href={t.href} target="_blank" rel="opener" onClick={close} className={`${rowClass} ${hover}`}>{rowBody(t, shown.icon, { end: <Icon name="arrowUpRight" size={14} className="shrink-0 text-slate-400" /> })}</a>
                    : t.state === "open" ? (
                      <button type="button" data-target={t.target || undefined} onClick={() => run(t)} className={`${rowClass} ${t.target ? "bg-amber-50" : hover}`}>
                        {rowBody(t, shown.icon, { end: t.target ? <span className="shrink-0 text-[12px] font-medium text-amber-800">{chip}</span> : null })}
                      </button>
                    ) : (
                      // Not a button: there is nothing behind it to open, and a reader is told why.
                      <div aria-disabled="true" className={`${rowClass} cursor-default`}>
                        {rowBody(t, shown.icon, { grey: true, lock: t.state === "locked", end: t.chip ? <span className="shrink-0 text-[12px] text-slate-500">{t.chip}</span> : null })}
                      </div>
                    )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <nav aria-label="Desk tools" className="stage flex items-stretch overflow-hidden pb-[env(safe-area-inset-bottom,0px)] md:rounded-xl md:shadow-[0_14px_32px_-14px_rgba(8,14,40,0.55)]">
          {dockCell(home)}{rule}{dockCell(queue)}{dockCell(logs)}{dockCell(intel)}{rule}{dockCell(client)}{dockCell(kase)}{rule}{dockCell(learn)}{rule}{dockCell(inboxCell)}{dockCell(help)}
          <button type="button" data-dock="more" aria-expanded={pop === "more"} onClick={() => { setInner(null); setPop(pop === "more" ? null : "more"); }} title={moreDot ? "More · your current step reads from here" : "More"} className={`${cellClass(pop === "more")} md:hidden`}>
            <Icon name="menu" size={18} strokeWidth={1.7} />
            <span>More</span>
            {moreDot && pop !== "more" && <>{dot}<span className="sr-only">, your current step reads from here</span></>}
          </button>
        </nav>
      </div>
    </div>
  );
}
