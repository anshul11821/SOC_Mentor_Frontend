"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { userKey } from "@/lib/use-query";
import { Spotlight } from "./spotlight";

/**
 * The desk's first-visit tour: three cards, once per account, each lighting the part of the desk it is about.
 *
 * It is never in the way: the dim takes no click (spotlight.tsx), Tab leaves the card, and opening a step ends it
 * for good, because a learner who has started working has no use for it. A card whose target is not on screen is
 * passed over, and the count says so. A learner who has already answered a step when it would start is not shown it.
 * `window.dispatchEvent(new Event("desk:tour"))` shows it again (with no step open), for a "Show the tour again" button.
 *
 * ponytail: "seen" is one localStorage key per account, so a new browser shows the tour again. Move it to the API if
 * that ever annoys anyone.
 */
interface Card { title: string; text: string; /** What it lights. None: a plain dim. */ sel?: string; /** What it brings into view, when that is not the whole lit part. */ see?: string }
const CARDS: Card[] = [
  { title: "This is your Working Desk", text: "Every task of SOC 100 and SOC 101 is done here. The sixteen weeks run across the top, with this week's tasks beside or below them; a task opens when every earlier required task of its tier is submitted. These cards lock nothing: you can click anything, at any time." },
  { title: "The task", sel: "main.desk-panel", see: 'section[aria-label="Steps"]', text: "Read the chapter, then answer the steps in order. The ? in a row is Step help, and the first time you open a step its guide starts by itself; Show me how runs it again. The toolbar at the foot holds your applications and the evidence in them: an amber dot marks where the step in hand reads from." },
  { title: "How your work is marked", sel: 'li:has(> [data-step="0"])', text: "Each step is checked when you press Check my answer, and your first answer is the one recorded. A task is 110 points, 100 in its steps and 10 for your reply to one message in Mail; you pass at 88. Where a step fails the task by itself, the task says which. Start with the reading." },
];

const seenKey = () => `soc:tour:desk:${userKey()}`;
const target = (c: Card) => (c.sel ? document.querySelector<HTMLElement>(c.sel) : null);
/** The card has something to show: it lights nothing, or what it lights is on screen. */
const shown = (c: Card) => !c.sel || !!target(c)?.getClientRects().length;
const calm = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

export function DeskIntro({ hold, answered }: { /** A step is open: the tour does not start, and one that is up ends. */ hold: boolean; /** The learner has answered a step already: there is nothing left to introduce. */ answered: boolean }) {
  // The cards of this run: fixed when it starts, so the count does not change under the reader.
  const [cards, setCards] = useState<Card[] | null>(null);
  const [at, setAt] = useState(0);
  const root = useRef<HTMLElement>(null);
  const begin = useCallback(() => { setAt(0); setCards(CARDS.filter(shown)); }, []);

  useEffect(() => {
    if (hold || cards) return;
    // Storage blocked reads as seen: a tour that cannot be marked done would come back on every visit.
    let seen = true;
    try {
      seen = !!localStorage.getItem(seenKey());
      if (!seen && answered) { localStorage.setItem(seenKey(), "1"); seen = true; }
    } catch { /* as above */ }
    if (seen) return;
    const id = setTimeout(begin, 700);
    return () => clearTimeout(id);
  }, [hold, cards, answered, begin]);
  // Asked for again, by name: whatever has been answered. Not over an open step.
  useEffect(() => {
    if (hold) return;
    window.addEventListener("desk:tour", begin);
    return () => window.removeEventListener("desk:tour", begin);
  }, [hold, begin]);

  const c = cards?.[at];
  // Each card's subject is brought to the middle of its scroller, clear of the card (at the foot, or at the top for a
  // subject at the foot), and the keyboard goes to the card.
  useEffect(() => {
    if (!c) return;
    if (c.see) document.querySelector(c.see)?.scrollIntoView({ block: "start", behavior: calm() });
    else target(c)?.scrollIntoView({ block: "center", behavior: calm() });
    root.current?.focus({ preventScroll: true });
  }, [c]);

  // A step opened under the tour: the learner is working, so the tour is over. Marked as seen, like its last button.
  if (hold && cards?.length) {
    try { localStorage.setItem(seenKey(), "1"); } catch { /* storage blocked */ }
    setCards([]);
  }

  if (!cards || !c) return null;
  const last = at === cards.length - 1;
  const finish = () => {
    try { localStorage.setItem(seenKey(), "1"); } catch { /* storage blocked: it was never going to start */ }
    setCards([]);
    // The tour walked down the page to light its cards: the learner starts where the task starts.
    document.querySelector("main.desk-panel")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  };
  // To the next card that still has something to show; past the last one the tour is over.
  const go = (d: 1 | -1) => {
    let i = at + d;
    while (cards[i] && !shown(cards[i])) i += d;
    if (i >= cards.length) finish(); else if (i >= 0) setAt(i);
  };
  return (
    <Spotlight name="data-tour" getEls={() => [target(c)]} dep={at} className="z-[80]">
      <section ref={root} role="dialog" aria-modal="false" aria-label={`Tour of the desk: ${c.title}`} tabIndex={-1} data-tour-card
        className={`pointer-events-auto absolute z-10 flex max-h-[60%] flex-col border-slate-300 bg-white shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)] outline-none max-sm:inset-x-0 max-sm:border-y sm:right-4 sm:w-[380px] sm:rounded-xl sm:border bottom-0 sm:bottom-20`}>
        <h2 className="m-0 shrink-0 px-4 pt-3 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{c.title}</h2>
        <p aria-live="polite" className="desk-scroll m-0 min-h-0 flex-1 overflow-y-auto px-4 pb-3 pt-1 text-[14px] leading-[1.55] text-slate-800 [text-wrap:pretty]">{c.text}</p>
        <footer className="flex shrink-0 items-center gap-2 border-t border-slate-200 px-4 py-2.5">
          <span className="mr-auto text-[12px] tabular-nums text-slate-500">Card {at + 1} of {cards.length}</span>
          <button type="button" disabled={at === 0} onClick={() => go(-1)} className="desk-btn desk-btn-secondary focus-ring">Back</button>
          <button type="button" data-tour-next onClick={() => go(1)} className="desk-btn desk-btn-primary focus-ring">{last ? "Start working" : "Next"}</button>
        </footer>
      </section>
    </Spotlight>
  );
}
