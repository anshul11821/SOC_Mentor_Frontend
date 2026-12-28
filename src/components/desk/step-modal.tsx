"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icon";
import { Md } from "@/components/md";
import { postStep, runQuery, sealed, stepsDone, taskCode, type Answer, type ChapterOut, type DiagramData } from "@/lib/soc";
import { REPLY_FIRST } from "@/lib/inbox";
import { useDesk, useDeskUi } from "./desk-context";
import { AnswerSheet, CheckRule, CheckedHow, DataBlock, EvidencePane, Outcome, blockTitle, winWidth } from "./lab-step";
import { FloatWindow } from "./float-window";
import { appOf, placeOf, toolOf } from "@/lib/desk-tools";
import { PreparedFor } from "./prepared-for";
import { GlossText, Glossed } from "./gloss";
import { MessageNotice } from "./inbox";
import { ReadFirst, hasHelp } from "./step-help";
import { useAuth } from "@/lib/auth";
import { userKey } from "@/lib/use-query";
import { Diagram } from "@/components/charts";
import { StepGuide, hasGuide } from "./step-guide";
import depth from "./desk-depth.module.css";

/** Room for a window beside the step. Below it the evidence stays in the step, as stacked panels. */
const WIDE = "(min-width: 768px)";
const useWide = () => useSyncExternalStore(
  (cb) => { const m = matchMedia(WIDE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
  () => matchMedia(WIDE).matches,
  () => true,
);

const LAYERS = "[data-desk-modal], .float-win, [data-desk-dock]";
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), summary';
/** Tab leaving the step, its windows or the toolbar comes back in at the other end. */
function focusEdge(edge: "first" | "last") {
  const all = [...document.querySelectorAll<HTMLElement>(LAYERS)].flatMap((l) => [...l.querySelectorAll<HTMLElement>(FOCUSABLE)]).filter((e) => e.getClientRects().length > 0);
  (edge === "first" ? all[0] : all[all.length - 1])?.focus();
}

const go = "desk-btn desk-btn-primary focus-ring";

/** A step window is up. The desk gives each step a window of its own, so this is how the next one knows it only takes the last one's place. */
let stepUp = false;

/**
 * One step, worked in a window over the desk (GRC Mentor's tool modal): the evidence on the left, one piece at a time
 * behind tabs on the console surface, and the step panel on the right, 440px: its number and points, the question,
 * Read first, the answer form, how it is checked, and a foot that never scrolls away with the reason the button is
 * grey. On a phone the question comes first, then a two-way switch, Evidence | Your answer, so the answer is one tap
 * from the evidence; both stay mounted, so a half-typed answer and each scroll position survive the switch.
 * Any piece of evidence opens as a floating window. Step 0 is the reading and opens the same way. Escape closes the top
 * window, then the step; Tab stays inside the step, its windows and the toolbar (the desk ends the loop with
 * `FocusEnd`); focus goes back to where it came from.
 *
 * The step a message holds shows the notice and keeps its answer form shut until the reply is in the Inbox.
 *
 * Closing only hides it: an answer half written is still there when the same step is opened again. It is dropped when
 * another step or chapter is opened.
 */
export function StepModal({ data, n, open, onClose, onStep }: { data: ChapterOut; n: number; open: boolean; onClose: () => void; onStep: (n: number) => void }) {
  const { chapter: ch, results, lab } = data;
  const { setChapter, refresh, loadChapter, rows } = useDesk();
  const tutor = !!useAuth().user?.tutor;
  const { openWin } = useDeskUi();
  const wide = useWide();
  const panel = useRef<HTMLDivElement>(null);
  const outcome = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The evidence blocks out in windows, in the order they were opened, and the one on top.
  const [popped, setPopped] = useState<number[]>([]);
  const [front, setFront] = useState<number | null>(null);
  const out = wide ? popped : [];
  // One piece of evidence is shown at a time; the tabs above it name the rest.
  const [ev, setEv] = useState(0);
  // A phone shows the evidence or the answer, never both; each keeps how far it was scrolled. An answered step opens
  // on what the key said.
  const [view, setView] = useState<"ev" | "ans">(data.results[n] ? "ans" : "ev");
  const tops = useRef<{ ev?: number; ans?: number }>({});
  // What the answer form says of itself: whether it can be checked, and if not, why (the foot's line).
  const [form, setForm] = useState({ ready: false, why: "" });
  // "Show me how": by itself the first time each step is opened (owner, 28 Dec 2026), then from its button. Hiding the step ends it; another step is another window.
  const [guide, setGuide] = useState(false);
  if (!open && guide) setGuide(false);
  // Its last card has been pressed: the guide is over, and its light is still on its way to the form's first field.
  const [handing, setHanding] = useState(false);
  if (!open && handing) setHanding(false);
  // The window rises from the sheet when it is opened, not when Next or Previous puts another step in it.
  const [enter, setEnter] = useState(() => !stepUp);
  if (!open && !enter) setEnter(true);

  const total = ch.lab.steps.length;
  const s = n > 0 ? ch.lab.steps[n - 1] : null;
  const r = results[n];
  const blocks = s?.data ?? [];

  const show = (v: "ev" | "ans") => {
    const el = scroller.current;
    if (v === view || !el) return setView(v);
    tops.current[view] = el.scrollTop;
    setView(v);
    // A view not seen yet starts at the top: "Step n of m" and the question stay in view over the answer being written.
    requestAnimationFrame(() => { el.scrollTop = tops.current[v] ?? 0; });
  };
  /** Read first's tab chip: that piece of evidence, and on a phone the evidence view. */
  const showTab = (i: number) => { setEv(i); show("ev"); };

  // Read through a ref, so a new `onClose` from the desk never re-runs the effect and pulls the focus off a field.
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return;
    stepUp = true;
    const from = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    // A window takes Escape first (float-window.tsx) and marks it handled.
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector(".float-win")) close.current(); };
    document.addEventListener("keydown", onKey);
    return () => { stepUp = false; document.removeEventListener("keydown", onKey); from?.focus?.({ preventScroll: true }); };
  }, [open]);

  const submit = async (answer: Answer) => {
    setBusy(true); setError("");
    try {
      const res = await postStep(ch.id, n, answer);
      setChapter({ ...data, results: { ...results, [n]: res.result }, lab: res.lab, message: res.message === undefined ? data.message : res.message });
      // ponytail: the chapter is read again after every answer, for what the answer moved (the message arriving, what
      // Submit still waits for). One small GET a step; have the step reply carry them if that ever shows.
      refresh(); loadChapter(ch.id, true);
      // The form is gone: put the keyboard on what replaced it, and the panel back at the question, whole, with the
      // outcome under it (the scroller on a phone, the panel body on a wide screen; the other does not scroll).
      setView("ans");
      requestAnimationFrame(() => {
        outcome.current?.focus({ preventScroll: true });
        scroller.current?.scrollTo(0, 0);
        panel.current?.querySelector("[data-panel-body]")?.scrollTo(0, 0);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check that answer.");
    } finally { setBusy(false); }
  };

  const pop = (i: number) => { setPopped((p) => [...p.filter((x) => x !== i), i]); setFront(i); };
  const unpop = (i: number) => {
    setPopped((p) => p.filter((x) => x !== i));
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-pop="${i}"]`)?.focus());
  };

  const nav = "inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-medium max-sm:h-11 max-sm:min-w-11";
  // The head is the task band's cobalt, so its buttons are the stage's.
  const live = `${nav} focus-ring-stage stage-press text-[var(--stage-text)] hover:bg-white/10 hover:text-white`;
  const dead = `${nav} cursor-not-allowed text-[var(--stage-muted)]`;
  const nextOpen = n === 0 || ((!!r || !!lab.browse) && n < total);
  const heading = s ? `Step ${n} of ${total}` : "Reading";
  // The reading's way on: the step the lab has reached.
  const to = stepsDone(lab) ? 1 : lab.done + 1;
  const code = taskCode({ taskId: rows[ch.id]?.taskId ?? ch.task?.id, n: ch.n });
  const held = !r && data.message?.state === "waiting" && data.message.holdStep === n;
  const formId = `answer-form-${ch.id}-${n}`;
  // The first time: not on an answered step, nor on one a message still holds (it starts once the reply is in). It waits
  // for the window to finish rising. Seen from the moment it is up, however it was started or closed.
  // ponytail: "seen" is one localStorage key a step and account, as the desk's tour (desk-intro.tsx), so a new browser shows it again.
  const firstGuide = open && !!s && hasGuide(s) && !r && !held;
  const guideKey = `soc:guide:${ch.id}-${n}:${userKey()}`;
  useEffect(() => {
    // Storage blocked reads as seen: otherwise it would start on every opening.
    try {
      if (guide) return localStorage.setItem(guideKey, "1");
      if (!firstGuide || localStorage.getItem(guideKey)) return;
    } catch { return; }
    const id = setTimeout(() => setGuide(true), 500);
    return () => clearTimeout(id);
  }, [firstGuide, guide, guideKey]);
  /** The last step's way on: the Submit footer of the task sheet, or the result once it is sealed. */
  const toSheet = () => { onClose(); requestAnimationFrame(() => document.querySelector('footer[aria-label="Submit"], footer[aria-label="Result"]')?.scrollIntoView({ block: sealed(lab) ? "start" : "center" })); };
  const startGuide = () => { if (!handing) setGuide(true); };
  /** The guide's last card, "Start the step", puts the keyboard in the first control of the form. */
  const endGuide = (start?: boolean) => {
    setGuide(false); setHanding(!!start);
    if (!start) return;
    show("ans");
    requestAnimationFrame(() => { const c = document.getElementById(formId)?.querySelector<HTMLElement>("input, textarea"); c?.focus({ preventScroll: true }); c?.scrollIntoView({ block: "center" }); });
  };
  const only = blocks.length === 0;
  const off = "max-[980px]:hidden";

  return (
    <>
      <div hidden={!open} role="dialog" aria-modal="true" aria-label={`${heading}: ${ch.title}`} className="fixed inset-0 z-[60] flex items-start justify-center pb-[calc(56px+env(safe-area-inset-bottom,0px))] sm:p-3 sm:pb-[76px]">
        <span tabIndex={0} onFocus={() => focusEdge("last")} />
        <button type="button" tabIndex={-1} aria-label="Close" onClick={onClose} data-enter={enter || undefined} className={`${depth.ground} absolute inset-0 cursor-default bg-[rgba(20,31,66,0.45)] max-sm:bg-white`} />
        <div ref={panel} tabIndex={-1} data-desk-modal data-enter={enter || undefined} className={`${depth.window} relative flex h-full w-full max-w-[1800px] flex-col overflow-hidden bg-white outline-none sm:rounded-xl sm:shadow-[0_12px_32px_-12px_rgba(20,31,66,0.28)]`}>
          <header className="stage flex min-h-12 shrink-0 items-center gap-2 pl-4 pr-1.5 pt-[env(safe-area-inset-top,0px)] sm:pl-5 sm:pr-2">
            <div className="flex min-w-0 flex-1 items-center gap-x-2.5">
              <span className="shrink-0 rounded-md bg-white px-1.5 py-1 font-mono text-[12px] font-semibold leading-none text-[var(--stage)]">{code}</span>
              <h2 className="m-0 min-w-0 truncate text-[14px] font-semibold text-white max-sm:sr-only">{s ? ch.task?.title ?? ch.title : `Reading: ${ch.title}`}</h2>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              {/* ponytail: on a phone the corner button is put away behind the step (desk.css), so the step carries its own. It clicks the corner button instead of sharing state with it. */}
              <button type="button" data-ask-mentor onClick={() => document.querySelector<HTMLElement>("[data-report-launcher]")?.click()} className={`${live} md:hidden`} aria-label={tutor ? "Ask the SOC Mentor, an AI tutor" : "Report a problem"} title={tutor ? "Ask the SOC Mentor, an AI tutor" : "Report a problem"}><Icon name={tutor ? "bot" : "flag"} size={16} />{tutor && <span aria-hidden className="rounded bg-white px-1 py-0.5 text-[11px] font-semibold leading-none tracking-[0.04em] text-[var(--stage)]">AI</span>}</button>
              {s && hasHelp(s) && <button type="button" data-help={n} onClick={() => openWin(`help:${n}`)} className={live} aria-label={`Step help for step ${n}`} title="Step help: what to do, why, and hints"><Icon name="help" size={16} /><span>Step help</span></button>}
              {n > 0 ? <button type="button" onClick={() => onStep(n - 1)} className={live} aria-label="Previous step" title="Previous step"><Icon name="arrowLeft" size={15} /></button>
                : <span className={`${dead} max-sm:hidden`} aria-hidden><Icon name="arrowLeft" size={15} /></span>}
              {nextOpen ? <button type="button" onClick={() => onStep(n + 1)} className={live} aria-label="Next step" title="Next step"><Icon name="arrowRight" size={15} /></button>
                : <span className={dead} role="img" aria-label={n < total ? "Next step: answer this step to open it" : "This is the last step"} title={n < total ? "Answer this step to open the next one" : "This is the last step"}><Icon name={n < total ? "lock" : "arrowRight"} size={n < total ? 13 : 15} /></span>}
              <span aria-hidden className="mx-1 h-5 w-px bg-[var(--stage-edge)]" />
              <button type="button" onClick={onClose} aria-label="Close this step" title="Close this step" className={live}><Icon name="x" size={18} /></button>
            </div>
          </header>

          {s ? (
            <>
              <MessageNotice data={data} n={n} />
              {/* Wide: two columns that scroll apart. Narrow: one column that scrolls, the panel's parts placed in it by `order`. */}
              {/* scroll-pt and scroll-pb: on a phone the switch and the check bar stick to its edges, and what the guide scrolls to must not stop behind them. */}
              <div ref={scroller} className={`desk-scroll flex min-h-0 flex-1 max-[980px]:flex-col max-[980px]:overflow-y-auto max-[980px]:scroll-pb-[72px] max-[980px]:scroll-pt-[64px] min-[981px]:overflow-hidden ${only ? "min-[981px]:bg-[#f5f6f9]" : ""}`}>
                {!only && (
                  <section aria-label="Evidence" id={`step-ev-${n}`} className={`desk-scroll min-w-0 bg-[#f5f6f9] px-4 pb-6 pt-3 sm:px-5 max-[980px]:order-4 max-[980px]:shrink-0 min-[981px]:flex-1 min-[981px]:overflow-y-auto ${view === "ev" ? "" : off}`}>
                    <p className="m-0 mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 text-[13px] text-slate-600">
                      <span><span className="text-[14px] font-semibold text-slate-900">Evidence</span>, {blocks.length} {blocks.length === 1 ? "piece" : "pieces"}</span>
                      <span className="text-[12px] text-slate-500 max-[980px]:hidden">Open a piece in a window to keep it beside another.</span>
                    </p>
                    {blocks.length > 1 && (
                      <div role="tablist" aria-label="Evidence pieces" className="mb-3 flex flex-wrap gap-1.5">
                        {blocks.map((b, i) => (
                          <button key={i} type="button" role="tab" data-ev-tab={i} aria-selected={ev === i} onClick={() => setEv(i)}
                            className={`focus-ring inline-flex h-8 max-w-full items-center gap-2 rounded-md border px-2.5 text-[13px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] max-sm:h-11 ${ev === i ? "border-[var(--stage)] bg-[var(--stage)] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
                            <span className={`font-mono text-[12px] tabular-nums ${ev === i ? "text-[color:var(--stage-muted)]" : "text-slate-500"}`}>{i + 1}</span><span className="truncate">{blockTitle(b)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-3">
                      {blocks.map((b, i) => i !== ev ? null : out.includes(i) ? (
                        <p key={i} className="m-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-dashed border-slate-300 px-4 py-2.5 text-[13px] text-slate-600">
                          <span><b className="font-semibold text-slate-900">{blockTitle(b)}</b> is open in a window.</span>
                          <button type="button" onClick={() => unpop(i)} className="focus-ring rounded font-medium text-sky-700 underline underline-offset-2">Put it back here</button>
                        </p>
                      ) : (
                        <div key={i} data-guide={`data:${i}`} className="min-w-0">
                          <DataBlock b={b} action={
                            <button type="button" data-pop={i} onClick={() => pop(i)} className="focus-ring inline-flex h-7 shrink-0 items-center rounded-md px-2 font-sans text-[12px] text-[color:var(--stage-muted)] transition-colors duration-150 hover:bg-white/10 hover:text-white max-md:hidden">
                              Open in a window
                            </button>
                          } />
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <aside data-step-panel aria-label="Your work" className={`min-w-0 bg-white max-[980px]:contents min-[981px]:flex min-[981px]:shrink-0 min-[981px]:flex-col ${only ? "min-[981px]:ml-auto min-[981px]:w-[640px] min-[981px]:border-x min-[981px]:border-slate-200 min-[1280px]:mx-auto" : `${s.kind === "query" ? "min-[981px]:w-1/2 min-[981px]:max-w-[720px]" /* the rows a search returns need the width */ : "min-[981px]:w-[440px]"} min-[981px]:border-l min-[981px]:border-slate-200`}`}>
                  {/* 1. The head: which step, what it is worth, and the walkthrough. */}
                  <div data-panel-head className="flex shrink-0 [perspective:500px] items-center gap-2.5 border-b border-slate-200 bg-white px-4 py-2 max-[980px]:order-1">
                    {/* The number turns over when the answer comes back, as the band's tile does (StepTiles). A step opened answered is already turned. */}
                    <span data-turned={r ? true : undefined} className={`${depth.tile} ${depth.disc} shrink-0 text-white`}>
                      <span className={`${depth.face} bg-sky-700 font-mono text-[12px] font-semibold tabular-nums`}>{n}</span>
                      <span className={`${depth.face} ${depth.mark} ${!r || r.score >= s.pts ? "bg-emerald-600" : "bg-amber-600"}`}><Icon name={!r || r.score >= s.pts ? "check" : "minus"} size={13} strokeWidth={3} /></span>
                    </span>
                    <p data-step-count className="m-0 min-w-0 flex-1 text-[13px] font-medium tabular-nums text-slate-900">Step {n} of {total}{s.pts > 0 ? `, ${r ? `${r.score} / ` : ""}${s.pts} points` : ", not marked"}</p>
                    {hasGuide(s) && (
                      <button type="button" data-guide-open aria-expanded={guide} onClick={() => (guide ? setGuide(false) : startGuide())} className={`${nav} focus-ring -mr-2 text-slate-700 transition-[background-color,transform] duration-150 hover:bg-slate-100 active:scale-[0.98]`} aria-label={`Show me how to do step ${n}`}>
                        <Icon name="play" size={14} /><span>Show me how</span>
                      </button>
                    )}
                  </div>

                  {/* 2. The body: on a wide screen the only part of the panel that scrolls. */}
                  <div data-panel-body className="desk-scroll scroll-hint max-[980px]:contents min-[981px]:min-h-0 min-[981px]:flex-1 min-[981px]:overflow-y-auto">
                    <p className="m-0 shrink-0 bg-white px-4 pb-3 pt-3.5 text-[16px] font-semibold leading-[1.45] tracking-[-0.01em] text-[#0d1526] [text-wrap:pretty] max-[980px]:order-2"><span data-guide="do" className="block"><GlossText text={s.t} /></span></p>
                    {!only && (
                      <div role="tablist" aria-label="Evidence or your answer" data-step-view className="sticky top-0 z-10 flex shrink-0 gap-1 border-y border-slate-200 bg-white px-4 py-1.5 max-[980px]:order-3 min-[981px]:hidden">
                        {([["ev", `Evidence ${blocks.length}`], ["ans", "Your answer"]] as const).map(([v, label]) => (
                          <button key={v} type="button" role="tab" data-view={v} aria-selected={view === v} onClick={() => show(v)}
                            className={`focus-ring h-11 flex-1 rounded-md text-[14px] font-medium transition-colors duration-150 ${view === v ? "bg-[var(--stage)] text-white" : "text-slate-700"}`}>{label}</button>
                        ))}
                      </div>
                    )}
                    <div className={`grid shrink-0 content-start gap-4 px-4 pb-5 max-[980px]:order-5 max-[980px]:pt-4 ${only || view === "ans" ? "" : off}`}>
                      <ReadFirst ch={ch} s={s} onTab={showTab} />
                      {error && <p role="alert" className="m-0 text-[14px] text-amber-800">{error}</p>}
                      {!r ? (
                        <>
                          <CheckRule step={s} />
                          <fieldset data-guide="you" disabled={held || busy} className="m-0 min-w-0 border-0 p-0 disabled:opacity-55"><AnswerSheet step={s} id={formId} onSubmit={submit} onState={setForm} run={(q) => runQuery(ch.id, n, q)} /></fieldset>
                          <CheckedHow step={s} onRules={() => openWin("guide:marking")} />
                        </>
                      ) : (
                        <div ref={outcome} tabIndex={-1} data-guide="you" className="grid gap-4 outline-none">
                          <Outcome step={s} r={r} />
                          {s.kind === "read" && <p className="m-0 text-[14px] text-emerald-700">You have read this step. Nothing was marked on it.</p>}
                          {n === total && (
                            <div className="border-t border-slate-200 pt-4">
                              <p className="m-0 text-[14px] font-semibold text-slate-900">{sealed(lab) ? `${code} is sealed.` : "Every step is answered."}</p>
                              <p className="m-0 mt-0.5 text-[13px] leading-[1.5] text-slate-600">{sealed(lab) ? "Its result and how the score was made are on the task sheet." : data.message?.state === "waiting" ? `${REPLY_FIRST} Then submit the task from the task sheet.` : "Submit the task from the task sheet to seal it and release your score."}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3. The foot: never scrolls away. Why the button is grey, or the first-answer rule, and the button. */}
                  <div data-check-foot data-guide="foot" className={`flex shrink-0 items-center gap-3 border-t border-slate-200 bg-white px-4 py-2.5 max-[980px]:sticky max-[980px]:bottom-0 max-[980px]:order-6 max-[980px]:mt-auto ${only || view === "ans" ? "" : off}`}>
                    {!r ? (
                      <>
                        <p data-check-why aria-live="polite" className={`m-0 min-w-0 flex-1 text-[13px] leading-[1.4] ${held || !form.ready ? "font-medium text-amber-800" : "text-slate-600"}`}>{held ? REPLY_FIRST : form.why}</p>
                        <button type="submit" form={formId} data-check disabled={busy || held || !form.ready} className="desk-btn desk-btn-primary focus-ring">{busy ? "Checking…" : s.kind === "read" ? "I have read this" : "Check my answer"}</button>
                      </>
                    ) : (
                      <>
                        <p className="m-0 min-w-0 flex-1 text-[13px] leading-[1.4] text-slate-600">{s.pts > 0 ? `Answered, ${r.score} of ${s.pts} points.` : "Read."}</p>
                        {n < total ? <button type="button" onClick={() => onStep(n + 1)} className={go}>Next step</button>
                          : <button type="button" onClick={toSheet} className={go}>{sealed(lab) ? "See the result" : "Go to Submit"}</button>}
                      </>
                    )}
                  </div>
                </aside>
              </div>
            </>
          ) : (
            <ReadingSteps ch={ch} goLabel={stepsDone(lab) ? "See your answers" : lab.done ? `Continue at step ${to}` : "Start step 1"} onGo={() => onStep(to)} />
          )}
          <PreparedFor className="pl-4 sm:pl-5" />
        </div>
      </div>
      {/* Over the step, its windows and the toolbar, so the guide can light a tool and dim the rest. Under the desk tour. */}
      {open && (guide || handing) && !!s && hasGuide(s) && <StepGuide ch={ch} step={s} answered={!!r} onClose={endGuide} />}
      {open && out.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-[65]">
          {out.map((i, at) => (
            <FloatWindow key={i} index={at} beside front={front === i} onFront={() => setFront(i)} title={blockTitle(blocks[i])} app={appOf(placeOf(toolOf(ch.id, blockTitle(blocks[i]), blocks[i])).cell.k)} eyebrow={`Evidence, step ${n}`} width={winWidth(blocks[i])} onClose={() => unpop(i)}>
              <EvidencePane b={blocks[i]} />
            </FloatWindow>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * The reading, one section at a time, as GRC Mentor's steps are worked: the list of sections on the left, the section
 * in hand in the middle, and on the right where it is, which steps use it, and the way on. A phone gets the same
 * three parts stacked. Nothing is marked: "seen" is only this visit's tick in the list.
 */
function ReadingSteps({ ch, goLabel, onGo }: { ch: ChapterOut["chapter"]; goLabel: string; onGo: () => void }) {
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState<number[]>([0]);
  const body = useRef<HTMLDivElement>(null);
  const total = ch.read.length;
  const sec = ch.read[at];
  const go = (i: number) => { setAt(i); setSeen((v) => (v.includes(i) ? v : [...v, i])); body.current?.scrollTo(0, 0); };
  const uses = ch.lab.steps.flatMap((st) => (st.src ?? []).filter((x) => x.k === "read" && x.sec === sec?.h).slice(0, 1).map((x) => ({ n: st.n, find: x.find })));
  if (!sec) return <p className="m-0 px-5 py-6 text-[14px] text-slate-600">This chapter has no reading.</p>;
  return (
    <div className="desk-scroll flex min-h-0 flex-1 max-[980px]:block max-[980px]:overflow-y-auto">
      <nav aria-label="Sections of the reading" className="desk-scroll shrink-0 border-slate-200 bg-slate-50 px-3 py-3 max-[980px]:border-b min-[981px]:w-[272px] min-[981px]:overflow-y-auto min-[981px]:border-r">
        <p className="m-0 px-2 pb-2 text-[12px] font-medium text-slate-500">Reading, {total} sections</p>
        <ol className="m-0 flex list-none gap-1 p-0 max-[980px]:flex-wrap min-[981px]:flex-col">
          {ch.read.map((r, i) => (
            <li key={i} className="min-w-0">
              <button type="button" data-read-sec={i} aria-current={i === at ? "step" : undefined} onClick={() => go(i)}
                className={`focus-ring flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] leading-[1.35] transition-colors duration-150 max-sm:min-h-11 ${i === at ? "bg-teal-700 font-medium text-white" : "text-slate-700 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-200/70"}`}>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[11px] tabular-nums ${i === at ? "bg-white/20" : seen.includes(i) ? "bg-emerald-50 text-emerald-700" : "bg-white text-slate-500 ring-1 ring-inset ring-slate-300"}`}>
                  {i !== at && seen.includes(i) ? <Icon name="check" size={11} strokeWidth={3} /> : i + 1}
                </span>
                <span className="min-w-0 [text-wrap:pretty] max-[980px]:max-w-[40vw] max-[980px]:truncate">{r.h}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div ref={body} className="desk-scroll min-w-0 flex-1 px-5 pb-8 pt-5 sm:px-8 min-[981px]:overflow-y-auto">
        <p className="m-0 text-[12px] font-medium text-teal-800">Section {at + 1} of {total}</p>
        <div className="mt-1 grid max-w-[76ch] grid-cols-1"><ReadingText read={[sec]} diagram={at === 0 ? ch.diagram : undefined} /></div>
        <div className="mt-6 flex max-w-[76ch] flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
          <button type="button" disabled={at === 0} onClick={() => go(at - 1)} className="desk-btn desk-btn-secondary focus-ring">Back</button>
          {at < total - 1
            ? <button type="button" data-read-next onClick={() => go(at + 1)} className="desk-btn desk-btn-primary focus-ring max-w-full"><span className="truncate">Next: {ch.read[at + 1].h}</span></button>
            : <button type="button" data-read-go onClick={onGo} className="desk-btn desk-btn-primary focus-ring">{goLabel}</button>}
        </div>
      </div>

      <aside aria-label="About this section" className="desk-scroll shrink-0 border-slate-200 bg-white px-4 py-4 max-[980px]:border-t min-[981px]:w-[320px] min-[981px]:overflow-y-auto min-[981px]:border-l">
        {/* What you read wears a teal top rule on white, as Read first does: no tinted box of text (docs/DESIGN.md). */}
        <div className="rounded-md border border-slate-200 border-t-2 border-t-teal-600 bg-white px-3.5 py-3">
          <p className="m-0 flex items-center gap-2 text-[14px] font-semibold text-teal-900"><span aria-hidden className="grid h-6 w-6 place-items-center rounded-md bg-teal-700 text-white"><Icon name="qRead" size={14} strokeWidth={2} /></span>{uses.length ? "The steps that use this section" : "Background for the whole task"}</p>
          {uses.length > 0 ? (
            <ul className="m-0 mt-2 list-none divide-y divide-slate-200 border-t border-slate-200 p-0">
              {uses.map((u) => (
                <li key={u.n} className="py-2 text-[13px] leading-[1.45] text-slate-700 last:pb-0">
                  <span className="mr-2 rounded bg-white px-1.5 py-0.5 font-mono text-[12px] font-semibold leading-none text-teal-900 ring-1 ring-inset ring-slate-300">Step {u.n}</span>
                  {u.find && <span>Look for: <GlossText text={u.find} /></span>}
                </li>
              ))}
            </ul>
          ) : <p className="m-0 mt-1.5 text-[13px] leading-[1.5] text-slate-700">No step asks for a fact from this section. Read it once for the picture.</p>}
        </div>
        <p className="m-0 mt-3 flex gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] leading-[1.5] text-slate-700">
          <Icon name="info" size={15} className="mt-0.5 shrink-0 text-slate-500" />
          <span>Nothing is marked here. The reading stays open beside every step: toolbar, Runbooks, Chapter reading.</span>
        </p>
      </aside>
    </div>
  );
}

/** The chapter's reading as plain reading text: a heading and its prose, sections apart by space, capped at 72ch by its column. */
export function ReadingText({ read, diagram }: { read: ChapterOut["chapter"]["read"]; /** The chapter's diagram, given only where `read` starts at its first section: it is drawn after that section. */ diagram?: DiagramData | null }) {
  const { gloss } = useDesk();
  return (
    <>
      {read.map((sec, i) => (
        <section key={i} data-sec={i} className="desk-reading scroll-mt-4 text-[15px] leading-[1.7] text-slate-700">
          <h3 className="m-0 mb-2 text-[16px] font-semibold tracking-[-0.01em] text-slate-900 [text-wrap:pretty]">{sec.h}</h3>
          <Md md={sec.md} words={(t, seen) => <Glossed parts={gloss(t, seen)} />} />
          {i === 0 && <Diagram diagram={diagram} className="mt-4" />}
        </section>
      ))}
    </>
  );
}

/** The end of the Tab loop, placed by the desk after the step, its windows and the toolbar. */
export const FocusEnd = () => <span tabIndex={0} onFocus={() => focusEdge("first")} className="fixed" />;
