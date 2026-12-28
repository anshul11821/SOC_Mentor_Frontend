"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { userKey } from "@/lib/use-query";
import type { Chapter, Step } from "@/lib/soc";
import { doneWhen } from "@/lib/desk";
import { placeOf, toolOf } from "@/lib/desk-tools";
import { GlossText } from "./gloss";
import { blockTitle } from "./lab-step";

/*
 * Help on a step (GRC Mentor's StepHelp, step-hints, read-first and step-text): what to do, why, and two hints taken
 * one at a time, in a window; and Read first, the step's own list of where its facts are, drawn on the step itself.
 * Everything here is the chapter's own `o`, `help` and `src`; a step that has none of them has no Help control at all. None of it holds an answer (docs/TASKS.md: a test enforces that).
 * The walkthrough of a step, "Show me how", is step-guide.tsx; its "At work" line is shown here, under Why.
 */

export const hasHelp = (s: Step) => !!(s.o || s.help?.why || s.how?.work || s.help?.h1 || s.help?.h3 || s.src?.length);

const VERBS =
  "add|answer|apply|build|check|choose|cite|classify|close|compare|confirm|count|decide|describe|draft|enter|escalate|explain|fill|find|give|group|identify|judge|list|look|map|mark|match|name|note|open|pick|propose|quote|rank|read|recommend|record|review|run|say|scope|select|sort|state|summarise|tick|trace|use|work|write";
