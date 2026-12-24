"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { MachineTag } from "@/components/app/page-bits";
import { getCheck, getCheckAttempt, startCheck, submitCheck, taskCode, taskName, type CheckPaper, type CheckQuestion, type CheckReview, type CheckSummary, type LabSummary } from "@/lib/soc";
import { fmtDate } from "@/lib/record";
import { progWeek, coreOf } from "@/lib/desk";
import { weekTitle } from "@/lib/desk-look";
import { useDesk, useDeskUi } from "./desk-context";
import { EvidencePane } from "./lab-step";

/*
 * A weekly knowledge check (KC-01 … KC-14) or a tier exam (SOC100, SOC101) in the sheet's place: the rules and the
 * attempts so far, then the paper on one page, then the review. Rules and payloads: docs/desk-parity/KC_EXAM.md.
 * The server marks against an answer key (no AI, no person) and a result gates nothing, so no word here may say
 * "certification", and nothing may suggest a person or a model marks it.
 * Colours as the rest of the desk (APP_PATTERN.md section 8): cobalt is the action or your pick, green is right or
 * passed, amber is marks lost or time running out. Red stays with "task not passed" and is not used here.
 */

/** `#KC-03` or `#SOC100` in the desk's address, else null. */
export const parseCheckLink = (hash: string) => hash.match(/^#?(KC-\d{2}|SOC10[01])$/)?.[1] ?? null;
/** The programme week a check belongs to: its own for a knowledge check, the tier's last for an exam. */
export const checkWeek = (id: string) => (id === "SOC100" ? 4 : id === "SOC101" ? 14 : +id.slice(3));
/** "KC-03" stays; "SOC100" reads "SOC 100 exam". */
export const checkName = (c: Pick<CheckSummary, "id" | "kind" | "title">) => (c.kind === "exam" ? c.title : `Knowledge check ${c.id}`);

export type CheckTone = "mute" | "steel" | "green" | "amber";
/** Where a check stands, in the words the rail, the week's page and My scores all use. */
export function checkState(c: CheckSummary): { label: string; tone: CheckTone; locked: boolean } {
  if (!c.open) return { label: c.whyClosed ?? "Not open yet", tone: "mute", locked: true };
  if (c.live) return { label: "Sitting in progress", tone: "steel", locked: false };
  if (c.passed) return { label: `Passed, best ${c.bestScore}%`, tone: "green", locked: false };
  const left = c.attemptsLeft === null ? "" : c.attemptsLeft === 0 ? ", no sitting left" : `, ${c.attemptsLeft} ${c.attemptsLeft === 1 ? "sitting" : "sittings"} left`;
  if (c.bestScore !== null) return { label: `Best ${c.bestScore}%${left || `, pass mark ${c.passMark}%`}`, tone: "amber", locked: false };
  return { label: c.kind === "exam" ? `Open${left}` : "Not taken", tone: c.kind === "exam" ? "steel" : "mute", locked: false };
}
/** A check drawn with the tasks' own round mark (week-panel.tsx `Mark`): empty, a ring filled to the best score, a green tick. */
export const checkLab = (c: CheckSummary): LabSummary => {
  const done = c.passed ? 100 : c.bestScore !== null || c.live ? Math.max(6, c.bestScore ?? 0) : 0;
  return { steps: 100, done, score: 0, max: 100, complete: !!c.passed, autofail: false, passed: !!c.passed, passMark: c.passMark, submitted: !!c.passed } as LabSummary;
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const store = (id: string, n: number) => `soc:check:${id}#${n}`;
const chip = "rounded px-1.5 py-0.5 font-mono text-[12px] font-medium leading-none bg-[#e1e9fc] text-sky-800";
const fact = "min-w-0 bg-white px-4 py-2.5";
const factLabel = "flex items-center gap-1.5 text-[12px] text-slate-500";
const factValue = "m-0 mt-0.5 text-[14px] font-medium text-slate-900";
const focusLabel = "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent)]";

/** The questions as numbered squares: cobalt answered, green right, amber not right, an amber dot when flagged. Each jumps to its question. */
function Numbers({ items, onGo, grid = false }: { items: { tone: "open" | "done" | "right" | "wrong"; flag?: boolean }[]; onGo: (n: number) => void; grid?: boolean }) {
  const ink = { open: "bg-white text-[var(--frame-dim)] shadow-[inset_0_0_0_1px_#c3cee8]", done: "bg-[var(--accent)] text-white", right: "bg-emerald-600 text-white", wrong: "bg-amber-100 text-amber-900 shadow-[inset_0_0_0_1px_#fcd34d]" };
  const say = { open: "not answered", done: "answered", right: "right", wrong: "not right" };
  return (
    <nav aria-label="Questions" className={grid ? "grid grid-cols-5 gap-1.5" : "-mx-1 flex gap-1 overflow-x-auto px-1 pb-2 [scrollbar-width:thin] md:flex-wrap"}>
      {items.map((x, i) => (
        <button key={i} type="button" onClick={() => onGo(i + 1)} aria-label={`Question ${i + 1}, ${say[x.tone]}${x.flag ? ", flagged" : ""}`}
          className={`focus-ring relative grid shrink-0 place-items-center rounded font-mono text-[12px] font-medium tabular-nums transition-colors duration-150 ${grid ? "h-8" : "h-7 w-8 max-md:h-11 max-md:w-11"} ${ink[x.tone]}`}>
          {i + 1}
          {x.flag && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--sheet)] bg-amber-500" />}
        </button>
      ))}
    </nav>
  );
}
const side = "sticky top-[76px] hidden self-start rounded-lg border border-[var(--frame-hair)] bg-[var(--sheet)] p-3.5 @[1040px]:block";
const sideLabel = "m-0 mb-2 text-[12px] font-semibold text-[#586688]";
const cols = "grid grid-cols-1 gap-x-8 @[1040px]:grid-cols-[minmax(0,1fr)_232px]";
const jump = (dom: string) => { const el = document.getElementById(dom); el?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); (el?.querySelector<HTMLElement>("[data-kc-opt] input") ?? el)?.focus({ preventScroll: true }); };

