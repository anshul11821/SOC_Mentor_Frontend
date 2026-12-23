"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icon";
import { userKey } from "@/lib/use-query";
import { VERDICTS, type Chapter, type HowTry, type Step, type Verdict } from "@/lib/soc";
import { placeOf, type SourceKey } from "@/lib/desk-tools";
import { useDeskUi } from "./desk-context";
import { GlossText } from "./gloss";
import { EvidencePane, blockTitle } from "./lab-step";
import { Spotlight, cutOut } from "./spotlight";

/*
 * "Show me how", to GRC Mentor's method (its guided-tour.tsx and step-guides.ts; docs/desk-parity/GUIDE_PATTERN.md):
 *   what you will do -> where the facts are, opened by the learner -> one worked example -> one practice item the
 *   learner answers (Next opens only when it is right) -> the step itself -> Finish here -> Replay any time.
 * The cards are the step's own `how.cards` (docs/TASKS.md section 7); the practice item is `how.try`. The last two
 * cards are the same on every step and are written here.
 *
 * The guide opens nothing. A card about a place that is not showing first lights the one thing to click (an evidence
 * tab, a toolbar cell and then its row, Read first, the phone's Evidence switch), locks Next and says why; when the
 * learner has clicked, it goes on by itself. Everything else is dimmed and takes no click. A pointer marks the field
 * or the question in hand, never an option.
 *
 * A step's first answer is final, so the practice item is never the step's question: it has its own small data and
 * its own key, is checked here in the browser, is marked nowhere and can be tried again. The step's real form is not
 * touched by any of this.
 *
 * A step with no `how.try` (content not written yet) is walked with its present cards in this same shell: the tab
 * and the phone switch are still the learner's to open, and a card that names the reading says where it is.
 *
 * The card (GRC Mentor's guide card, in this product's cobalt): it sits beside what is lit with a tail pointing at it,
 * an icon for the kind of card, "Guide, card 3 of 8", a title, an X, the body as short points, a Note on the first
 * card, and a foot with progress dots, Back and Next. Card text is written as lines (one point each) with the names of
 * evidence, fields and tools between backticks (drawn as chips); glossary terms in it carry their dotted underline.
 * A card with one line and no backticks is drawn as the plain paragraph it always was.
 *
 * ponytail: everything the guide waits for is read from the page (which tab shows, which window is open), not passed
 * in: the toolbar and the windows belong to other files. The dim stops the pointer, not the Tab key. A window left
 * open from before can sit over a lit part of the step; the learner closes it.
 */

/** A step has a walkthrough when it has a card to walk: the `check` card is never one (it is on the step for good). */
export const hasGuide = (s: Step) => (s.how?.cards ?? []).some((c) => c.k !== "check");

// ponytail: "has had the one unprompted run" is kept in this browser, per account, like the tour (desk-intro.tsx).
// A new browser runs it once more on a learner who has answered nothing; move it to the API if that ever matters.
const firstKey = () => `soc:guide:first:${userKey()}`;
/** The one unprompted run is still owed. Storage blocked reads as had. */
export const firstRunDue = () => { try { return !localStorage.getItem(firstKey()); } catch { return false; } };
export const markFirstRun = () => { try { localStorage.setItem(firstKey(), "1"); } catch { /* as above */ } };

type Kind = "do" | "where" | "example" | "try" | "you" | "finish" | "replay";
interface Card { k: Kind; x: string; on?: string }
const TITLE: Record<Kind, string> = { do: "What you will do", where: "Where the facts are", example: "A worked example", try: "Try one first", you: "Now the step itself", finish: "Finish here", replay: "Replay any time" };
/** The icon says what kind of card it is; `open` is a card waiting for the learner's own click. */
const ICON: Record<Kind | "open", IconName> = { do: "target", where: "search", open: "cornerUpRight", example: "lightbulb", try: "edit", you: "flag", finish: "checkCircle", replay: "refresh" };
const TRY = "The same kind of answer as this step, on other material.\nGet it right and `Next` opens.";
const FINISH = "When your answer is in, press `Check my answer`.\nIt is checked at once against the answer key.\nYour first answer is the one recorded, so read it over before you press.";
const REPLAY = "`Show me how` runs this guide again, on this step and on every other, as often as you like.\nIt never touches your answer.";

