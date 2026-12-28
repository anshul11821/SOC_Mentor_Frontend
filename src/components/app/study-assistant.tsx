"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { Md } from "@/components/md";
import { MachineTag } from "./page-bits";
import { ReportProblem } from "./feedback-widget";
import { askTutor, checkFromHash, placeFromHash, QUESTION_MAX, QUESTION_MIN, suggestions, tutorUsage, type TutorUsage, type Turn } from "@/lib/tutor";
import { getProgramme, taskCode } from "@/lib/soc";

/**
 * The SOC Mentor: an AI tutor (backend/app/tutor.py, docs/desk-parity/MENTOR_AI.md). It is software and every surface
 * says so: the button wears "AI", the panel's first line says what it is and that it can be wrong, and each answer is
 * in the dashed violet outline the platform keeps for machine output. No person reads or answers these questions.
 */

/** What the learner sees for each refusal. The server's own sentence is shown only for a reason we do not know. */
const REFUSALS: Record<string, string> = {
  not_configured: "The SOC Mentor is off on this site. Your question was not sent anywhere and was not counted.",
  allowance: "You have used every mentor question included with the programme. If you are stuck, use Report a problem.",
  daily: "You have reached today's limit of mentor questions. You can ask again tomorrow.",
  busy: "The mentor is busy and did not answer. That question was not counted. Try again in a minute.",
  exam: "The mentor is off while an exam sitting, a capstone shift or a triage queue is open. Submit it, then ask again.",
};

interface Msg extends Turn { refused?: boolean }
type View = "ask" | "report";
const WIDTH = 400; // ponytail: fixed width; GRC Mentor lets the learner drag it wider

// `desk:where`: the desk moves its hash with replaceState, which fires nothing of its own (desk-app.tsx), and an exam
// sitting on screen marks the body (check-screen.tsx).
const subscribeHash = (cb: () => void) => { window.addEventListener("hashchange", cb); window.addEventListener("desk:where", cb); return () => { window.removeEventListener("hashchange", cb); window.removeEventListener("desk:where", cb); }; };
const where = () => `${document.body.dataset.examLive ? "!" : ""}${window.location.hash}`;

/**
 * The one corner button of the signed-in shell. With the mentor on (`tutor` on /me) it is "Ask the SOC Mentor" and
 * opens a panel docked on the right with two tabs, the mentor and Report a problem. With the mentor off nothing names
 * it: the button and the panel are Report a problem alone, and the mentor comes back by itself. On a desktop the page makes room (body padding), on a phone it is a full-screen sheet.
 */
export function AssistantDock({ tutor }: { tutor: boolean }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => { setOpen(false); setTimeout(() => btn.current?.focus(), 0); }, []);
  const label = tutor ? "Ask the SOC Mentor, an AI tutor, or report a problem" : "Report a problem";
  const onDesk = usePathname().startsWith("/app/desk"); // the desk's dock is down there: the words show only where there is room beside it
  return (
    <>
      <button
        ref={btn}
        onClick={() => setOpen(true)}
        aria-label={label}
        aria-haspopup="dialog" data-report-launcher
        aria-expanded={open}
        title={label}
        className={`pressable focus-ring fixed bottom-4 right-3 z-[60] flex h-11 items-center gap-2 rounded-full bg-[var(--accent)] pl-3 pr-3 max-sm:w-11 max-sm:justify-center max-sm:p-0 text-[14px] font-medium text-white shadow-float hover:bg-[#3557c4] sm:bottom-5 sm:right-5 print:hidden ${open ? "invisible" : ""}`}
      >
        <Icon name={tutor ? "bot" : "flag"} size={19} />
        <span className={onDesk ? "max-2xl:sr-only" : "max-sm:sr-only"}>{tutor ? "Ask the SOC Mentor" : "Report a problem"}</span>
        {/* On a phone the corner button is a plain 44px disc (it lies over fewer rows) and the AI mark is its badge. */}
        {tutor && <span aria-hidden className="rounded bg-white/20 px-1 py-0.5 text-[11px] font-semibold leading-none tracking-[0.04em] max-sm:absolute max-sm:-right-1 max-sm:-top-1 max-sm:bg-[var(--stage)] max-sm:ring-2 max-sm:ring-white">AI</span>}
      </button>
      {open && <Panel tutor={tutor} onClose={close} />}
    </>
  );
}