/** What the learner is told before starting. Every line is a rule the server holds (backend/app/checks.py). */
function rules(c: CheckSummary): [string, string][] {
  const tier = c.tier === "soc100" ? "SOC 100" : "SOC 101";
  if (c.kind === "exam")
    return [
      ["list", `${c.questions} questions on every ${tier} chapter. Some ask for one answer, some for two or three: the question says how many.`],
      ["clock", `${c.minutes} minutes. The clock starts when you press Start and does not pause, also when you close the page. At zero the sitting is submitted as it stands. If the page is closed at that moment, the sitting scores 0% and still counts.`],
      ["refresh", `${c.attemptsAllowed} sittings at most, the same questions in a new order each time. Pass mark ${c.passMark}%. Your best score is kept.`],
      ["bot", "The AI mentor is off while a sitting is running. Your notes, the glossary and the playbooks stay open on the toolbar."],
      ["chart", "The result shows in My scores. It does not change your task marks or your certificate."],
      ["checkSquare", "Marked against an answer key the moment you submit. You then see each right answer and the reason."],
    ];
  return [
    ["list", `${c.questions} questions on this week's chapters. Some ask for one answer, some for two or three: the question says how many.`],
    ["refresh", `No time limit, and you can take it as often as you like. Pass mark ${c.passMark}%. Your best score is kept.`],
    ["chart", "It is practice. The result shows in My scores and does not change your task marks or your certificate."],
    ["checkSquare", "Marked against an answer key the moment you submit. You then see each right answer and the reason."],
  ];
}