/** Guide text: a name between backticks is a chip; the rest carries the glossary's dotted underlines (gloss.tsx). */
function Rich({ text }: { text: string }) {
  return <>{text.split("`").map((p, i) => (i % 2 ? <code key={i} data-guide-chip className="rounded-[5px] border border-[#d2dbee] bg-[#eef2fb] px-1 py-px font-mono text-[0.9em] text-[#16213f] [overflow-wrap:anywhere]">{p}</code> : <GlossText key={i} text={p} />))}</>;
}
const para = "m-0 text-[14px] leading-[1.55] text-slate-800 [text-wrap:pretty]";
/** A card's text: each line is one point. One line is a paragraph, which is how a card written before the points still reads. */
function Body({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return <p className={para}><Rich text={text} /></p>;
  return (
    <ul data-guide-points className="m-0 grid list-none gap-1.5 p-0">
      {lines.map((l, i) => <li key={i} className={`${para} relative pl-4 before:absolute before:left-0.5 before:top-[0.62em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-[#3d63d9]`}><Rich text={l} /></li>)}
    </ul>
  );
}

const q = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const inStep = (sel: string) => q(`[data-desk-modal] ${sel}`);
const shown = (e: Element | null | undefined): e is HTMLElement => !!e && e.getClientRects().length > 0;
const win = (title: string) => q(`.float-win[aria-label="${CSS.escape(title)}"]`);
const zoom = () => Number(getComputedStyle(document.documentElement).zoom) || 1;
const calm = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
const narrow = () => matchMedia("(max-width: 980px)").matches;

/** The phone's two-way switch, when it is on screen and not on `v`. */
const viewSwitch = (v: "ev" | "ans") => { const b = inStep(`[data-view="${v}"]`); return shown(b) && b.getAttribute("aria-selected") !== "true" ? b : null; };

/** The next thing to click on the way to a toolbar tool: its cell, then its row; on a phone More comes first for the cells behind it. */
function dockStep(cell: string, row: string): HTMLElement | null {
  const menu = q(`[data-dock-menu="${cell}"]`);
  if (menu) return [...menu.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent?.includes(row)) ?? null;
  const c = q(`[data-dock="${cell}"]`);
  if (shown(c)) return c.getAttribute("aria-disabled") ? null : c;
  return q('[data-dock-menu="more"]') ? q(`[data-more-row="${cell}"]`) : q('[data-dock="more"]');
}

const norm = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");
interface Tried { pick: number | null; ticks: number[]; vals: string[]; verdict: Verdict | null; escalate: boolean | null }
/** Which parts of a practice answer are wrong: none means right. Checked here, in the browser: it is practice. */
export function tryWrong(t: HowTry, a: Tried): string[] {
  if (t.kind === "pick") return a.pick === t.key ? [] : ["your choice"];
  if (t.kind === "multi") { const k = (t.key as number[]) ?? []; return k.length === a.ticks.length && k.every((i) => a.ticks.includes(i)) ? [] : ["your ticks"]; }
  if (t.kind === "fill") return (t.fields ?? []).filter((f, i) => ![f.key, ...(f.also ?? [])].some((k) => norm(k) === norm(a.vals[i] ?? ""))).map((f) => f.label);
  const k = t.key as { verdict: Verdict; escalate: boolean };
  return [...(a.verdict === k.verdict ? [] : ["the verdict"]), ...(a.escalate === k.escalate ? [] : ["the escalation decision"])];
}

const opt = "flex min-h-9 cursor-pointer items-start gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] leading-[1.45] text-slate-800 has-[:checked]:border-sky-600 has-[:checked]:bg-sky-50 max-sm:min-h-11";
const tick = "mt-[3px] h-4 w-4 shrink-0 accent-sky-700";
const legend = "mb-1.5 p-0 text-[12px] font-medium text-slate-600";

/** The practice item, in the card: its own question, its own small evidence, its own key. Not the step's, and not marked. */
// ponytail: a verdict practice asks for the verdict and the escalation only, not the ATT&CK ticks; add a `tech` list to
// HowTry if learners turn out to need practice on that part too.
function TryIt({ t, done, onDone }: { t: HowTry; done: boolean; onDone: () => void }) {
  const [a, setA] = useState<Tried>({ pick: null, ticks: [], vals: (t.fields ?? []).map(() => ""), verdict: null, escalate: null });
  // What the check last said: the parts that were wrong. Null before the first check and after any change.
  const [wrong, setWrong] = useState<string[] | null>(null);
  const set = (p: Partial<Tried>) => { setA({ ...a, ...p }); setWrong(null); };
  const full = t.kind === "pick" ? a.pick !== null : t.kind === "multi" ? a.ticks.length > 0 : t.kind === "fill" ? a.vals.every((v) => v.trim()) : !!a.verdict && a.escalate !== null;
  const check = () => { const w = tryWrong(t, a); setWrong(w); if (!w.length) onDone(); };
  return (
    <form data-guide-try={t.kind} onSubmit={(e) => { e.preventDefault(); if (full) check(); }} className="mt-2 grid gap-2.5">
      <p className="m-0 text-[14px] font-medium leading-[1.5] text-slate-900"><Rich text={t.q} /></p>
      {/* No height cap of its own: a box inside a scrolling card cut the last line, which holds the answer. The card scrolls (scroll-hint, below). */}
      {t.data && <div className="desk-scroll overflow-x-auto overflow-y-hidden rounded-lg [&_pre]:whitespace-pre-wrap"><EvidencePane b={t.data} /></div>}
      {(t.kind === "pick" || t.kind === "multi") && (
        <fieldset className="m-0 grid min-w-0 gap-1.5 border-0 p-0"><legend className={legend}>{t.kind === "pick" ? "Choose one." : "Tick every one that applies."}</legend>
          {t.opt?.map((o, i) => (
            <label key={i} className={opt}>
              {t.kind === "pick" ? <input type="radio" name="guide-try" checked={a.pick === i} onChange={() => set({ pick: i })} className={tick} />
                : <input type="checkbox" checked={a.ticks.includes(i)} onChange={() => set({ ticks: a.ticks.includes(i) ? a.ticks.filter((x) => x !== i) : [...a.ticks, i] })} className={tick} />}{o}
            </label>
          ))}
        </fieldset>
      )}
      {t.kind === "fill" && t.fields?.map((f, i) => (
        <label key={i} className="grid gap-1 text-[13px] font-medium text-slate-700">{f.label}
          <input value={a.vals[i]} onChange={(e) => set({ vals: a.vals.map((v, j) => (j === i ? e.target.value : v)) })} maxLength={80} autoComplete="off" spellCheck={false} className="desk-input focus-ring h-9 rounded-md border border-slate-300 bg-white px-2.5 font-mono text-[14px] font-normal text-slate-900 max-sm:h-11" />
        </label>
      ))}
      {t.kind === "verdict" && (
        <>
          <fieldset className="m-0 grid min-w-0 grid-cols-2 gap-1.5 border-0 p-0"><legend className={legend}>Verdict</legend>
            {VERDICTS.map(([v, name]) => <label key={v} className={opt}><input type="radio" name="guide-try-v" checked={a.verdict === v} onChange={() => set({ verdict: v })} className={tick} />{name}</label>)}
          </fieldset>
          <fieldset className="m-0 grid min-w-0 grid-cols-2 gap-1.5 border-0 p-0"><legend className={legend}>Escalate to L2?</legend>
            {([[true, "Yes, escalate"], [false, "No, close it at L1"]] as const).map(([v, name]) => <label key={name} className={opt}><input type="radio" name="guide-try-e" checked={a.escalate === v} onChange={() => set({ escalate: v })} className={tick} />{name}</label>)}
          </fieldset>
        </>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="submit" data-try-check disabled={!full} className="desk-btn desk-btn-secondary focus-ring">Check the practice answer</button>
        <span className="text-[12px] text-slate-500">Practice only. Nothing here is marked.</span>
      </div>
      <p data-try-said={wrong === null ? (done ? "right" : "") : wrong.length ? "wrong" : "right"} role="status" className={`m-0 text-[13px] leading-[1.5] empty:hidden ${wrong?.length ? "text-amber-800" : "text-emerald-700"}`}>
        {wrong === null ? (done ? "You have this one right. Next is open." : null)
          : wrong.length ? <><b className="font-semibold">Not yet{t.kind === "fill" || t.kind === "verdict" ? `: look again at ${wrong.join(" and ")}` : ""}. </b><Rich text={t.no} /> Try again.</>
            : <><b className="font-semibold">Right. </b><Rich text={t.yes} /></>}
      </p>
    </form>
  );
}

const cardBase = "pointer-events-auto absolute z-10 flex flex-col border-slate-300 bg-white outline-none shadow-[0_12px_32px_-12px_rgba(20,31,66,0.28)] max-[980px]:w-full max-[980px]:border-y min-[981px]:rounded-xl min-[981px]:border";
type Side = "left" | "right" | "top" | "bottom";
interface Place { left: number; top: number; /** The tail: the edge of the card it is on, and how far along that edge. */ tail: { side: Side; at: number } | null }
const ghost = "focus-ring inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13.5px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-600 max-sm:h-11";

export function StepGuide({ ch, step: s, answered, onClose }: {
  ch: Chapter; step: Step; answered: boolean;
  /** `start`: the last card's "Start the step". */
  onClose: (start?: boolean) => void;
}) {
  const { closeWin } = useDeskUi();
  const how = s.how;
  const rich = !!how?.try;
  const cards = useMemo<Card[]>(() => {
    const out: Card[] = [];
    for (const c of how?.cards ?? []) {
      if (c.k === "check") continue;
      if (c.k === "you" && how?.try) out.push({ k: "try", x: TRY });
      out.push(c as Card);
    }
    return [...out, ...(answered ? [] : [{ k: "finish" as const, x: FINISH }]), { k: "replay" as const, x: REPLAY }];
  }, [how, answered]);
  const [at, setAt] = useState(0);
  // The practice item has been got right; and the cards whose place the learner has opened (kept, so closing it again does not lock the card).
  const [tried, setTried] = useState(false);
  const [opened, setOpened] = useState<number[]>([]);
  const root = useRef<HTMLElement>(null);
  const c = cards[Math.min(at, cards.length - 1)];
  const last = at >= cards.length - 1;

  const on = c.k === "where" ? c.on ?? "" : "";
  const block = on.startsWith("data:") ? +on.slice(5) : null;
  const reading = on.startsWith("reading:") ? on.slice(8) : null;
  const tool = on.startsWith("tool:") ? placeOf(on.slice(5) as SourceKey) : null;
  const title = block !== null && s.data?.[block] ? blockTitle(s.data[block]) : "";
  // The window a card's place opens in, and the key that closes it again (desk-context.tsx).
  const place = rich && reading !== null ? { win: ch.title, key: "read", cell: "learn", row: "Chapter reading", path: "`Learn`, then `Chapter reading`" }
    : rich && tool ? { win: tool.tool.name, key: tool.tool.win ?? "", cell: tool.cell.k, row: tool.tool.name, path: tool.cell.direct ? `\`${tool.cell.label}\`` : `\`${tool.cell.label}\`, then \`${tool.tool.name}\`` } : null;

  /** What the card is about, where it is on screen now. */
  const target = (): HTMLElement | null => {
    if (c.k === "do") return inStep('[data-guide="do"]');
    if (c.k === "you") return inStep('[data-guide="you"]');
    if (c.k === "finish") return inStep('[data-guide="foot"]');
    if (c.k === "replay") return inStep("[data-guide-open]");
    if (block !== null) { const b = inStep(`[data-guide="data:${block}"]`); return shown(b) ? b : win(title); }
    if (place) return win(place.win);
    if (on === "readfirst") { const d = inStep("[data-read-first]") as HTMLDetailsElement | null; return d?.open && shown(d) ? d : null; }
    return null;
  };
  /** The one thing the learner must click before this card can show its subject, and how the card says it. Null: nothing. */
  const need = (): { el: HTMLElement; say: string } | null => {
    if (shown(target()) || opened.includes(at)) return null;
    if (c.k === "you" || c.k === "finish" || on === "readfirst") {
      const sw = viewSwitch("ans");
      if (sw) return { el: sw, say: "Click `Your answer`, under the question." };
      const sum = on === "readfirst" ? inStep("[data-read-first] > summary > span:last-child") : null; // "Look for": the chips beside it are buttons of their own
      return shown(sum) ? { el: sum, say: "Click `Look for`, at the right of the `Read first` line above the answer form." } : null;
    }
    if (block !== null) {
      const sw = viewSwitch("ev");
      if (sw) return { el: sw, say: "Click `Evidence`, under the question." };
      const tab = inStep(`[data-ev-tab="${block}"]`);
      return shown(tab) ? { el: tab, say: `Click evidence tab ${block + 1}, \`${title}\`.` } : null;
    }
    if (place) {
      const el = dockStep(place.cell, place.row);
      return shown(el) ? { el, say: `In the toolbar at the foot of the screen, click ${shown(q(`[data-dock="${place.cell}"]`)) ? "" : "`More`, then "}${place.path}.\nAn amber dot marks the cell a step reads from.` } : null;
    }
    return null;
  };

  // What the card waits for is read from the page; a change redraws the card. A place that has been opened is kept.
  const [, redraw] = useState("");
  useEffect(() => {
    let was = !!need(), found = false;
    const id = setInterval(() => {
      const n = need();
      if (was && !n && shown(target())) setOpened((o) => (o.includes(at) ? o : [...o, at]));
      was = !!n;
      // In the reading's window, the section the card names is brought to the top, once, when the window has filled.
      const sec = !n && !found && place && reading !== null ? win(place.win)?.querySelector<HTMLElement>(`[data-sec="${ch.read.findIndex((r) => r.h === reading)}"] h3`) : null;
      if (sec) { found = true; sec.scrollIntoView({ block: "start", behavior: calm() }); }
      redraw(n ? n.say : "");
    }, 150);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- per card; `need` reads the page
  }, [at, opened]);
  const wait = need();
  const waiting = !!wait;
  const locked = waiting || (c.k === "try" && !tried);

  const lit = () => { const n = need(); return n ? [n.el] : c.k === "you" ? [target(), inStep('[data-guide="foot"]')] : [target()]; };
  const point = () => {
    const n = need();
    if (n) return n.el;
    const t = target();
    if (!shown(t)) return null;
    if (c.k === "you") return t.querySelector<HTMLElement>("legend, label > input:not([type=radio]):not([type=checkbox]), textarea") ?? t.querySelector<HTMLElement>("h3");
    if (c.k === "finish") return t.querySelector<HTMLElement>("[data-check]");
    if (block !== null) return t.querySelector<HTMLElement>("header p, h2");
    if (reading !== null) return t.querySelector<HTMLElement>(`[data-sec="${ch.read.findIndex((r) => r.h === reading)}"] h3`);
    if (place) return t.querySelector<HTMLElement>("h2");
    if (on === "readfirst") return t.querySelector<HTMLElement>("summary > span");
    return t;
  };

  // The keyboard goes to the card, and back to the button that opened it.
  useEffect(() => () => inStep("[data-guide-open]")?.focus({ preventScroll: true }), []);

  // Escape closes the card before the step: heard on the way down, ahead of the step's own listener, and marked
  // handled as float-window.tsx does. An open window, toolbar menu or glossary definition keeps its turn.
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || q('.float-win, [data-desk-dock] [aria-expanded="true"], [data-gloss][aria-expanded="true"]')) return;
      e.preventDefault();
      close.current();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  // The card's subject is scrolled to where it can be seen: the top of what a phone has left, the nearest edge on a
  // wide screen. (The reading's section is scrolled to by the watcher above, once its window has filled.)
  useEffect(() => {
    const id = setTimeout(() => lit()[0]?.scrollIntoView({ block: narrow() && !waiting ? "start" : "nearest", behavior: calm() }), 80);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when the card changes, or what it waits for is done
  }, [at, waiting]);

  // Where the card sits: beside what is lit, on the first side with room (right, left, below, above; on a phone below
  // or above, full width), level with the thing in hand, with a tail pointing at it. With no room on any side it takes
  // the place that covers least and the hole is cut clear of it (spotlight.tsx). With nothing lit, the middle.
  const [pos, setPos] = useState<Place | null>(null);
  useLayoutEffect(() => {
    const put = () => {
      const el = root.current;
      if (!el) return;
      // Measured pixels are real ones; the page is drawn with CSS zoom, so they are divided by it to become a style.
      const z = zoom(), vw = window.innerWidth, vh = window.innerHeight, { width: w, height: h } = el.getBoundingClientRect();
      const rs = lit().filter(shown).map((e) => e.getBoundingClientRect());
      const b = rs.length ? { left: Math.min(...rs.map((r) => r.left)), top: Math.min(...rs.map((r) => r.top)), right: Math.max(...rs.map((r) => r.right)), bottom: Math.max(...rs.map((r) => r.bottom)) } : null;
      const phone = narrow(), m = (phone ? 0 : 16) * z, gap = 18 * z, head = 60 * z, foot = (phone ? (matchMedia("(max-width: 767px)").matches ? 56 : 76) : 84) * z;
      const cx = (x: number) => Math.max(m, Math.min(x, vw - m - w)), cy = (y: number) => Math.max(head, Math.min(y, Math.max(head, vh - foot - h)));
      let best: [number, number] = [(vw - w) / 2, cy((vh - foot - h) / 2)], tail: Place["tail"] = null;
      if (b) {
        // The thing in hand (the pointer's target) when it is inside what is lit; otherwise the lit part's own start.
        const pt = point()?.getBoundingClientRect();
        const ax = pt && pt.left >= b.left && pt.left <= b.right ? pt.left + Math.min(pt.width / 2, 24 * z) : b.left + 24 * z;
        const ay = pt && pt.top >= b.top && pt.top <= b.bottom ? pt.top + Math.min(pt.height / 2, 14 * z) : b.top + 24 * z;
        // "above" is not held clear of the toolbar: it is where a card about a toolbar cell goes.
        const below: [number, number] = [cx(ax - 40 * z), cy(b.bottom + gap)], above: [number, number] = [cx(ax - 40 * z), Math.max(head, b.top - gap - h)];
        const spots: [number, number][] = phone ? [below, above] : [[cx(b.right + gap), cy(ay - 44 * z)], [cx(b.left - gap - w), cy(ay - 44 * z)], below, above];
        const over = ([l, t]: [number, number]) => Math.max(0, Math.min(l + w, b.right) - Math.max(l, b.left)) * Math.max(0, Math.min(t + h, b.bottom) - Math.max(t, b.top));
        // A place that clears what is lit but was pushed off its side by the screen's edge is no longer beside it: it comes second.
        const beside = ([l, t]: [number, number], i: number) => (!phone && i < 2 ? Math.min(t + h, b.bottom) - Math.max(t, b.top) >= Math.min(36 * z, b.bottom - b.top) : Math.min(l + w, b.right) - Math.max(l, b.left) >= Math.min(36 * z, b.right - b.left));
        const cost = spots.map((p, i) => over(p) + (beside(p, i) ? 0 : 0.5));
        best = spots[cost.indexOf(Math.min(...cost))];
        // The tail: on the edge of the card that faces what is left lit, level with the thing in hand where the two overlap.
        const [l, t] = best, hole = cutOut(b, { left: l - 8, top: t - 8, right: l + w + 8, bottom: t + h + 8 });
        if (hole) {
          const side: Side | null = hole.right <= l ? "left" : hole.left >= l + w ? "right" : hole.bottom <= t ? "top" : hole.top >= t + h ? "bottom" : null;
          const across = side === "left" || side === "right";
          // Along that edge: at the thing in hand, held inside what is lit and clear of the card's corners.
          const [h0, h1, c0, c1] = across ? [hole.top, hole.bottom, t + 18 * z, t + h - 18 * z] : [hole.left, hole.right, l + 18 * z, l + w - 18 * z];
          const pad = Math.min(10 * z, (h1 - h0) / 2), a = Math.max(c0, Math.min(Math.max(h0 + pad, Math.min(across ? ay : ax, h1 - pad)), c1));
          const near = side && (across ? (side === "left" ? l - hole.right : hole.left - l - w) : side === "top" ? t - hole.bottom : hole.top - t - h) <= 40 * z;
          if (side && near && a >= h0 && a <= h1) tail = { side, at: Math.round((a - (across ? t : l)) / z) };
        }
      }
      const next: Place = { left: Math.round(best[0] / z), top: Math.round(best[1] / z), tail };
      setPos((old) => (old && old.left === next.left && old.top === next.top && old.tail?.side === tail?.side && old.tail?.at === tail?.at ? old : next));
    };
    put();
    const id = setInterval(put, 250);
    window.addEventListener("resize", put);
    document.addEventListener("scroll", put, true);
    return () => { clearInterval(id); window.removeEventListener("resize", put); document.removeEventListener("scroll", put, true); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- per card and per state of it
  }, [at, waiting, tried]);

  // Once the card has its place (until then it is hidden, and a hidden thing takes no focus).
  const placed = !!pos;
  useEffect(() => { if (placed) root.current?.focus({ preventScroll: true }); }, [placed]);

  /** To another card. A window the learner opened for this one is put away, so it cannot sit over the next card's subject. */
  const go = (i: number) => {
    if (place && opened.includes(at)) closeWin(place.key);
    setAt(i);
  };

  const kind = waiting ? "open" : c.k;
  const heading = waiting ? "Open it yourself" : TITLE[c.k];
  const done = s.o?.replace(/^done when:\s*/i, "").replace(/^./, (ch0) => ch0.toUpperCase());
  const TAIL: Record<Side, string> = { left: "-left-[9px] border-b border-l", right: "-right-[9px] border-r border-t", top: "-top-[9px] border-l border-t", bottom: "-bottom-[9px] border-b border-r" };
  return (
    <div className="pointer-events-none fixed inset-0 z-[75]">
      <Spotlight name="data-guide-scrim" sealed={c.k === "replay"} getEls={lit} avoid={() => root.current} point={c.k === "example" || c.k === "try" ? undefined : point} dep={`${at}-${wait?.say ?? ""}-${answered}-${pos?.left}-${pos?.top}`}>
        <section ref={root} tabIndex={-1} data-step-guide data-card={kind} data-at={at + 1} data-total={cards.length} aria-label={`Show me how, step ${s.n}: ${heading}`} style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: "hidden" }}
          className={`${cardBase} ${c.k === "try" ? "max-h-[78%] min-[981px]:w-[520px]" : "max-h-[64%] max-[980px]:max-h-[58%] min-[981px]:w-[400px]"}`}>
          {pos?.tail && <span data-guide-tail={pos.tail.side} aria-hidden className={`absolute h-[18px] w-[18px] rotate-45 rounded-[3px] border-slate-300 bg-white ${TAIL[pos.tail.side]}`} style={pos.tail.side === "left" || pos.tail.side === "right" ? { top: pos.tail.at - 9 } : { left: pos.tail.at - 9 }} />}
          <header className="relative flex shrink-0 items-start gap-3 px-4 pt-3.5">
            <span data-guide-icon={kind} aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[#3d63d9] text-white"><Icon name={ICON[kind]} size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="m-0 text-[12px] font-semibold leading-[1.3] tabular-nums text-sky-700">Guide, card {at + 1} of {cards.length}</p>
              <h3 className="m-0 mt-0.5 text-[17px] font-bold leading-[1.25] tracking-[-0.012em] text-slate-900">{heading}</h3>
            </div>
            <button type="button" data-guide-close data-guide-skip onClick={() => onClose()} aria-label="Close the guide" title="Close the guide" className="focus-ring -mr-1.5 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 max-sm:h-11 max-sm:w-11"><Icon name="x" size={16} /></button>
          </header>
          <div aria-live="polite" data-guide-body className="desk-scroll scroll-hint min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2.5">
            {wait ? <Body text={`${wait.say}\nThe guide opens nothing for you. It goes on by itself when you have clicked.`} /> : (
              <>
                <Body text={c.x} />
                {c.k === "do" && (how?.job || done) && (
                  <div data-guide-note className="mt-3 rounded-lg border border-[#cdd9f6] bg-[#e9effd] px-3 py-2.5 text-[13.5px] leading-[1.5] text-[#16213f]">
                    <p className="m-0 flex items-center gap-1.5 text-[12px] font-semibold text-sky-800"><Icon name="info" size={14} />Note</p>
                    {how?.job && <p className="m-0 mt-1"><b className="font-semibold">Your job in this step: </b><Rich text={how.job} /></p>}
                    {done && <p className="m-0 mt-1"><b className="font-semibold">It is done when: </b><Rich text={done} /></p>}
                  </div>
                )}
                {reading !== null && !rich && <p className="m-0 mt-2 text-[13px] leading-[1.5] text-slate-600">Open it from the toolbar: Learn › Chapter reading › <span className="font-medium text-slate-900">{reading}</span></p>}
                {place && opened.includes(at) && <p className="m-0 mt-2 text-[13px] leading-[1.5] text-slate-600"><Rich text={`\`Next\` puts this window away. It is always in the toolbar: ${place.path}.`} /></p>}
                {c.k === "try" && how?.try && <TryIt t={how.try} done={tried} onDone={() => setTried(true)} />}
              </>
            )}
            {locked && <p data-guide-wait className="m-0 mt-2 text-[13px] font-medium leading-[1.5] text-amber-800">{waiting ? "Next is locked until you have opened it." : "Next is locked until your practice answer is right."}</p>}
          </div>
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-slate-200 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <div data-guide-dots className="flex items-center gap-[5px]">
                {cards.map((_, i) => <span key={i} role="img" aria-label={`Card ${i + 1}`} aria-current={i === at ? "step" : undefined} className={`h-1.5 shrink-0 rounded-full ${i === at ? "w-5 bg-[#3d63d9]" : i < at ? "w-1.5 bg-[#9db6f3]" : "w-1.5 bg-slate-300"}`} />)}
              </div>
              <span data-guide-count className="shrink-0 text-[12px] tabular-nums text-slate-500">{at + 1} / {cards.length}</span>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <button type="button" data-guide-back disabled={at === 0} onClick={() => go(at - 1)} className={ghost}><Icon name="arrowLeft" size={14} />Back</button>
              <button type="button" data-guide-next disabled={locked} onClick={() => (last ? onClose(!answered) : go(at + 1))} className="desk-btn desk-btn-primary focus-ring inline-flex items-center gap-1.5">{!last ? "Next" : answered ? "Close" : "Start the step"}<Icon name={last ? "check" : "arrowRight"} size={14} /></button>
            </div>
          </footer>
        </section>
      </Spotlight>
    </div>
  );
}