function Panel({ tutor, onClose }: { tutor: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const at = useSyncExternalStore(subscribeHash, where, () => "");
  const onExam = at.startsWith("!");
  const hash = at.replace(/^!/, "");
  const place = placeFromHash(pathname, hash);
  const check = checkFromHash(pathname, hash);
  const [view, setView] = useState<View>(tutor ? "ask" : "report");
  // "V0-C01" is "T1.1" to the learner: the programme rows name each chapter's task.
  const [codes, setCodes] = useState<Record<string, string>>({});
  useEffect(() => { if (tutor) getProgramme().then((p) => setCodes(Object.fromEntries(p.chapters.map((c) => [c.id, taskCode(c)]))), () => {}); }, [tutor]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [usage, setUsage] = useState<TutorUsage | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLElement>(null);
  const end = useRef<HTMLLIElement>(null);

  // Asked again as the desk moves: the server also says whether graded work is open, which it alone knows.
  useEffect(() => { if (tutor) tutorUsage().then(setUsage, () => {}); }, [tutor, at]);
  useEffect(() => { (view === "ask" ? box.current : panel.current?.querySelector<HTMLElement>("textarea"))?.focus(); }, [view]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } }; // preventDefault: a step window under the panel (step-modal.tsx) leaves Escape to it
    document.addEventListener("keydown", onKey, true); // capture: it runs before the step window's own Escape
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  // The page makes room from 1280px, where a step window can move over beside it (desk.css). Narrower, it lies over the page with the page dimmed behind it (a phone gets a full-screen sheet): at 1024 to 1279 it used to lie over a step's answer column with nothing to say so.
  useEffect(() => {
    const set = () => { document.body.style.paddingRight = window.innerWidth >= 1280 ? `${WIDTH}px` : ""; };
    set();
    window.addEventListener("resize", set);
    return () => { window.removeEventListener("resize", set); document.body.style.paddingRight = ""; };
  }, []);

  const left = usage ? Math.max(0, usage.allowance - usage.used) : null;
  const examLive = onExam || (usage as (TutorUsage & { exam?: boolean }) | null)?.exam === true;
  const q = text.trim();
  const off = !tutor || usage?.enabled === false;
  const shut = off ? REFUSALS.not_configured : examLive ? REFUSALS.exam : left === 0 ? REFUSALS.allowance : "";
  const canSend = !shut && !busy && q.length >= QUESTION_MIN;
  const task = place ? codes[place.chapter] ?? place.chapter : "";
  const about = check ? (check.startsWith("KC") ? `knowledge check ${check}` : `the ${check.replace("SOC", "SOC ")} exam`) : place ? `${task}, ${place.step ? `step ${place.step}` : "the task as a whole"}` : "the programme in general";

  const send = async (said?: string) => {
    const q = (said ?? text).trim();
    if (shut || busy || q.length < QUESTION_MIN) return;
    // Only answered turns go back as history.
    const history = msgs.filter((m) => !m.refused).slice(-12);
    setMsgs((m) => [...m, { role: "learner", text: q }]);
    setText("");
    setError("");
    setBusy(true);
    try {
      const r = await askTutor({ ...(place ?? {}), ...(check ? { check } : {}), question: q, history });
      setUsage(r.usage);
      setMsgs((m) => [...m, r.mode === "refused"
        ? { role: "assistant", text: (r.reason && REFUSALS[r.reason]) || r.answer, refused: true }
        : { role: "assistant", text: r.answer }]);
    } catch (e) {
      // 429 (30 an hour) and the rest: the server's sentence. The question goes back in the box.
      setMsgs((m) => m.slice(0, -1));
      setText(q);
      setError(e instanceof Error && e.message ? e.message : "The mentor did not answer. Try again.");
    } finally {
      setBusy(false);
      box.current?.focus();
    }
  };

  const tab = (v: View, t: string, on: boolean) => (
    <button key={v} role="tab" aria-selected={on} onClick={() => setView(v)} className={`focus-ring -mb-px flex h-11 items-center justify-center border-b-2 text-[14px] md:h-10 ${on ? "border-sky-700 font-semibold text-slate-900" : "border-transparent font-medium text-slate-600 hover:text-slate-900"}`}>{t}</button>
  );

  return (
    <>
    {/* From 640px to 1279px the panel lies over the page (the page makes room only from 1280px), so the page behind is dimmed: it is plainly something opened over it. */}
    <div aria-hidden onClick={onClose} className="fixed inset-0 z-[79] bg-[rgba(20,31,66,0.45)] max-sm:hidden xl:hidden print:hidden" />
    <aside
      ref={panel}
      role="dialog"
      aria-modal="false"
      aria-label={tutor ? "SOC Mentor, an AI tutor, and Report a problem" : "Report a problem"}
      data-mentor-panel
      style={{ ["--w" as string]: `${WIDTH}px` }}
      className="fixed inset-0 z-[80] flex flex-col overflow-hidden bg-[#f5f6f9] print:hidden sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[var(--w)] sm:border-l sm:border-slate-200 sm:shadow-float"
    >
      <header className="shrink-0 border-b border-slate-200 bg-white px-4">
        <div className="flex h-14 items-center gap-3">
          <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[var(--accent)] text-white"><Icon name={tutor ? "bot" : "flag"} size={18} /></span>
          <h2 className="flex min-w-0 flex-1 items-center gap-2 truncate text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{tutor ? <>SOC Mentor<span className="rounded border border-dashed border-violet-300 px-1.5 py-0.5 text-[11px] font-semibold leading-none tracking-[0.04em] text-violet-700">AI</span></> : "Report a problem"}</h2>
          <button onClick={onClose} aria-label="Close" className="pressable focus-ring -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:h-9 md:w-9">
            <Icon name="x" size={17} />
          </button>
        </div>
        {tutor && <div role="tablist" aria-label="SOC Mentor" className="-mb-px grid grid-cols-2 gap-4">{tab("ask", "Ask the mentor", view === "ask")}{tab("report", "Report a problem", view === "report")}</div>}
      </header>

      {view === "report" ? (
        <div role="tabpanel" aria-label="Report a problem" className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <p className="mb-4 text-[13px] leading-[1.55] text-slate-600">For something broken or missing, or a step that does not make sense.</p>
          <ReportProblem />
        </div>
      ) : (
        <>
          <div role="tabpanel" aria-label="Conversation" aria-live="polite" className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <p className="m-0 mb-3 text-[13px] leading-[1.55] text-slate-700">
              An AI tutor. It explains and coaches; it will not give you the answer to an open step. It can be wrong: check against the evidence.
            </p>
            <p className="m-0 mb-4 flex flex-wrap items-center gap-2 text-[12px] leading-snug text-slate-600">
              <MachineTag>Generated by an AI · does not mark your work</MachineTag>
            </p>
            <p data-mentor-about className="m-0 mb-4 flex items-start gap-2 rounded-md bg-[#e9effd] px-3 py-2 text-[13px] leading-[1.5] text-slate-700">
              <Icon name={check ? "checkSquare" : place ? "target" : "book"} size={14} className="mt-[3px] shrink-0 text-sky-700" />
              <span>Asking about <strong className="font-semibold text-slate-900">{about}</strong>.{check && !examLive ? " It explains the ideas; it does not answer a check question." : !place && !check ? " Open a task on the desk to ask about that task." : ""}</span>
            </p>
            <ol className="grid gap-3">
              {msgs.map((m, i) => m.role === "learner" ? (
                <li key={i} className="ml-8 justify-self-end rounded-lg bg-sky-700 px-3.5 py-2.5 text-[14px] leading-[1.55] text-white">
                  <span className="sr-only">You asked: </span><span className="whitespace-pre-wrap break-words">{m.text}</span>
                </li>
              ) : m.refused ? (
                <li key={i} role="note" className="mr-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] leading-[1.55] text-amber-900">{m.text}</li>
              ) : (
                <li key={i} className="mr-4 rounded-lg border border-dashed border-violet-300 bg-white px-3.5 py-3 text-[14px] leading-[1.55] text-slate-800">
                  <span className="sr-only">SOC Mentor, generated by an AI: </span><Md md={m.text} />
                </li>
              ))}
              {busy && <li data-mentor-thinking className="flex items-center gap-2 text-[13px] text-slate-600"><span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-violet-500 motion-reduce:animate-none" />The mentor is thinking…</li>}
              <li ref={end} aria-hidden />
            </ol>
            {msgs.length === 0 && !busy && (
              <div data-mentor-suggest>
                <p className="m-0 mb-2 text-[12px] font-semibold text-slate-600">{shut ? "What you can ask it when it is on" : "You could ask"}</p>
                <ul className="m-0 grid list-none gap-1.5 p-0">
                  {suggestions(place, check).map((s) => (
                    <li key={s}><button type="button" disabled={!!shut} onClick={() => void send(s)} className="disabled:cursor-not-allowed disabled:text-slate-500 pressable focus-ring flex min-h-11 w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-[14px] leading-snug text-slate-800 hover:border-[#9db6f3]"><Icon name="messageSquare" size={14} className="shrink-0 text-sky-700" />{s}</button></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <footer className="shrink-0 border-t border-slate-200 bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
            {shut && <p data-mentor-shut role="status" className="mb-2 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] leading-[1.5] text-amber-900"><Icon name="info" size={14} className="mt-[3px] shrink-0" />{shut}</p>}
            {error && <p role="alert" className="mb-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-700">{error}</p>}
            <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex items-end gap-2 rounded-lg border border-slate-300 bg-white p-1.5 pl-3 focus-within:border-sky-600 focus-within:ring-2 focus-within:ring-sky-600/25">
              <label htmlFor="assistant-q" className="sr-only">Your question</label>
              <textarea
                id="assistant-q"
                ref={box}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }}
                rows={2}
                maxLength={QUESTION_MAX}
                disabled={!!shut}
                placeholder={shut ? "The mentor is off" : "Ask the mentor"}
                className="min-h-[44px] flex-1 resize-none bg-transparent py-1.5 text-[16px] leading-snug text-slate-900 placeholder:text-slate-500 md:text-[14px] focus:outline-none disabled:opacity-50"
              />
              <button type="submit" disabled={!canSend} aria-label="Send question" className="pressable focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-sky-700 text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-40 md:h-10 md:w-10">
                <Icon name="send" size={16} />
              </button>
            </form>
            <p className="mt-2 flex justify-between gap-3 text-[12px] text-slate-500">
              <span>{usage && !off ? `${left} of ${usage.allowance} questions left. ` : ""}Enter sends, Shift and Enter makes a new line.</span>
              <span data-mentor-count className={`shrink-0 tabular-nums ${text.length >= QUESTION_MAX ? "font-medium text-amber-800" : ""}`}>{text.length}/{QUESTION_MAX}</span>
            </p>
          </footer>
        </>
      )}
    </aside>
    </>
  );
}
