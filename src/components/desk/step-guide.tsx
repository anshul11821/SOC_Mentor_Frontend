"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icon";
import { VERDICTS, type Chapter, type HowTry, type Step, type Verdict } from "@/lib/soc";
import { placeOf, type SourceKey } from "@/lib/desk-tools";
import { useDeskUi } from "./desk-context";
import { GlossText } from "./gloss";
import { EvidencePane, blockTitle } from "./lab-step";
import { GLIDE, Spotlight, cutOut, glider, type Glider } from "./spotlight";

/*
 * "Show me how", to GRC Mentor's method (its guided-tour.tsx and step-guides.ts; docs/desk-parity/GUIDE_PATTERN.md):
 *   what you will do -> where the facts are, opened by the learner -> one worked example -> one practice item the
 *   learner answers (Next opens only when it is right) -> the step itself -> Finish here -> Replay any time.
 * The cards are the step's own `how.cards` (docs/TASKS.md section 7); the practice item is `how.try`. The last two
 * cards are the same on every step and are written here.
 *
 * The guide opens nothing. A card about a place that is not showing first lights the one thing to click (an evidence
 * tab, a toolbar cell and then its row, Read first, the phone's Evidence switch), locks Next and says why; when the
 * learner has clicked, it goes on by itself. Everything else is dimmed; the dim takes no click of its own (spotlight.tsx), so the evidence stays usable. A pointer marks the field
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
 * It moves as one thing (28 Dec 2026). The card comes out of the "Show me how" button and goes back into it. Next takes
 * the card in hand off the pile and the one behind it comes up, while the light, the card and the pointer travel together
 * to the next part of the step (spotlight.tsx, `glider`); Back is the same the other way. A card that was waiting for the
 * learner nods when it gets what it asked for. The section is the card's final place and is never transformed: it is what
 * is measured, here and by the light. Everything that moves is inside it, and has no transform left once it is still.
 *
 * ponytail: everything the guide waits for is read from the page (which tab shows, which window is open), not passed
 * in: the toolbar and the windows belong to other files. The dim stops the pointer, not the Tab key. A window left
 * open from before can sit over a lit part of the step; the learner closes it.
 */