const ACTION = new RegExp(`^(?:(?:${VERBS})\\b|(?:for each|for every|in|with|before|then|if|once|when|after)\\b[^.]*?,\\s*(?:then\\s+)?(?:${VERBS})\\b|then\\s+(?:${VERBS})\\b)`, "i");
/** Sentences, kept whole across "e.g." and "i.e.". */
const sentences = (text: string) => {
  const out: string[] = [];
  for (const part of text.split(/(?<=[.!?]["”’]?)\s+(?=[A-Z0-9"“(])/)) {
    if (out.length && /\b(e\.g|i\.e)\.$/i.test(out[out.length - 1])) out[out.length - 1] += ` ${part}`;
    else out.push(part);
  }
  return out.map((s) => s.trim()).filter(Boolean);
};

/** A step's instruction: the actions numbered and dark, the context quiet between them. */
function StepText({ text }: { text: string }) {
  const lines = useMemo(() => {
    const ls = sentences(text).map((s) => ({ s, act: ACTION.test(s) }));
    // Every step reads as a list: one with no verb-led sentence still leads with its first.
    if (ls.length && !ls.some((l) => l.act)) ls[0].act = true;
    return ls;
  }, [text]);
  const acts = lines.filter((l) => l.act).length;
  let n = 0;
  return (
    <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
      {lines.map(({ s, act }, i) => act ? (
        <li key={i} className="flex gap-2.5 text-[14px] leading-[1.6] text-slate-900">
          {acts > 1
            ? <span className="w-[14px] shrink-0 font-mono text-[12px] font-medium tabular-nums leading-[1.87] text-sky-700">{++n}</span>
            : <span aria-hidden className="ml-1 mr-1 mt-[9px] h-[5px] w-[5px] shrink-0 rounded-full bg-sky-700" />}
          <span className="min-w-0"><GlossText text={s} /></span>
        </li>
      ) : (
        <li key={i} className="pl-6 text-[14px] leading-[1.55] text-slate-600"><GlossText text={s} /></li>
      ))}
    </ol>
  );
}

export interface Source { /** The toolbar cell. */ section: string; /** The tool in that cell's menu. */ tool: string; /** The step's own evidence tab, for a data block. */ tab?: number; /** The block's title, or the reading section's heading. */ id: string; find?: string }
/** A step's sources as places that exist, named as the toolbar names them: a tool that holds one of the step's evidence blocks, or a section of this chapter's reading. */
export function sourcesOf(ch: Chapter, s: Step): Source[] {
  return (s.src ?? []).flatMap((x): Source[] => {
    if (x.k === "read") return [{ section: "Runbooks", tool: "Chapter reading", id: x.sec, find: x.find }];
    const b = s.data?.[x.block];
    if (!b) return [];
    const p = placeOf(toolOf(ch.id, blockTitle(b), b));
    return [{ section: p.cell.label, tool: p.tool.name, tab: x.block, id: blockTitle(b), find: x.find }];
  });
}

/**
 * "Read first" (GRC Mentor's ReadFirst): where the step's facts are, and the one place on the desk they are spelled
 * out. Shut, it is one line, so the answer starts near the top of the panel: "Read first:" and a chip a source. An
 * evidence block of this step is a button that brings up its tab and nothing else; a reading section is plain text,
 * opened from the toolbar, whose amber dot marks it. Opened, each source has what to look for. Never the answer.
 * A native <details>: the keyboard, the open state and "find in page" come with it.
 */
export function ReadFirst({ ch, s, onTab }: { ch: Chapter; s: Step; onTab: (i: number) => void }) {
  const items = sourcesOf(ch, s);
  if (!items.length) return null;
  const tabChip = "shrink-0 rounded bg-[var(--stage)] px-1.5 py-0.5 font-mono text-[12px] font-medium leading-none text-white";
  return (
    <details data-read-first aria-label="Read first" className="group rounded-md border border-slate-200 border-t-2 border-t-teal-600 bg-white">
      <summary className="focus-ring flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 rounded-md px-3 py-2 text-[13px] leading-[1.5] max-sm:min-h-11 [&::-webkit-details-marker]:hidden" title="Where this step's facts are, and what to look for in each">
        <span className="font-semibold text-slate-900">Read first:</span>
        {items.map((it, i) => it.tab !== undefined ? (
          // A button in the summary: it shows its tab and leaves the list as it was.
          <button key={i} type="button" data-read-tab={it.tab} onClick={(e) => { e.preventDefault(); onTab(it.tab!); }} title={`Show ${it.id} on the left`}
            className={`focus-ring ${tabChip} max-sm:py-2 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--stage-active)]`}>Tab {it.tab + 1}</button>
        ) : (
          <span key={i} className="min-w-0 text-slate-700">{it.section} › {it.id}</span>
        ))}
        <span className="ml-auto flex shrink-0 items-center gap-1 text-[12px] text-slate-500"><span className="group-open:hidden">Look for</span><Icon name="chevronDown" size={14} className="transition-transform duration-150 group-open:rotate-180" /></span>
      </summary>
      <ul className="m-0 list-none divide-y divide-slate-200 border-t border-slate-200 px-3.5 pb-1">
        {items.map((it, i) => (
          <li key={i} className="py-2 text-[13px] leading-[1.5]">
            {it.tab !== undefined
              ? <p className="m-0 flex items-baseline gap-2"><span className={tabChip}>Tab {it.tab + 1}</span><span className="min-w-0 font-medium text-slate-900">{it.id}</span></p>
              : <p className="m-0"><span className="text-slate-500">{it.section} › {it.tool} › </span><span className="font-medium text-slate-900">{it.id}</span></p>}
            {it.find && <p className="m-0 text-slate-600">Look for: <GlossText text={it.find} /></p>}
          </li>
        ))}
      </ul>
    </details>
  );
}

// ponytail: how far the hints were opened is kept in this browser, per account, not on the server. It changes no
// score, so nothing is lost when it is; move it to the API if hints ever cost marks.
const hintsKey = () => `soc:hints:${userKey()}`;
const readHints = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(hintsKey()) ?? "{}"); } catch { return {}; } };