export function CheckScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const { refresh, checks, rec, rows } = useDesk();
  const { openChapter } = useDeskUi();
  const known = checks.find((c) => c.id === id)!;
  const [check, setCheck] = useState<CheckSummary>(known);
  const [paper, setPaper] = useState<CheckPaper | null>(null);
  const [review, setReview] = useState<CheckReview | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [picks, setPicks] = useState<Record<string, number[]>>({});
  const [flags, setFlags] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const live = useRef({ picks, sent: false });
  useEffect(() => { live.current.picks = picks; });
  const exam = check.kind === "exam";
  const week = checkWeek(id);

  /** A sitting on screen: its picks so far come back after a reload (they live in this tab only; the server keeps none). */
  const sit = useCallback((p: CheckPaper | null) => {
    live.current.sent = false;
    setPaper(p);
    setConfirm(false);
    setLeft(p?.secondsLeft ?? null);
    let saved: { picks?: Record<string, number[]>; flags?: string[] } = {};
    try { saved = p ? JSON.parse(sessionStorage.getItem(store(id, p.attempt)) ?? "{}") : {}; } catch { /* a paper with no picks */ }
    setPicks(saved.picks ?? {});
    setFlags(saved.flags ?? []);
  }, [id]);

  useEffect(() => {
    let on = true;
    getCheck(id).then(
      (r) => { if (on) { setCheck(r.check); sit(r.paper); setLoaded(true); } },
      (e) => { if (on) { setError(e instanceof Error ? e.message : "The check did not load."); setLoaded(true); } },
    );
    return () => { on = false; };
  }, [id, sit]);

  // Each phase starts at its top, with the keyboard on its heading.
  const phase = paper ? "sitting" : review ? `review${review.attempt}` : "intro";
  useEffect(() => { if (loaded) { top.current?.closest("main")?.scrollTo(0, 0); top.current?.focus({ preventScroll: true }); } }, [phase, loaded]);

  useEffect(() => {
    if (paper) try { sessionStorage.setItem(store(id, paper.attempt), JSON.stringify({ picks, flags })); } catch { /* private mode: the picks last until a reload */ }
  }, [id, paper, picks, flags]);

  // The AI mentor's panel (study-assistant.tsx) reads this: it is off while an exam sitting is on screen. The server refuses anyway.
  useEffect(() => {
    if (!exam || !paper) return;
    document.body.dataset.examLive = "1";
    window.dispatchEvent(new Event("desk:where"));
    return () => { delete document.body.dataset.examLive; window.dispatchEvent(new Event("desk:where")); };
  }, [exam, paper]);

  const start = async () => {
    setBusy(true); setError("");
    try { const r = await startCheck(id); setReview(null); setCheck(r.check); sit(r.paper); void refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "The check did not start. Try again."); }
    finally { setBusy(false); }
  };

  const submit = useCallback(async () => {
    if (!paper || live.current.sent) return;
    live.current.sent = true;
    setBusy(true); setError("");
    try {
      const r = await submitCheck(id, paper.attempt, paper.questions.map((q) => ({ q: q.id, picks: live.current.picks[q.id] ?? [] })));
      try { sessionStorage.removeItem(store(id, paper.attempt)); } catch { /* nothing kept */ }
      setCheck(r.check); sit(null); setReview(r.review);
    } catch (e) {
      live.current.sent = false;
      setError(e instanceof Error ? e.message : "Your answers were not sent. Try again.");
      // The server closed the sitting (time ran out, or it was sent from another tab): show where the check stands now.
      await getCheck(id).then((r) => { setCheck(r.check); if (!r.paper) sit(null); }, () => {});
    } finally { setBusy(false); void refresh(); }
  }, [id, paper, refresh, sit]);

  // The clock counts from the server's seconds_left, by the tab's monotonic timer: the computer's own clock is never read.
  useEffect(() => {
    if (!paper || paper.secondsLeft === null) return;
    const from = performance.now(), total = paper.secondsLeft;
    const tick = () => { const s = Math.max(0, total - (performance.now() - from) / 1000); setLeft(s); if (s <= 0) void submit(); };
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [paper, submit]);

  const openReview = async (n: number) => {
    setBusy(true); setError("");
    try { setReview((await getCheckAttempt(id, n)).review); }
    catch (e) { setError(e instanceof Error ? e.message : "The review did not load."); }
    finally { setBusy(false); }
  };

  const head = (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-white"><Icon name={exam ? "clipboard" : "checkSquare"} size={22} /></span>
      <div className="min-w-0 flex-1 basis-[280px]">
        <h1 ref={top} tabIndex={-1} className="m-0 text-[22px] font-semibold leading-[1.25] tracking-[-0.02em] text-[#0d1526] outline-none [text-wrap:balance]">{exam ? check.title : `Week ${week} knowledge check`}</h1>
        <p className="m-0 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-600">
          <span className={chip}>{exam ? (check.tier === "soc100" ? "SOC 100" : "SOC 101") : check.id}</span>
          <span>{exam ? "Tier exam, taken at the end of the tier" : `Before week ${week} closes`}</span>
        </p>
      </div>
      <button type="button" onClick={onBack} className="desk-btn desk-btn-secondary focus-ring"><Icon name="arrowLeft" size={14} />Week {week}</button>
    </header>
  );
  const alert = error && <p role="alert" className="m-0 mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-[14px] leading-[1.5] text-amber-900">{error}</p>;
  const page = "desk-rise w-full max-w-[1480px] px-4 pb-[calc(128px+env(safe-area-inset-bottom,0px))] pt-6 sm:px-6 lg:px-8";

  if (!loaded) return <div className={page} aria-busy="true">{head}<p className="mt-6 text-[14px] text-slate-600">Opening…</p></div>;

  // ── The paper ──────────────────────────────────────────────────────────────────────────────────────────────────────
  if (paper) {
    const qs = paper.questions;
    const answered = qs.filter((q) => (picks[q.id] ?? []).length > 0).length;
    const low = left !== null && left <= 300;
    const pick = (q: CheckQuestion, i: number) => setPicks((p) => {
      const was = p[q.id] ?? [];
      return { ...p, [q.id]: q.kind === "single" ? [i] : was.includes(i) ? was.filter((x) => x !== i) : was.length < q.pick ? [...was, i].sort((a, b) => a - b) : was };
    });
    const go = (n: number) => jump(`${id}-q${n}`);
    const nums = qs.map((q) => ({ tone: (picks[q.id] ?? []).length > 0 ? "done" as const : "open" as const, flag: flags.includes(q.id) }));
    const ask = () => { if (exam || answered < qs.length) { setConfirm(true); document.querySelector("[data-kc-foot]")?.scrollIntoView({ block: "center" }); } else void submit(); };
    return (
      <article data-kc-paper={id} className="@container w-full">
        <div data-kc-bar className="sticky top-0 z-10 border-b border-[var(--frame-hair)] bg-[var(--sheet)] px-4 sm:px-6 lg:px-8">
          <div className="flex min-h-12 max-w-[1416px] flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
            <h1 ref={top} tabIndex={-1} className="m-0 flex min-w-0 items-center gap-2 text-[14px] font-semibold text-[var(--frame-ink)] outline-none">
              <span className={chip}>{exam ? (check.tier === "soc100" ? "SOC 100" : "SOC 101") : check.id}</span>
              <span className="truncate">{exam ? "Exam" : "Knowledge check"}, attempt {paper.attempt}</span>
            </h1>
            <p className="m-0 ml-auto flex items-center gap-2 text-[13px] tabular-nums text-[var(--frame-dim)]">
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-[#d2dbee] max-sm:hidden"><span className="block h-full origin-left rounded-full bg-[var(--accent)]" style={{ transform: `scaleX(${answered / qs.length})` }} /></span>
              <span data-kc-answered>{answered} of {qs.length} answered</span>
            </p>
            {left !== null && (
              <p data-kc-clock className={`m-0 flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[14px] font-semibold tabular-nums ${low ? "border-amber-300 bg-amber-50 text-amber-800" : "border-[var(--frame-hair)] bg-white text-[var(--frame-ink)]"}`} title="Time left in this sitting, counted by the server from when you started">
                <Icon name="clock" size={14} /><span className="sr-only">Time left </span>{clock(left)}
              </p>
            )}
          </div>
          {exam && <div className="@[1040px]:hidden"><Numbers items={nums} onGo={go} /></div>}
        </div>
        {/* Spoken once at five minutes and at one: the clock itself is not a live region, or it would talk every second. */}
        <p aria-live="polite" className="sr-only">{left !== null && left <= 60 ? "One minute left." : low ? "Five minutes left." : ""}</p>

        <div className={`${page} !pt-5 ${cols}`}>
          <div className="min-w-0">
          <ol className="m-0 grid list-none gap-5 p-0">
            {qs.map((q, i) => {
              const mine = picks[q.id] ?? [], full = q.kind === "multi" && mine.length >= q.pick, flag = flags.includes(q.id);
              return (
                <li key={q.id} id={`${id}-q${i + 1}`} data-kc-q={q.id} tabIndex={-1} className="scroll-mt-[124px] outline-none @[1040px]:scroll-mt-[72px] rounded-lg border border-slate-200 bg-white">
                  <fieldset className="m-0 min-w-0 border-0 p-0">
                    <legend className="float-left flex w-full items-start gap-3 px-4 pt-4">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[#e1e9fc] font-mono text-[13px] font-semibold text-sky-800">{i + 1}</span>
                      <span className="min-w-0 flex-1 pt-0.5 text-[15px] font-medium leading-[1.5] text-[#0d1526] [text-wrap:pretty]">{q.q}</span>
                    </legend>
                    <div className="clear-both px-4 pb-4 pt-3 sm:pl-[56px]">
                      {q.show && <div className="mb-3 overflow-x-auto rounded-md"><EvidencePane b={q.show} /></div>}
                      <p className="m-0 mb-2 flex flex-wrap items-center gap-x-3 text-[13px] text-slate-600">
                        <span className="font-medium text-slate-700">{q.kind === "single" ? "Choose one" : `Choose ${q.pick}`}</span>
                        {q.kind === "multi" && <span className="tabular-nums" aria-live="polite">{mine.length} of {q.pick} chosen{full ? ". Untick one to change it." : ""}</span>}
                      </p>
                      <div className="grid gap-2">
                        {q.opt.map((o, k) => {
                          const on = mine.includes(k), blocked = full && !on;
                          return (
                            <label key={k} data-kc-opt className={`flex min-h-11 items-start gap-3 rounded-lg border px-3 py-2.5 text-[14px] leading-[1.5] transition-colors duration-150 ${focusLabel} ${on ? "border-[var(--accent)] bg-[#e9effd] text-[#0d1526]" : "border-slate-200 bg-white text-slate-800"} ${blocked ? "cursor-not-allowed text-slate-500" : "cursor-pointer [@media(hover:hover)_and_(pointer:fine)]:hover:border-[#9db6f3]"}`}>
                              <input type={q.kind === "single" ? "radio" : "checkbox"} name={`${id}-${q.id}`} checked={on} disabled={blocked} onChange={() => pick(q, k)} className="mt-[3px] h-4 w-4 shrink-0 accent-[var(--accent)] outline-none" />
                              <span className="min-w-0 break-words">{o}</span>
                            </label>
                          );
                        })}
                      </div>
                      {exam && (
                        <button type="button" aria-pressed={flag} onClick={() => setFlags((f) => (flag ? f.filter((x) => x !== q.id) : [...f, q.id]))}
                          className={`focus-ring mt-3 inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150 max-md:h-11 ${flag ? "bg-amber-50 text-amber-800 shadow-[inset_0_0_0_1px_#fcd34d]" : "text-slate-600 shadow-[inset_0_0_0_1px_#cbd5e1] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-slate-50"}`}>
                          <Icon name="flag" size={14} />{flag ? "Flagged to look at again" : "Flag to look at again"}
                        </button>
                      )}
                    </div>
                  </fieldset>
                </li>
              );
            })}
          </ol>

          {alert}
          <section data-kc-foot aria-label="Submit" className={`mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border px-3.5 py-3 ${confirm ? "border-amber-300 bg-amber-50" : "border-[#c9d7f8] bg-[#e9effd]"}`}>
            {confirm ? (
              <>
                <p role="alert" className="m-0 min-w-0 flex-1 basis-[260px] text-[14px] leading-[1.5] text-slate-800">
                  <strong className="font-semibold text-[#0d1526]">Submit {exam ? "the exam" : "the check"} now?</strong>{" "}
                  {answered < qs.length ? `${qs.length - answered} of ${qs.length} ${qs.length - answered === 1 ? "question is" : "questions are"} not answered and will be marked wrong. ` : `All ${qs.length} questions are answered. `}
                  {flags.length > 0 && `${flags.length} flagged to look at again. `}
                  {exam ? "This uses one of your sittings and cannot be undone." : "You can take it again afterwards."}
                </p>
                <button type="button" onClick={() => setConfirm(false)} disabled={busy} className="desk-btn desk-btn-secondary focus-ring">Keep working</button>
                <button type="button" data-kc-submit onClick={() => void submit()} disabled={busy} className="desk-btn desk-btn-primary focus-ring">{busy ? "Sending…" : "Submit now"}</button>
              </>
            ) : (
              <>
                <p className="m-0 min-w-0 flex-1 basis-[260px] text-[14px] leading-[1.5] text-slate-700">
                  <strong className="font-semibold text-[#0d1526]">{answered} of {qs.length} answered.</strong>{" "}
                  {exam ? "You are asked once more before it is sent." : answered < qs.length ? "A question left empty is marked wrong." : "Submit to see each right answer and the reason."}
                </p>
                <button type="button" data-kc-submit onClick={ask} disabled={busy} className="desk-btn desk-btn-primary focus-ring">{busy ? "Sending…" : exam ? "Submit the exam" : "Submit"}</button>
              </>
            )}
          </section>
          </div>
          <aside aria-label="This sitting" className={side}>
            <p className={sideLabel}>Questions</p>
            <Numbers grid items={nums} onGo={go} />
            <p className="m-0 mt-3 grid gap-1 text-[12px] text-[#586688]">
              <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" />Answered, {answered}</span>
              <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-white shadow-[inset_0_0_0_1px_#c3cee8]" />Not answered, {qs.length - answered}</span>
              {exam && <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />Flagged, {flags.length}</span>}
            </p>
            <p className="m-0 mt-3 border-t border-[var(--frame-hair)] pt-3 text-[12px] leading-[1.5] text-[#586688]">{exam ? `Pass mark ${check.passMark}%. A question left empty is marked wrong.` : `Pass mark ${check.passMark}%. No time limit. A question left empty is marked wrong.`}</p>
            <button type="button" onClick={ask} disabled={busy} className="desk-btn desk-btn-primary focus-ring mt-3 w-full">{exam ? "Submit the exam" : "Submit"}</button>
          </aside>
        </div>
      </article>
    );
  }

  // ── The review of a marked attempt ─────────────────────────────────────────────────────────────────────────────────
  const again = check.open && check.attemptsLeft !== 0;
  if (review) {
    const good = review.passed;
    return (
      <article data-kc-review={id} className={`@container ${page}`}>
        {head}
        {alert}
        <section aria-label="Result" className={`mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border px-4 py-3.5 ${good ? "border-emerald-200 bg-emerald-50" : "border-amber-300 bg-amber-50"}`}>
          <p data-kc-score className={`m-0 font-mono text-[34px] font-semibold leading-none tabular-nums ${good ? "text-emerald-700" : "text-amber-800"}`}>{review.score}%</p>
          <p className="m-0 min-w-0 flex-1 basis-[240px] text-[14px] leading-[1.5] text-slate-700">
            <strong className="font-semibold text-[#0d1526]">{review.timedOut ? "The time ran out before this sitting was submitted." : good ? "Passed." : "Not passed this time."}</strong>{" "}
            Attempt {review.attempt}: {review.right} of {review.total} right. The pass mark is {check.passMark}%.
            {check.bestScore !== null && check.bestScore !== review.score && ` Your best is ${check.bestScore}%.`}
            {!good && again && (exam ? ` ${check.attemptsLeft} ${check.attemptsLeft === 1 ? "sitting" : "sittings"} left.` : " Read the reasons below, then try again.")}
          </p>
          {again && <button type="button" data-kc-again onClick={() => void start()} disabled={busy} className={`desk-btn focus-ring ${good ? "desk-btn-secondary" : "desk-btn-primary"}`}><Icon name="refresh" size={14} />{exam ? "Sit it again" : "Try again"}</button>}
          <button type="button" onClick={() => setReview(null)} className="desk-btn desk-btn-secondary focus-ring">All attempts</button>
        </section>
        <p className="m-0 mt-3"><MachineTag>Marked against the answer key · no person and no AI marks it</MachineTag></p>

        <div className={`mt-5 ${cols}`}>
        <div className="min-w-0">
        <ol className="m-0 grid list-none gap-4 p-0">
          {review.questions.map((q, i) => {
            const none = q.picked.length === 0;
            return (
              <li key={q.id} id={`${id}-r${i + 1}`} tabIndex={-1} data-kc-rq={q.id} className="scroll-mt-4 outline-none rounded-lg border border-slate-200 bg-white px-4 py-4">
                <div className="flex items-start gap-3">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-white ${q.right ? "bg-emerald-600" : "bg-amber-500"}`}><Icon name={q.right ? "check" : "x"} size={15} strokeWidth={3} /></span>
                  <div className="min-w-0 flex-1">
                    <p className={`m-0 text-[12px] font-semibold ${q.right ? "text-emerald-700" : "text-amber-800"}`}>Question {i + 1}: {q.right ? "right" : none ? "not answered" : "not right"}</p>
                    <p className="m-0 mt-0.5 text-[15px] font-medium leading-[1.5] text-[#0d1526] [text-wrap:pretty]">{q.q}</p>
                  </div>
                </div>
                <div className="mt-3 sm:pl-10">
                  {q.show && <div className="mb-3 overflow-x-auto rounded-md"><EvidencePane b={q.show} /></div>}
                  <ul className="m-0 grid list-none gap-1.5 p-0">
                    {q.opt.map((o, k) => {
                      const ok = q.correct.includes(k), mine = q.picked.includes(k);
                      return (
                        <li key={k} className={`flex flex-wrap items-start gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-[14px] leading-[1.5] ${ok ? "border-emerald-300 bg-emerald-50 text-[#0d1526]" : mine ? "border-amber-300 bg-amber-50 text-[#0d1526]" : "border-slate-200 text-slate-600"}`}>
                          <span className={`mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full ${ok ? "bg-emerald-600 text-white" : mine ? "bg-amber-500 text-white" : "shadow-[inset_0_0_0_1.5px_#cbd5e1]"}`}>{(ok || mine) && <Icon name={ok ? "check" : "x"} size={10} strokeWidth={3.5} />}</span>
                          <span className="min-w-0 flex-1 basis-[200px] break-words">{o}</span>
                          <span className="flex shrink-0 gap-1.5 text-[12px] font-medium">
                            {mine && <span className={`rounded px-1.5 py-0.5 ${ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>Your choice</span>}
                            {ok && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800">Right answer</span>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <div data-kc-why className="mt-3 border-l-2 border-[var(--accent)] pl-3">
                    <p className="m-0 text-[14px] leading-[1.55] text-slate-800"><strong className="font-semibold text-[#0d1526]">Why. </strong>{q.why}</p>
                    <p className="m-0 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-600">
                      <Icon name="book" size={13} className="text-sky-700" />
                      <span>Taught in {q.ref.taskId ?? q.ref.chapter}{q.ref.title ? `, ${q.ref.title}` : ""}: &ldquo;{q.ref.sec}&rdquo;</span>
                      <button type="button" onClick={() => openChapter(q.ref.chapter)} className="focus-ring rounded font-medium text-sky-800 underline underline-offset-2">Open the task</button>
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-5 flex flex-wrap gap-2">
          {again && <button type="button" onClick={() => void start()} disabled={busy} className="desk-btn desk-btn-primary focus-ring"><Icon name="refresh" size={14} />{exam ? "Sit it again" : "Try again"}</button>}
          <button type="button" onClick={onBack} className="desk-btn desk-btn-secondary focus-ring"><Icon name="arrowLeft" size={14} />Back to week {week}</button>
        </div>
        </div>
        <aside aria-label="This attempt" className={`${side} !top-4`}>
          <p className={sideLabel}>Attempt {review.attempt}, question by question</p>
          <Numbers grid items={review.questions.map((q) => ({ tone: q.right ? "right" as const : "wrong" as const }))} onGo={(n) => jump(`${id}-r${n}`)} />
          <p className="m-0 mt-3 grid gap-1 text-[12px] text-[#586688]">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />Right, {review.right}</span>
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-amber-100 shadow-[inset_0_0_0_1px_#fcd34d]" />Not right, {review.total - review.right}</span>
          </p>
          <p className="m-0 mt-3 border-t border-[var(--frame-hair)] pt-3 text-[12px] leading-[1.5] text-[#586688]">Each reason names the task and the section of the reading that teaches it.</p>
        </aside>
        </div>
      </article>
    );
  }

  // ── Before a sitting: the rules and the attempts so far ────────────────────────────────────────────────────────────
  const st = checkState(check);
  const band = !check.open ? { box: "border-[var(--frame-hair)] bg-[var(--sheet)]", icon: "bg-[#e3e8f3] text-[#586688]", glyph: "lock", head: "Not open yet.", text: check.whyClosed ?? "" }
    : check.attemptsLeft === 0 ? { box: "border-[var(--frame-hair)] bg-[var(--sheet)]", icon: "bg-[#e3e8f3] text-[#586688]", glyph: "check", head: "No sitting is left.", text: `Your best score is ${check.bestScore}%. Each review stays open below.` }
    : check.passed ? { box: "border-emerald-200 bg-emerald-50", icon: "bg-emerald-600 text-white", glyph: "check", head: `Passed, best ${check.bestScore}%.`, text: exam ? "You can sit it again; your best score is kept." : "You can take it again to practise; your best score is kept." }
    : { box: "border-[#c9d7f8] bg-[#e9effd]", icon: "bg-[var(--accent)] text-white", glyph: "arrowRight", head: check.bestScore !== null ? `Best so far ${check.bestScore}%.` : "Ready when you are.", text: exam ? `Pressing Start begins the ${check.minutes} minute clock.` : "Nothing in it is timed." };
  return (
    <article data-kc-intro={id} className={`@container ${page}`}>
      {head}
      {alert}
      <section aria-label="Where this stands" className={`mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border px-3.5 py-3 ${band.box}`}>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${band.icon}`}><Icon name={band.glyph} size={16} strokeWidth={2.4} /></span>
        <p className="m-0 min-w-0 flex-1 basis-[260px] text-[14px] leading-[1.5] text-slate-700"><strong className="font-semibold text-[#0d1526]">{band.head}</strong> {band.text}</p>
        {again && <button type="button" data-kc-start onClick={() => void start()} disabled={busy} className={`desk-btn focus-ring ${check.passed ? "desk-btn-secondary" : "desk-btn-primary"}`}>{busy ? "Starting…" : check.attemptsUsed ? (exam ? "Sit it again" : "Try again") : exam ? "Start the exam" : "Start"}<Icon name="arrowRight" size={14} /></button>}
      </section>

      <dl className="m-0 mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4">
        <div className={fact}><dt className={factLabel}><Icon name="list" size={13} />Questions</dt><dd className={`${factValue} tabular-nums`}>{check.questions}</dd></div>
        <div className={fact}><dt className={factLabel}><Icon name="target" size={13} />Pass mark</dt><dd className={`${factValue} tabular-nums`}>{check.passMark}%</dd></div>
        <div className={fact}><dt className={factLabel}><Icon name="refresh" size={13} />{exam ? "Sittings" : "Attempts"}</dt><dd className={factValue}>{check.attemptsAllowed === null ? "Unlimited" : `${check.attemptsLeft} of ${check.attemptsAllowed} left`}</dd></div>
        <div className={fact}><dt className={factLabel}><Icon name="clock" size={13} />Time</dt><dd className={factValue}>{check.minutes ? `${check.minutes} minutes` : "No limit"}</dd></div>
      </dl>

      <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-6 @[900px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section>
      <h2 className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">How it works</h2>
      <ul className="m-0 mt-3 grid max-w-[78ch] list-none gap-2.5 p-0">
        {rules(check).map(([icon, text]) => (
          <li key={text} className="grid grid-cols-[28px_minmax(0,1fr)] items-start gap-3 text-[14px] leading-[1.55] text-slate-700">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-[#e9effd] text-sky-800"><Icon name={icon} size={14} /></span>
            <span className="pt-0.5 [text-wrap:pretty]">{text}</span>
          </li>
        ))}
      </ul>
      </section>
      <section data-kc-covers>
        <h2 className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">What it covers</h2>
        <p className="m-0 mt-1 text-[13px] text-slate-600">{exam ? "Every chapter of these weeks. Each question names its chapter in the review." : "Only this week's chapters. Each question names its chapter in the review."}</p>
        <ul className="m-0 mt-3 list-none overflow-hidden rounded-lg border border-slate-200 p-0">
          {exam
            ? (check.tier === "soc100" ? [1, 2, 3, 4] : [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]).map((n) => (
              <li key={n} className="flex items-center gap-3 border-b border-slate-200 bg-white px-3 py-2 text-[14px] last:border-b-0"><span className={chip}>W{n}</span><span className="min-w-0 text-slate-800">{weekTitle(n)}</span></li>
            ))
            : coreOf(rec?.chapters ?? []).filter((c) => progWeek(c.tier, c.week) === week).map((c) => (
              <li key={c.id} className="flex items-start gap-3 border-b border-slate-200 bg-white px-3 py-2.5 text-[14px] last:border-b-0">
                <span className={`${chip} mt-0.5`}>{taskCode({ taskId: rows[c.id]?.taskId ?? c.taskId, n: c.n })}</span>
                <span className="min-w-0"><span className="block font-medium leading-snug text-slate-900">{taskName({ taskTitle: rows[c.id]?.taskTitle ?? c.taskTitle, title: c.title })}</span><span className="mt-0.5 block text-[13px] text-slate-600">Chapter {c.n}: {c.title}</span></span>
              </li>
            ))}
        </ul>
      </section>
      </div>

      <h2 className="m-0 mt-7 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">Your attempts</h2>
      {check.attempts.length === 0 ? <p className="m-0 mt-2 text-[14px] text-slate-600">None yet. {st.locked ? "" : "Each attempt is kept here with its review."}</p> : (
        <ul data-kc-attempts className="m-0 mt-3 list-none overflow-hidden rounded-lg border border-slate-200 p-0">
          {check.attempts.map((a) => (
            <li key={a.n} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-200 bg-white px-3 py-2 text-[14px] last:border-b-0">
              <span className="w-24 font-medium text-slate-900">Attempt {a.n}</span>
              <span className="w-28 text-[13px] tabular-nums text-slate-600">{fmtDate(a.at)}</span>
              <span className="w-28 tabular-nums text-slate-900">{a.score}%<span className="ml-2 text-[13px] text-slate-500">{a.right} of {a.total}</span></span>
              <span className={`min-w-0 flex-1 text-[13px] font-medium ${a.passed ? "text-emerald-700" : "text-amber-800"}`}>{a.timedOut ? "Time ran out" : a.passed ? "Passed" : "Not passed"}{a.score === check.bestScore && check.attempts.length > 1 ? " · best" : ""}</span>
              <button type="button" onClick={() => void openReview(a.n)} disabled={busy} className="desk-btn desk-btn-secondary focus-ring">Review</button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
