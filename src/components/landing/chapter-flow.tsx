"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import css from "./sections.module.css";
import { ROWS } from "./task-rows";
import { STAGED, useMedia } from "./use-media";

// "Every chapter runs the same way", drawn as one object. Eight sheets are the chapter's reading (its cover and its seven
// real section headings), turn over into steps 1 to 8 of its task, and turn again to show how a result looks. The words
// are in the list beside it, so the sheets are aria-hidden. On phones, with reduced motion and without script the page
// shows the plain list (children) instead.

const RESULT = ["Right", "Right", "Missed", "Right", "Wrong", "Right", "Right", "Right"]; // a shape, not anybody's marks
const SAYS: Record<string, string> = { Right: "", Wrong: "with what the key expected", Missed: "with what you left out" };
const CAPTION = [
  "The reading of The First Ninety Seconds: its seven parts, in order.",
  "The same chapter's task: steps 1 to 8 of its 10.",
  "The shape of a result. Not a real one.",
];

export function ChapterFlow({ steps, reading, children }: { steps: [string, string][]; reading: string[]; children: ReactNode }) {
  return useMedia(STAGED) ? <Flow steps={steps} sheets={[["The First Ninety Seconds", "Chapter"], ...reading.map((h, i) => [h, `Part ${i + 1}`])]} /> : children;
}

function Flow({ steps, sheets }: { steps: [string, string][]; sheets: string[][] }) {
  const list = useRef<HTMLOListElement>(null);
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const marks = [...list.current!.children];
    const passed = new Set<Element>(); // counted from the moment a step passes the middle of the screen, as in triage-story.tsx
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) passed[e.isIntersecting ? "add" : "delete"](e.target);
      setStage(Math.max(0, passed.size - 1));
    }, { rootMargin: "1000000px 0px -50% 0px" });
    marks.forEach((m) => io.observe(m));
    return () => io.disconnect();
  }, []);

  return (
    <div className={css.flow}>
      <ol ref={list}>
        {steps.map(([title, body], i) => (
          <li key={title} className={css.flowStep} data-on={stage === i}>
            <span aria-hidden className={css.flowNum}>{i + 1}</span>
            <h3 className={css.flowTitle}>{title}</h3>
            <p className={css.flowBody}>{body}</p>
          </li>
        ))}
      </ol>
      <div className={css.flowStage}>
        <div aria-hidden className={css.flowScene}>
          <div className={css.flowTurn} data-stage={stage}>
            {sheets.map(([name, tag], i) => (
              <div key={name} className={css.sheet3} style={{ "--i": i, "--c": (i % 2) - 0.5, "--r": Math.floor(i / 2) - 1.5 } as CSSProperties}>
                <div className={`${css.side} ${css.read} ${i === 0 ? css.cover : ""}`}><span>{tag}</span><b>{name}</b><i /><i /><i /></div>
                <div className={`${css.side} ${css.work}`}><span>Step {ROWS[i][0]}<em>{ROWS[i][2]} points</em></span><b>{ROWS[i][1]}</b><i /><i /></div>
                <div className={`${css.side} ${css.done}`} data-result={RESULT[i]}>
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {RESULT[i] === "Right" ? <path d="M3 8.5l3.2 3.2L13 5" /> : <path d="M4 4l8 8M12 4l-8 8" />}
                  </svg>
                  <b>{RESULT[i]}</b><small>{SAYS[RESULT[i]]}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className={css.flowNote}>{CAPTION[stage]}</p>
      </div>
    </div>
  );
}