/** Up to two hints, one at a time and in order: a nudge, then how to reason it out. Where to look is Read first, on the step. */
function StepHints({ ch, s }: { ch: Chapter; s: Step }) {
  const levels = [
    s.help?.h1 && { name: "A nudge", ask: "Show a nudge", text: s.help.h1 },
    s.help?.h3 && { name: "How to reason it out", ask: "Show how to reason it out", text: s.help.h3 },
  ].filter(Boolean) as { name: string; ask: string; text: string }[];
  const id = `${ch.id}-${s.n}`;
  const [open, setOpen] = useState(() => Math.min(readHints()[id] ?? 0, levels.length));
  const more = () => {
    setOpen(open + 1);
    try { localStorage.setItem(hintsKey(), JSON.stringify({ ...readHints(), [id]: open + 1 })); } catch { /* storage blocked: the hint still shows */ }
  };
  const next = levels[open];
  if (!levels.length) return <p className="m-0 text-[14px] leading-[1.55] text-slate-600">No hint for this step. Read first names where to look.</p>;
  return (
    <div className="grid gap-3">
      <p className="m-0 text-[13px] leading-[1.5] text-slate-600">{levels.length === 1 ? "One hint." : `${levels.length} hints, one at a time.`} None gives the answer, and opening one changes no score.</p>
      <ol className="m-0 grid list-none gap-4 p-0 empty:hidden" aria-live="polite">
        {levels.slice(0, open).map((l, i) => (
          <li key={l.name} data-hint={i + 1} className="desk-rise border-l-2 border-sky-200 pl-3">
            <p className="m-0 text-[12px] font-medium text-slate-500">Hint {i + 1} of {levels.length}: {l.name}</p>
            <p className="m-0 mt-1 text-[14px] leading-[1.6] text-slate-800"><GlossText text={l.text} /></p>
          </li>
        ))}
      </ol>
      {next && <button type="button" data-hint-next onClick={more} className="desk-btn desk-btn-secondary focus-ring w-fit">{next.ask}</button>}
    </div>
  );
}

type Tab = "do" | "why" | "hint";
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "do", label: "Do", icon: "qDo" }, { key: "why", label: "Why", icon: "qWhy" }, { key: "hint", label: "Hints", icon: "lightbulb" },
];

/** The body of the help window: always the same three tabs, Do, Why, Hints. Left and right arrows move between them. */
export function StepHelp({ ch, s }: { ch: Chapter; s: Step }) {
  const tabs = TABS;
  const [tab, setTab] = useState<Tab>("do");
  const at = tabs.findIndex((t) => t.key === tab);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.target as HTMLElement).closest?.('[role="tablist"]')) return;
      const to = tabs[at + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0)];
      if (to && to.key !== tab) { setTab(to.key); requestAnimationFrame(() => document.getElementById(`help-tab-${to.key}`)?.focus()); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });
  return (
    <section aria-label="Step help" className="bg-white">
      <div role="tablist" aria-label="About this step" className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 [scrollbar-width:none]">
        {tabs.map((t) => {
          const on = t.key === tab;
          return (
            <button key={t.key} id={`help-tab-${t.key}`} role="tab" type="button" aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => setTab(t.key)}
              className={`focus-ring relative flex h-10 shrink-0 items-center gap-1.5 rounded-t-md px-2.5 text-[13px] font-medium transition-colors duration-150 max-sm:h-11 ${on ? "text-slate-900" : "text-slate-500 hover:text-slate-900"}`}>
              <Icon name={t.icon} size={15} strokeWidth={1.7} className={on ? "text-sky-700" : "text-slate-400"} />
              {t.label}
              {on && <span className="absolute inset-x-2.5 -bottom-px h-0.5 rounded-full bg-sky-700" aria-hidden />}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" aria-labelledby={`help-tab-${tab}`} className="px-4 py-4">
        {tab === "do" && (
          <div className="grid gap-3">
            <StepText text={s.t} />
            {s.o && <p className="m-0 border-t border-slate-200 pt-3 text-[14px] leading-[1.55] text-slate-700"><span className="font-semibold text-slate-900">Done when: </span><GlossText text={doneWhen(s.o)} /></p>}
          </div>
        )}
        {tab === "why" && (
          <div className="grid gap-3 text-[14px] leading-[1.6] text-slate-800">
            {s.help?.why && <p className="m-0"><GlossText text={s.help.why} /></p>}
            {s.how?.work && <p className="m-0"><GlossText text={s.how.work} /></p>}
            {!s.help?.why && !s.how?.work && <p className="m-0 text-slate-600">This step has no note beyond its instruction.</p>}
          </div>
        )}
        {tab === "hint" && <StepHints ch={ch} s={s} />}
      </div>
    </section>
  );
}
