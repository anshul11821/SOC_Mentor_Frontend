"use client";

import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import css from "./sections.module.css";
import { STAGED, useMedia } from "./use-media";

// The questions as a deck: pick one and its card comes to the front, the ones before it fly past. Every answer is in the
// page. Phones, reduced motion and no script get the plain list (children), with every answer open.

export function FaqDeck({ faqs, children }: { faqs: { q: string; a: string }[]; children: ReactNode }) {
  const deck = useMedia(STAGED);
  const [on, setOn] = useState(0);
  if (!deck) return children;

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = { ArrowDown: on + 1, ArrowUp: on - 1, Home: 0, End: faqs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const n = (to + faqs.length) % faqs.length;
    setOn(n);
    (e.currentTarget.children[n] as HTMLElement).focus();
  };

  return (
    <div className={css.faq}>
      <div role="tablist" aria-orientation="vertical" aria-label="Questions" onKeyDown={key}>
        {faqs.map((f, i) => (
          <button key={f.q} type="button" role="tab" id={`ask-${i}`} aria-controls={`answer-${i}`} aria-selected={i === on} tabIndex={i === on ? 0 : -1} onClick={() => setOn(i)} className={css.ask}>{f.q}</button>
        ))}
      </div>
      <div className={css.deck}>
        {faqs.map((f, i) => (
          <div key={f.q} role="tabpanel" id={`answer-${i}`} aria-labelledby={`ask-${i}`} inert={i !== on} data-at={i === on ? "front" : i < on ? "past" : "behind"} className={css.answer}
            style={{ "--n": Math.min(i - on, 5), zIndex: faqs.length - i } as CSSProperties}>
            <div><h3>{f.q}</h3><p>{f.a}</p></div>
          </div>
        ))}
        {/* blank cards, so the last question still has a deck behind it */}
        {[0, 1, 2, 3].map((k) => <div key={k} aria-hidden data-at="behind" className={css.answer} style={{ "--n": Math.min(faqs.length + k - on, 5), zIndex: -k } as CSSProperties} />)}
      </div>
    </div>
  );
}