/** A step has a walkthrough when it has a card to walk: the `check` card is never one (it is on the step for good). */
export const hasGuide = (s: Step) => (s.how?.cards ?? []).some((c) => c.k !== "check");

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
/** What a card says comes in line by line, 20ms apart, all of it inside the glide and legible in the first half of it. */
const rise = (i: number) => ({ className: "desk-rise", style: { transitionDuration: "130ms, 220ms", transitionDelay: `${Math.min(i, 3) * 20}ms` } });
/** A card's text: each line is one point. One line is a paragraph, which is how a card written before the points still reads. */
function Body({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return <p {...rise(1)} className={`desk-rise ${para}`}><Rich text={text} /></p>;
  return (
    <ul data-guide-points className="m-0 grid list-none gap-1.5 p-0">
      {lines.map((l, i) => <li key={i} {...rise(i + 1)} className={`desk-rise ${para} relative pl-4 before:absolute before:left-0.5 before:top-[0.62em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-[#3d63d9]`}><Rich text={l} /></li>)}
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

const cardBase = "pointer-events-auto absolute z-10 flex flex-col outline-none max-[980px]:w-full";
const sheet = "border-slate-300 bg-white max-[980px]:border-y min-[981px]:rounded-xl min-[981px]:border";
/** The card out of its button, and the light on the form's first field after the last card (ms). */
const OPENING = 400, HANDOVER = 800;
type Side = "left" | "right" | "top" | "bottom";
interface Place { left: number; top: number; /** The tail: the edge of the card it is on, and how far along that edge. */ tail: { side: Side; at: number } | null; /** Which of the places round the target it is (a change of place is travelled), and whether it is only following a scroll. */ spot: number; follow: boolean }
const ghost = "focus-ring inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13.5px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-600 max-sm:h-11";

/** The card's icon, as a tile with a thickness. Each new `id` turns it over, to a face that already has the next icon. */
function Tile({ id, icon, right, back }: { id: string; icon: IconName; right: boolean; back: boolean }) {
  const now = { icon, right };
  const [t, setT] = useState({ id, turn: 0, faces: [now, now] });
  if (t.id !== id) { const turn = t.turn + (back ? -1 : 1); setT({ id, turn, faces: turn % 2 ? [t.faces[0], now] : [now, t.faces[1]] }); }
  return (
    <span aria-hidden className="shrink-0 [perspective:260px]">
      <span className="guide-tile block" style={{ transform: `rotateX(9deg) rotateY(${t.turn * 180 - 20}deg)`, ["--tile-side" as string]: right ? "#065f46" : "#223b87" }}>
        {[-3, -1, 1, 3].map((z) => <i key={z} style={{ transform: `translateZ(${z}px)` }} />)}
        {t.faces.map((f, i) => <span key={i} data-off={(t.turn % 2 ? 1 : 0) === i ? undefined : ""} className={f.right ? "bg-emerald-600" : "bg-[#3d63d9]"} style={{ transform: i ? "rotateY(180deg) translateZ(4px)" : "translateZ(4px)" }}><Icon name={f.icon} size={18} /></span>)}
      </span>
    </span>
  );
}

/** A still picture of part of the guide, to be seen leaving: nothing in it can be found, read out or pressed. */
function picture(el: HTMLElement) {
  const copy = el.cloneNode(true) as HTMLElement;
  copy.classList.add("guide-picture");
  for (const e of [copy, ...copy.querySelectorAll<HTMLElement>("*")]) for (const n of e.getAttributeNames()) if (n === "id" || (n.startsWith("data-") && n !== "data-off")) e.removeAttribute(n);
  copy.inert = true; copy.ariaHidden = "true";
  return copy;
}
/**
 * The guide put away: the card goes into `to` and the light goes out. It is a picture of the guide that does this. The
 * guide itself is gone at once, so the keyboard, Escape and the step never wait for it.
 */
function putAway(all: HTMLElement, card: HTMLElement, to: () => HTMLElement | null, dim: boolean) {
  const host = all.cloneNode(false) as HTMLElement, a = card.getBoundingClientRect(), scroll = card.querySelector("[data-guide-body]")?.scrollTop ?? 0;
  const pic = picture(dim ? all : card), leaf = pic.querySelector<HTMLElement>(".guide-rig"), body = pic.querySelector<HTMLElement>(".guide-body");
  host.className += " guide-picture"; host.inert = true; host.ariaHidden = "true"; host.append(...(dim ? pic.childNodes : [pic]));
  // After the guide has left the page and before the next frame is drawn.
  requestAnimationFrame(() => {
    const t = to();
    if (card.isConnected || !shown(t) || !leaf) return;
    document.body.append(host);
    if (body) body.scrollTop = scroll;
    const b = t.getBoundingClientRect(), z = zoom(), easing = "cubic-bezier(0.23, 1, 0.32, 1)";
    const x = (b.left + b.width / 2 - a.left - a.width / 2) / z, y = (b.top + b.height / 2 - a.top - a.height / 2) / z;
    // The dim, the light and the pointer go out at once; the card is seen most of the way.
    const section = leaf.parentElement;
    for (const e of section?.parentElement?.children ?? []) e.animate({ opacity: e === section ? [1, 1, 0] : [1, 0] }, { duration: 240, easing: e === section ? "linear" : easing, fill: "forwards" });
    if (calm() === "smooth") leaf.animate({ transform: [leaf.style.transform || "translate(0px, 0px) perspective(1200px) rotateX(0deg) rotateY(0deg) scale(1)", `translate(${x}px, ${y}px) perspective(1200px) rotateX(-38deg) rotateY(30deg) scale(0.2)`] }, { duration: 260, easing, fill: "forwards" });
    setTimeout(() => host.remove(), 260);
  });
}

export function StepGuide({ ch, step: s, answered, onClose }: {
  ch: Chapter; step: Step; answered: boolean;
  /** `start`: the last card's "Start the step". */
  onClose: (start?: boolean) => void;
}) {
  // The last card has handed over: the card is gone, the light goes to the form's first field, and then it goes too.
  const [handed, setHanded] = useState(false);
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
  const [{ at, back }, setCard] = useState({ at: 0, back: false });
  // The practice item has been got right; and the cards whose place the learner has opened (kept, so closing it again does not lock the card).
  const [tried, setTried] = useState(false);
  const [opened, setOpened] = useState<number[]>([]);
  const all = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const rig = useRef<HTMLDivElement>(null), leaf = useRef<HTMLDivElement>(null), off = useRef<HTMLDivElement>(null), under = useRef<HTMLDivElement>(null);
  const c = cards[Math.min(at, cards.length - 1)];
  const last = at >= cards.length - 1;

  const on = c.k === "where" ? c.on ?? "" : "";
  const block = on.startsWith("data:") ? +on.slice(5) : null;
  const reading = on.startsWith("reading:") ? on.slice(8) : null;
  const tool = on.startsWith("tool:") ? placeOf(on.slice(5) as SourceKey) : null;
  const title = block !== null && s.data?.[block] ? blockTitle(s.data[block]) : "";
  // The window a card's place opens in, and the key that closes it again (desk-context.tsx).
  const place = rich && reading !== null ? { win: ch.title, key: "read", cell: "learn", row: "Chapter reading", path: "`Runbooks`, then `Chapter reading`" }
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
    // A charted block opens on its chart; a card that points at a row, a line or a column needs the rows themselves.
    const rows = block !== null && /\b(rows?|columns?|lines?)\b/i.test(c.x) ? inStep(`[data-guide="data:${block}"]`)?.querySelector<HTMLElement>('[data-ev-view="raw"][aria-pressed="false"]') ?? null : null;
    if (shown(rows)) return { el: rows, say: `Click \`${rows.textContent}\` above the chart, to see the rows.` };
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

  /** Where the form starts: its first box, or the whole of its first question when that is a choice (never one option). */
  const field = () => { const f = inStep('[data-guide="you"]')?.querySelector<HTMLElement>("input, textarea, select"); return f?.matches("[type=radio], [type=checkbox]") ? f.closest("fieldset") : f ?? null; };
  const lit = () => { if (handed) return [field()]; const n = need(); return n ? [n.el] : c.k === "you" ? [target(), inStep('[data-guide="foot"]')] : [target()]; };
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

  // The keyboard goes to the card, and back to the button that opened it, as the card does. After the last card both
  // have gone to the form instead (step-modal.tsx).
  useLayoutEffect(() => {
    const a = all.current;
    return () => { const card = a?.querySelector<HTMLElement>("[data-step-guide]"); if (a && card) putAway(a, card, () => inStep("[data-guide-open]"), true); };
  }, []);
  const over = useRef(false);
  useEffect(() => () => { if (!over.current) inStep("[data-guide-open]")?.focus({ preventScroll: true }); }, []);

  // Escape closes the card before the step: heard on the way down, ahead of the step's own listener, and marked
  // handled as float-window.tsx does. An open window, toolbar menu or glossary definition keeps its turn.
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!handed) return;
    const id = setTimeout(() => close.current(), HANDOVER);
    return () => clearTimeout(id);
  }, [handed]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || over.current || q('.float-win, [data-desk-dock] [aria-expanded="true"], [data-gloss][aria-expanded="true"]')) return;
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
    const put = (follow: boolean) => {
      const el = root.current;
      if (!el) return;
      // Measured pixels are real ones; the page is drawn with CSS zoom, so they are divided by it to become a style.
      const z = zoom(), vw = window.innerWidth, vh = window.innerHeight, { width: w, height: h } = el.getBoundingClientRect();
      const rs = lit().filter(shown).map((e) => e.getBoundingClientRect());
      const b = rs.length ? { left: Math.min(...rs.map((r) => r.left)), top: Math.min(...rs.map((r) => r.top)), right: Math.max(...rs.map((r) => r.right)), bottom: Math.max(...rs.map((r) => r.bottom)) } : null;
      const phone = narrow(), m = (phone ? 0 : 16) * z, gap = 18 * z, head = 60 * z, foot = (phone ? (matchMedia("(max-width: 767px)").matches ? 56 : 76) : 84) * z;
      const cx = (x: number) => Math.max(m, Math.min(x, vw - m - w)), cy = (y: number) => Math.max(head, Math.min(y, Math.max(head, vh - foot - h)));
      let best: [number, number] = [(vw - w) / 2, cy((vh - foot - h) / 2)], tail: Place["tail"] = null, spot = -1;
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
        spot = cost.indexOf(Math.min(...cost)); best = spots[spot];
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
      const next: Place = { left: Math.round(best[0] / z), top: Math.round(best[1] / z), tail, spot, follow };
      setPos((old) => (old && old.left === next.left && old.top === next.top && old.tail?.side === tail?.side && old.tail?.at === tail?.at ? old : next));
    };
    put(false);
    const id = setInterval(() => put(false), 250), stay = () => put(true);
    window.addEventListener("resize", stay);
    document.addEventListener("scroll", stay, true);
    return () => { clearInterval(id); window.removeEventListener("resize", stay); document.removeEventListener("scroll", stay, true); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- per card and per state of it
  }, [at, waiting, tried]);

  // The card on its way: left, top, how small it is (out of the button), its two turns, how far down the pile it still is,
  // and how much of the card before it is still to be seen.
  const card = useRef<Glider | null>(null);
  useLayoutEffect(() => {
    const g = card.current = glider(([x, y, small, rx, ry, down, gone], to, still) => {
      if (!rig.current || !leaf.current || !under.current || !off.current) return;
      const up = under.current.dataset.up ? -1 : 1, turn = (k: number) => `perspective(1200px) rotateX(${rx * k}deg) rotateY(${ry * k}deg)`;
      rig.current.style.transform = still ? "" : `translate(${x - to[0]}px, ${y - to[1]}px) scale(${1 - small})`;
      rig.current.style.opacity = still ? "" : String(Math.min(1, (0.8 - small) * 8));
      leaf.current.style.transform = still ? "" : `${turn(1)} translateY(${down * 7 * up}px) scale(${1 - down * 0.03})`;
      // The pile turns half as far, so the card in hand lifts off it.
      [...under.current.children].forEach((e, i) => { const d = Math.max(0, i + 1 + down); Object.assign((e as HTMLElement).style, { transform: `${still ? "" : turn(0.5)} translateY(${d * 7 * up}px) scaleX(${1 - d * 0.03})`, opacity: String(Math.max(0, Math.min(1, 3 - d))) }); });
      // The card taken off turns over like a page. On a phone it is as wide as the screen, so it slides off the side.
      const side = off.current.dataset.back ? 1 : -1, away = side * (1 - gone);
      if (still) off.current.replaceChildren();
      Object.assign(off.current.style, { transform: still ? "" : narrow() ? `translateX(${away * 100}%) rotate(${away * 3}deg)` : `perspective(1200px) translateX(${away * 60}px) rotateY(${away * 88}deg)`, transformOrigin: side < 0 ? "0 50%" : "100% 50%", opacity: String(Math.min(1, gone * 5)) });
    });
    return () => g.stop();
  }, []);
  const was = useRef<{ at: number; waiting: boolean; tried: boolean; spot: number } | null>(null);
  useLayoutEffect(() => {
    const g = card.current, w = was.current, el = root.current;
    if (!pos || !g || !el) return;
    const to = [pos.left, pos.top, 0, 0, 0, 0, 0], swing = narrow() ? 5 : 15;
    if (!w) {
      const b = inStep("[data-guide-open]")?.getBoundingClientRect(), z = zoom();
      g.to(to, OPENING, { from: () => [b ? (b.left + b.width / 2) / z - el.offsetWidth / 2 : pos.left, b ? (b.top + b.height / 2) / z - el.offsetHeight / 2 : pos.top + 24, 0.8, -50, narrow() ? 14 : 38, 0, 0] });
    } else if (w.at !== at) {
      g.to(to, GLIDE, { kick: [0, 0, 0, 0, back ? -swing : swing], from: (n) => [n[0], n[1], n[2], n[3], n[4], back ? -1 : 1, off.current?.childElementCount ? 1 : n[6]] });
    } else if ((w.waiting && !waiting) || (!w.tried && tried)) g.to(to, GLIDE, { kick: [0, 0, 0, narrow() ? -6 : -12] });
    else g.to(to, pos.follow && w.spot === pos.spot ? 0 : GLIDE);
    was.current = { at, waiting, tried, spot: pos.spot };
  }, [pos, at, back, waiting, tried]);

  // Once the card has its place (until then it is hidden, and a hidden thing takes no focus).
  const placed = !!pos;
  useEffect(() => { if (placed) root.current?.focus({ preventScroll: true }); }, [placed]);

  /** To another card. A window the learner opened for this one is put away, so it cannot sit over the next card's subject. */
  const go = (i: number) => {
    if (place && opened.includes(at)) closeWin(place.key);
    // The card in hand is seen leaving, unless the one before it still is: pressed quickly, the cards only move on.
    if (off.current && leaf.current && root.current && !card.current?.moving() && calm() === "smooth") {
      const old = picture(leaf.current);
      Object.assign(old.style, { width: `${root.current.offsetWidth}px`, height: `${root.current.offsetHeight}px` });
      off.current.replaceChildren(old);
      off.current.dataset.back = i < at ? "1" : "";
    }
    setCard({ at: i, back: i < at });
  };
  /** The last card's button: the card goes into the form's first field, and so does the keyboard. */
  const start = () => {
    over.current = true;
    setHanded(true);
    onClose(true);
    // After `onClose`, so the form has been scrolled to its place by the time the card looks for the field.
    if (all.current && root.current) putAway(all.current, root.current, field, false);
  };

  const kind = waiting ? "open" : c.k;
  const heading = waiting ? "Open it yourself" : TITLE[c.k];
  const done = s.o?.replace(/^done when:\s*/i, "").replace(/^./, (ch0) => ch0.toUpperCase());
  const left = cards.length - 1 - at, move = `${at}-${wait?.say ?? ""}-${pos?.spot}-${handed}`;
  const TAIL: Record<Side, string> = { left: "-left-[9px] border-b border-l", right: "-right-[9px] border-r border-t", top: "-top-[9px] border-l border-t", bottom: "-bottom-[9px] border-b border-r" };
  return (
    <div ref={all} className="pointer-events-none fixed inset-0 z-[75]">
      <Spotlight name="data-guide-scrim" getEls={lit} avoid={() => root.current} point={handed || c.k === "example" || c.k === "try" ? undefined : point} move={move} breathe={waiting && !handed} dep={`${move}-${answered}-${pos?.left}-${pos?.top}`} className={handed ? "guide-out" : ""}>
        {!handed && <section ref={root} tabIndex={-1} data-step-guide data-card={kind} data-at={at + 1} data-total={cards.length} aria-label={`Show me how, step ${s.n}: ${heading}`} style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: "hidden" }}
          className={`${cardBase} ${c.k === "try" ? "max-h-[78%] min-[981px]:w-[520px]" : "max-h-[64%] max-[980px]:max-h-[58%] min-[981px]:w-[400px]"}`}>
          <div ref={rig} className="guide-rig relative flex min-h-0 flex-col">
          {/* The cards still to come: two edges, then one, then none. On the side away from what the card points at. */}
          <div ref={under} aria-hidden data-up={pos?.tail?.side === "bottom" ? "1" : ""} className="pointer-events-none absolute inset-0">
            {[1, 2].map((i) => <div key={i} className={`${sheet} absolute inset-0 ${i > left ? "invisible" : ""}`} style={{ zIndex: -i }} />)}
          </div>
          <div ref={leaf} className={`${sheet} relative flex min-h-0 flex-col shadow-[0_12px_32px_-12px_rgba(20,31,66,0.28)]`}>
          {pos?.tail && <span key={move} data-guide-tail={pos.tail.side} aria-hidden className={`desk-fade absolute h-[18px] w-[18px] rotate-45 rounded-[3px] border-slate-300 bg-white ${TAIL[pos.tail.side]}`} style={pos.tail.side === "left" || pos.tail.side === "right" ? { top: pos.tail.at - 9 } : { left: pos.tail.at - 9 }} />}
          <header className="relative flex shrink-0 items-start gap-3 px-4 pt-3.5">
            <span data-guide-icon={kind} className="contents"><Tile id={`${at}-${kind}-${c.k === "try" && tried}`} icon={c.k === "try" && tried ? "check" : ICON[kind]} right={c.k === "try" && tried} back={back} /></span>
            <div className="min-w-0 flex-1">
              <p className="m-0 text-[12px] font-semibold leading-[1.3] tabular-nums text-sky-700">Guide, card {at + 1} of {cards.length}</p>
              <h3 key={`${at}-${kind}`} {...rise(0)} className="desk-rise m-0 mt-0.5 text-[17px] font-bold leading-[1.25] tracking-[-0.012em] text-slate-900">{heading}</h3>
            </div>
            <button type="button" data-guide-close data-guide-skip onClick={() => onClose()} aria-label="Close the guide" title="Close the guide" className="focus-ring -mr-1.5 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 max-sm:h-11 max-sm:w-11"><Icon name="x" size={16} /></button>
          </header>
          <div aria-live="polite" data-guide-body className="guide-body desk-scroll scroll-hint min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2.5">
            {wait ? <Body text={`${wait.say}\nThe guide opens nothing for you. It goes on by itself when you have clicked.`} /> : (
              <Fragment key={at}>
                <Body text={c.x} />
                {c.k === "do" && (how?.job || done) && (
                  <div data-guide-note {...rise(3)} className="desk-rise mt-3 rounded-lg border border-[#cdd9f6] bg-[#e9effd] px-3 py-2.5 text-[13.5px] leading-[1.5] text-[#16213f]">
                    <p className="m-0 flex items-center gap-1.5 text-[12px] font-semibold text-sky-800"><Icon name="info" size={14} />Note</p>
                    {how?.job && <p className="m-0 mt-1"><b className="font-semibold">Your job in this step: </b><Rich text={how.job} /></p>}
                    {done && <p className="m-0 mt-1"><b className="font-semibold">It is done when: </b><Rich text={done} /></p>}
                  </div>
                )}
                {reading !== null && !rich && <p className="m-0 mt-2 text-[13px] leading-[1.5] text-slate-600">Open it from the toolbar: Runbooks › Chapter reading › <span className="font-medium text-slate-900">{reading}</span></p>}
                {place && opened.includes(at) && <p className="m-0 mt-2 text-[13px] leading-[1.5] text-slate-600"><Rich text={`\`Next\` puts this window away. It is always in the toolbar: ${place.path}.`} /></p>}
                {c.k === "try" && how?.try && <TryIt t={how.try} done={tried} onDone={() => setTried(true)} />}
              </Fragment>
            )}
            {locked && <p key={move} data-guide-wait {...rise(3)} className="desk-rise m-0 mt-2 text-[13px] font-medium leading-[1.5] text-amber-800">{waiting ? "Next is locked until you have opened it." : "Next is locked until your practice answer is right."}</p>}
          </div>
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-slate-200 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              {/* Each dot is as long as the lit one and cut short; as the lit place moves on, one is drawn in and the next drawn out. */}
              <div data-guide-dots className="flex items-center pr-[9px]">
                {cards.map((_, i) => <span key={i} role="img" aria-label={`Card ${i + 1}`} aria-current={i === at ? "step" : undefined} style={{ clipPath: `inset(0 ${i === at ? 0 : 14}px 0 0 round 3px)`, transform: i > at ? "translateX(14px)" : "none" }} className={`-mr-[9px] h-1.5 w-5 shrink-0 transition-[clip-path,transform] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none ${i === at ? "bg-[#3d63d9]" : i < at ? "bg-[#9db6f3]" : "bg-slate-300"}`} />)}
              </div>
              <span data-guide-count className="shrink-0 text-[12px] tabular-nums text-slate-500">{at + 1} / {cards.length}</span>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <button type="button" data-guide-back disabled={at === 0} onClick={() => go(at - 1)} className={ghost}><Icon name="arrowLeft" size={14} />Back</button>
              <button type="button" data-guide-next disabled={locked} onClick={() => (!last ? go(at + 1) : answered ? onClose() : start())} className={`desk-btn desk-btn-primary focus-ring relative inline-flex items-center gap-1.5 ${(c.k === "try" && tried) || opened.includes(at) ? "guide-alive" : ""}`}>{!last ? "Next" : answered ? "Close" : "Start the step"}<Icon name={last ? "check" : "arrowRight"} size={14} /></button>
            </div>
          </footer>
          </div>
          <div ref={off} aria-hidden className="pointer-events-none absolute left-0 top-0" />
          </div>
        </section>}
      </Spotlight>
    </div>
  );
}
