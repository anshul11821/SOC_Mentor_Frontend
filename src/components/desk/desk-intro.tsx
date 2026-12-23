"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { userKey } from "@/lib/use-query";
import { Spotlight } from "./spotlight";

/**
 * The desk's first-visit tour (docs/desk-parity/SPEC.md S35; GRC Mentor's desk-intro): eight cards, once per account,
 * each lighting the part of the desk it is about. It says the things a first-time learner otherwise has to guess:
 * what the dot means, what a key result is, what the ? does, when the message comes, and that the first answer is final.
 *
 * No Skip and no close, as GRC's: it is read once, to the end. It is read, not worked: the lit part takes no click,
 * Tab stays in the card, and the cards say "You will click", so nothing can be opened under the dim.
 * A card whose target is not on screen (the week panel on a phone) is passed over, and the count says seven; one whose
 * target has gone since the tour started is passed over when it is reached.
 * It waits while a step is open (`hold`), so a link straight into a step is not covered. A learner who has already
 * answered a step when it would start (they came in by the dashboard's Start) has no use for it: it is marked seen.
 * `window.dispatchEvent(new Event("desk:tour"))` shows it again (with no step open), for a "Show the tour again" button.
 *
 * ponytail: "seen" is one localStorage key per account, so a new browser shows the tour again. Move it to the API if
 * that ever annoys anyone.
 */
interface Card { title: string; text: string; /** What it lights. None: a plain dim. */ sel?: string; /** What it brings into view, when that is not the whole lit part. */ see?: string; /** The card sits at the top: its target is at the foot of the desk. */ high?: boolean }
const CARDS: Card[] = [
  { title: "This is your Working Desk", text: "Every task of SOC 100 and SOC 101 is done here: 23 tasks, then a capstone and the L1 triage exam, over 16 weeks. This guide shows you round once, so read each card before you click Next. You can stop after any step and come back: an answer is saved when you check it." },
  { title: "The sixteen weeks", sel: 'nav[aria-label="Weeks"]', text: "Weeks 1 to 4 are SOC 100 and weeks 5 to 16 are SOC 101. Each week is planned from the day you joined, and the small dot marks the week today falls in. Dates lock nothing. You will click a week to read its overview." },
  { title: "This week's tasks", sel: 'aside[aria-label="This week"]', text: "The week's tasks, in the order to do them. A task opens when you have submitted the one before it. You will click a task to open it." },
  { title: "The task", sel: "main.desk-panel", see: 'section[aria-label="Steps"]', text: "The tinted line is the objective: what the task is for. Under it are the steps, one line each: what you do, the kind of answer, the key result it serves and where its facts are. A key result is something the task has to produce, and each step serves one. You will click a row to open it." },
  { title: "Step help on every step", sel: "[data-help]", text: "The ? in a step's row gives what to do, why it matters at work, and hints. A hint never gives the answer and costs no points. Inside a step, Show me how walks you through it and Read first names where its facts are." },
  { title: "Your tools", sel: 'nav[aria-label="Desk tools"]', high: true, text: "What an analyst keeps open: the alert queue, the logs, intel, the client's file, the case and your reading. A tool unlocks the first time a step needs it and stays unlocked. Follow the amber dot: it marks where the step in hand reads from." },
  { title: "How your work is marked", sel: 'footer[aria-label="Submit"]', high: true, text: "Each step is checked the moment you press Check my answer, against an answer key. A written answer may be marked by an AI model, and its mark says so. No person marks anything. Your first answer is the one recorded, so read before you answer. A task is 110 points: 100 in its steps and 10 for one Inbox message that arrives part way through. You pass at 88. A few tasks also have one step that fails the task alone if you answer it wrong: the task says so beside its pass mark." },
  { title: "Start with the reading", sel: 'li:has(> [data-step="0"])', text: "Every task starts with its chapter. It carries no points. Read it, then start step 1." },
];

const seenKey = () => `soc:tour:desk:${userKey()}`;
const target = (c: Card) => (c.sel ? document.querySelector<HTMLElement>(c.sel) : null);
/** The card has something to show: it lights nothing, or what it lights is on screen. */
const shown = (c: Card) => !c.sel || !!target(c)?.getClientRects().length;
const calm = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

export function DeskIntro({ hold, answered }: { /** A step is open: the tour waits for it to close. */ hold: boolean; /** The learner has answered a step already: there is nothing left to introduce. */ answered: boolean }) {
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

  // Tab stays in the card: the page behind is shown, not used, and the tour has no close to come back from. Heard on
  // the document, because a click on the dim leaves the focus on the page, outside the card.
  useEffect(() => {
    if (!c) return;
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !root.current) return;
      const bs = [...root.current.querySelectorAll<HTMLElement>("button:not(:disabled)")];
      e.preventDefault();
      bs[(bs.indexOf(document.activeElement as HTMLElement) + (e.shiftKey ? -1 : 1) + bs.length) % bs.length]?.focus();
    };
    document.addEventListener("keydown", trap, true);
    return () => document.removeEventListener("keydown", trap, true);
  }, [c]);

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
    <Spotlight name="data-tour" sealed getEls={() => [target(c)]} dep={at} className="z-[80]">
      <section ref={root} role="dialog" aria-modal="true" aria-label={`Tour of the desk: ${c.title}`} tabIndex={-1} data-tour-card
        className={`pointer-events-auto absolute z-10 flex max-h-[60%] flex-col border-slate-300 bg-white shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)] outline-none max-sm:inset-x-0 max-sm:border-y sm:right-4 sm:w-[380px] sm:rounded-xl sm:border ${c.high ? "top-0 sm:top-16" : "bottom-0 sm:bottom-20"}`}>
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
