"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CountUp } from "@/components/app/count-up";
import { Icon } from "@/components/icon";
import { resetLab, sealed, submitTask, taskCode, taskName, type ChapterOut } from "@/lib/soc";
import { fmtDate, type RecordChapter, type ScoreItem } from "@/lib/record";
import { REPLY_FIRST } from "@/lib/inbox";
import { WEEK, progWeek, coreOf } from "@/lib/desk";
import { useDesk, useDeskUi } from "./desk-context";
import depth from "./desk-depth.module.css";

const pts = (n: number) => (Math.round(n * 10) / 10).toString();
/** Which step fails the task when answered wrong, as a sentence with a leading space; empty on a task with no such step. */
export const autoFail = (ch: ChapterOut["chapter"]) => {
  const ns = ch.lab.steps.filter((s) => s.critical).map((s) => s.n);
  if (!ns.length) return "";
  return ns.length === 1 ? ` Step ${ns[0]} is an automatic fail: answer it wrong and you fail the task, whatever the total.`
    : ` Steps ${ns.slice(0, -1).join(", ")} and ${ns[ns.length - 1]} are automatic fails: answer one wrong and you fail the task, whatever the total.`;
};
/** The pass rule, the same before sealing and after: the mark, and the automatic fail only on a task that has one. */
const passRule = ({ chapter: ch, lab }: ChapterOut) => `${Math.ceil((lab.passMark * lab.max) / 100)} or more.${autoFail(ch)}`;

/** The chapter whose task asks for a portfolio (T4.2): the learner's own written answers are offered as a file. */
const WRITE_UP = "V0-C08";

/** The written answers as Markdown: each step's question, then the learner's words. No marks and nothing from the key. */
export function writeUpText({ chapter: ch, results }: ChapterOut, code: string): string {
  const parts = ch.lab.steps.flatMap((s) => {
    const said = s.kind === "write" ? results[s.n]?.detail.answer : undefined;
    return typeof said === "string" && said.trim() ? [`## Step ${s.n}: ${s.t}\n\n${said.trim()}`] : [];
  });
  return parts.length ? `# ${code}: ${ch.task?.title ?? ch.title}\n\n${parts.join("\n\n")}\n` : "";
}

function WriteUp({ data, code, className }: { data: ChapterOut; code: string; className: string }) {
  const text = data.chapter.id === WRITE_UP ? writeUpText(data, code) : "";
  if (!text) return null;
  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: `${code}-write-up.md` }).click();
    URL.revokeObjectURL(url);
  };
  return <button type="button" data-write-up onClick={save} className={className}>Download my write-up</button>;
}

/** "This seals your work. Continue?": takes the place of the button just pressed. Amber, because it cannot be undone. */
function ConfirmBar({ message, yes, busy, onYes, onNo }: { message: string; yes: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // It opens at the foot of the sheet, beside the dock: brought to the middle of its scroller once.
  useEffect(() => { ref.current?.scrollIntoView({ block: "center" }); }, []);
  return (
    <div ref={ref} role="alertdialog" aria-label={message} className="desk-rise flex basis-full flex-wrap items-center gap-x-3 gap-y-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-[14px] text-amber-900">
      <span className="min-w-0 flex-1 basis-full font-medium sm:basis-0">{message}</span>
      <button type="button" autoFocus disabled={busy} onClick={onYes} className="desk-btn desk-btn-primary focus-ring disabled:opacity-60">{busy ? "Submitting…" : yes}</button>
      <button type="button" disabled={busy} onClick={onNo} className="desk-btn desk-btn-secondary focus-ring">Not yet</button>
    </div>
  );
}

/**
 * The foot of the task sheet. Until the task is submitted it says what is still missing and
 * holds the Submit button; no running total is shown as a result. Submitting seals the task and releases the score:
 * the footer then holds the result, how it was made, and the way on.
 */
export function Submit({ data, onStep, onChapter }: { data: ChapterOut; onStep: (n: number) => void; onChapter: (id: string) => void }) {
  const { chapter: ch, lab } = data;
  const { rec, rows, refresh, loadChapter, setChapter } = useDesk();
  const { openWin } = useDeskUi();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Sealed by this press, with the learner looking: only then is the result brought to them.
  const [now, setNow] = useState(false);
  const code = taskCode({ taskId: rows[ch.id]?.taskId ?? ch.task?.id, n: ch.n });
  const mine = rec?.chapters.find((c) => c.id === ch.id);

  if (sealed(lab)) return <Sealed now={now} data={data} code={code} mine={mine} onStep={onStep} onChapter={onChapter} />;

  const left = lab.steps - lab.done;
  const subs = ch.task?.subs ?? [];
  // What the Inbox reply is worth: the task's total less its steps. Nothing on a task with no message.
  const msgPts = ch.task?.msg ? lab.max - ch.lab.steps.reduce((n, x) => n + x.pts, 0) : 0;
  const first = lab.done + 1;
  const held = data.message?.state === "waiting";
  // A waiting button always says why, naming the next thing to do.
  const why = left
    ? `Next: step ${first}. ${held && data.message?.holdStep === first ? REPLY_FIRST : lab.done ? "Read its evidence, then check your answer." : "Read the chapter, then answer it."}`
    : data.canSubmit ? "" : data.submitWhy ?? (held ? REPLY_FIRST : "");

  const submit = async () => {
    setBusy(true); setError("");
    try {
      const res = await submitTask(ch.id);
      setNow(true);
      setChapter({ ...data, lab: res.lab, canSubmit: false, submitWhy: null });
      await Promise.all([refresh(), loadChapter(ch.id, true)]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit the task.");
    } finally { setBusy(false); setSure(false); }
  };

  return (
    <footer aria-label="Submit" className="scroll-mt-16 flex flex-wrap items-start justify-between gap-x-6 gap-y-4 border-t border-slate-200 pt-5">
      <div className="grid min-w-0 flex-1 basis-[280px] gap-1.5">
        <h2 className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{left ? `${left} ${left === 1 ? "step" : "steps"} left before you can submit` : "Every step is answered."}</h2>
        <div aria-live="polite">
          {why && (
            <p data-submit-why className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-slate-700">
              <span>{why}</span>
              {why.includes(REPLY_FIRST) && <button type="button" onClick={() => openWin("inbox")} className="focus-ring rounded font-medium text-sky-700 underline underline-offset-2">Open Mail</button>}
              {left > 0 && !why.includes(REPLY_FIRST) && <button type="button" onClick={() => onStep(lab.done ? first : 0)} className="focus-ring rounded font-medium text-sky-700 underline underline-offset-2">{lab.done ? `Open step ${first}` : "Read the chapter"}</button>}
            </p>
          )}
        </div>
        {!!subs.length && (
          <p data-produces className="m-0 text-[13px] leading-[1.5] text-slate-600">
            This task produces: {subs.map((x, i) => <span key={x.code}>{i > 0 && ", "}<span className="font-mono text-[12px] font-medium text-slate-900">{x.code}</span> {x.name}</span>)}. {subs.length === 1 ? "It is" : "They are"} put together from your answers; there is nothing to upload.
          </p>
        )}
        <WriteUp data={data} code={code} className="desk-btn desk-btn-secondary focus-ring justify-self-start max-sm:justify-self-stretch" />
        <p data-seal-rule className="m-0 text-[13px] leading-[1.5] text-slate-600">Submitting seals this task and releases your score out of {lab.max}{msgPts > 0 ? `: ${lab.max - msgPts} from the steps, ${msgPts} from your Mail reply` : ""}. You pass at {passRule(data)}</p>
        {error && <p role="alert" className="m-0 text-[14px] text-amber-800">{error}</p>}
      </div>
      {sure ? (
        <ConfirmBar busy={busy} message={`Submitting seals ${code} and shows your score. You cannot change these answers afterwards. Submit it?`} yes="Yes, submit and seal" onYes={submit} onNo={() => setSure(false)} />
      ) : (
        <button type="button" data-submit disabled={!data.canSubmit} onClick={() => setSure(true)} className="desk-btn desk-btn-primary focus-ring max-sm:basis-full">
          Submit task
        </button>
      )}
    </footer>
  );
}

/** How the score was made: each step and the reply, its worth, what it earned and why anything was lost. */
function ScoreRows({ items, data, onStep }: { items: (ScoreItem & { n?: number | null })[]; data: ChapterOut; onStep: (n: number) => void }) {
  const { chapter: ch, lab } = data;
  const { openWin } = useDeskUi();
  const link = "focus-ring rounded font-medium text-sky-700 underline underline-offset-2";
  /** On a task not passed, a lost row's way back: the step's explanation, and each reading section its `src` names. The reply's row opens the Inbox. */
  const back = (it: ScoreItem & { n?: number | null }) => {
    if (lab.passed || it.earned >= it.worth) return null;
    const s = ch.lab.steps.find((x) => (it.n ? x.n === it.n : x.t === it.label));
    const secs = [...new Set((s?.src ?? []).flatMap((x) => (x.k === "read" ? [x.sec] : [])))].map((sec) => [sec, ch.read.findIndex((r) => r.h === sec)] as const).filter(([, i]) => i >= 0);
    return (
      <span data-lost-links className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
        {s && <button type="button" onClick={() => onStep(s.n)} className={link}>Step {s.n}: see the explanation</button>}
        {secs.map(([sec, i]) => <button key={sec} type="button" onClick={() => openWin(`read:${i}`)} className={link}>Read again: {sec}</button>)}
        {it.kind === "msg" && <button type="button" onClick={() => openWin("inbox")} className={link}>See your reply</button>}
      </span>
    );
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-[13px] leading-[1.5]">
        <caption className="sr-only">How the score was made</caption>
        <thead>
          <tr className="text-[12px] text-slate-500">
            <th scope="col" className="pb-1.5 pr-3 font-normal">Step or reply</th>
            <th scope="col" className="whitespace-nowrap pb-1.5 pr-3 text-right font-normal">Worth (of {lab.max})</th>
            <th scope="col" className="pb-1.5 pr-4 text-right font-normal">Earned</th>
            <th scope="col" className="pb-1.5 font-normal max-sm:hidden">Why points were lost</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i} className="border-t border-slate-200 align-top">
              <th scope="row" className="max-w-[340px] py-2 pr-3 text-left font-normal text-slate-800">{it.label}{it.earned < it.worth && <span className="mt-0.5 block text-[12px] text-slate-600 sm:hidden">{it.lostWhy || "Not met"}</span>}<span className="sm:hidden">{back(it)}</span></th>
              <td className="py-2 pr-3 text-right font-mono tabular-nums text-slate-600">{pts(it.worth)}</td>
              <td className={`py-2 pr-4 text-right font-mono tabular-nums ${it.earned >= it.worth ? "text-emerald-700" : "text-amber-800"}`}>{pts(it.earned)}</td>
              <td className="py-2 text-slate-700 max-sm:hidden">{it.earned >= it.worth ? <span className="text-slate-500">Nothing lost</span> : it.lostWhy || "Not met"}{back(it)}</td>
            </tr>
          ))}
          <tr className="border-t border-slate-300 font-semibold text-slate-900">
            <td className="py-2 pr-3">Score<span className="mt-0.5 block text-[12px] font-normal text-slate-600 sm:hidden">You pass at {lab.passMark}%: {passRule(data)}</span></td>
            <td className="py-2 pr-3 text-right font-mono tabular-nums">{lab.max}</td>
            <td className="py-2 pr-4 text-right font-mono tabular-nums">{pts(lab.score)}</td>
            <td className="py-2 text-[13px] font-normal text-slate-600 max-sm:hidden">You pass at {lab.passMark}%: {passRule(data)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The sealed task: when it went in, the result, how it was made, what it lets the learner say, and the way on. */
function Sealed({ now, data, code, mine, onStep, onChapter }: { now: boolean; data: ChapterOut; code: string; mine?: RecordChapter; onStep: (n: number) => void; onChapter: (id: string) => void }) {
  const { chapter: ch, lab, results } = data;
  const { rec, rows, loadChapter, refresh } = useDesk();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const verdict = useRef<HTMLDivElement>(null);
  const pass = Math.ceil((lab.passMark * lab.max) / 100);
  // CountUp counts whole numbers, so a tenth stands beside it.
  const [whole, tenth] = pts(lab.score).split(".");
  // Sealed just now: the stamp and the verdict together where the window holds both, else the result with its table.
  useEffect(() => {
    const el = verdict.current;
    if (!now || !el) return;
    const stamp = document.querySelector("[data-stage-band] [data-now]");
    const both = !!stamp?.getClientRects().length && el.getBoundingClientRect().bottom - stamp.getBoundingClientRect().top < innerHeight - 220;
    el.scrollIntoView({ block: both ? "end" : "start", behavior: still() ? "auto" : "smooth" });
  }, [now]);
  const noun = ch.task ? "task" : "lab";
  const Noun = ch.task ? "Task" : "Lab";
  const when = mine?.submittedAt ?? rows[ch.id]?.submittedAt ?? mine?.finishedAt;
  // The record's rows once it has them; until then the same table from the answers on the desk.
  const items: ScoreItem[] = mine?.items?.length ? mine.items
    : ch.lab.steps.filter((s) => s.pts > 0).map((s) => ({ n: s.n, label: `Step ${s.n}: ${s.t}`, kind: s.kind, worth: s.pts, earned: results[s.n]?.score ?? 0, lostWhy: results[s.n]?.reveal.why }));

  const again = async () => {
    if (!window.confirm(`Start this ${noun} again? Your answers to it are cleared and the attempt is counted.`)) return;
    setBusy(true); setError("");
    try {
      await resetLab(ch.id);
      await Promise.all([loadChapter(ch.id, true), refresh()]);
      // The button that cleared the task goes with it: the keyboard lands on the first step of the fresh attempt.
      requestAnimationFrame(() => document.querySelector<HTMLElement>('button[data-step="0"]')?.focus());
    } catch (e) { setError(e instanceof Error ? e.message : `Could not reset the ${noun}.`); } finally { setBusy(false); }
  };

  // The way on: the next task, and when this one closed its week, the next week (GRC Mentor's NextWeek).
  const next = rec?.chapters.find((c) => c.id === data.next);
  const week = progWeek(ch.tier, ch.week);
  const weekDone = !!rec && coreOf(rec.chapters).filter((c) => progWeek(c.tier, c.week) === week).every((c) => sealed(c.id === ch.id ? lab : c.lab));
  const nextWeek = next ? progWeek(next.tier, next.week) : 0;
  const nextRow = next && { taskId: rows[next.id]?.taskId ?? next.taskId, n: next.n, taskTitle: rows[next.id]?.taskTitle ?? next.taskTitle, title: next.title };

  return (
    // One result, top to bottom: the verdict, how the score was made, what it lets you say, and the way on.
    <footer aria-label="Result" className="scroll-mt-16 grid gap-6 border-t border-slate-200 pt-5">
      <section aria-live="polite">
        <div ref={verdict} className="scroll-mb-[88px] scroll-mt-20 flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-5">
          <p aria-hidden data-score className="m-0 flex shrink-0 items-baseline gap-1.5 text-[14px] text-slate-600"><span data-now={now || undefined} style={{ minWidth: `calc(${pts(lab.score).length} * (1ch - 0.04em))` }} className={`${depth.score} text-right font-mono text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-slate-900 max-sm:text-[32px]`}>{now ? <><CountUp value={+whole} />{tenth && `.${tenth}`}</> : pts(lab.score)}</span>of {lab.max}</p>
          <div className="min-w-0 flex-1 basis-[200px] sm:flex-none">
            <h2 data-result className={`m-0 flex flex-wrap items-center gap-x-2.5 text-[18px] font-semibold tracking-[-0.01em] ${lab.passed ? "text-emerald-700" : "text-rose-700"}`}>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-white ${lab.passed ? "bg-emerald-600" : "bg-rose-600"}`}><Icon name={lab.passed ? "check" : "x"} size={12} strokeWidth={3.5} /></span>
              <span>{lab.passed ? `${Noun} passed` : `${Noun} not passed`}<span className="sr-only">, {pts(lab.score)} of {lab.max}</span>{lab.autofail && ", automatic fail"}</span>
            </h2>
            <p className="m-0 mt-1 text-[13px] leading-[1.5] text-slate-600">
              <Icon name="lock" size={13} className="mr-1.5 inline-block align-[-2px] text-slate-500" />{code} is sealed{when ? `, submitted ${fmtDate(when)}` : ""}{data.tries > 0 && `, attempt ${data.tries + 1}`}
            </p>
          </div>
          {/* The score against the pass line, on one bar the length of the task's points. */}
          <div data-pass-bar className="relative h-8 min-w-0 flex-1 basis-[240px] text-[12px] leading-none text-slate-600">
            <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap tabular-nums" style={{ left: `${(pass / lab.max) * 100}%` }}>Pass {pass}</span>
            <span aria-hidden className="absolute inset-x-0 bottom-1 h-2 overflow-hidden rounded-full bg-slate-200">
              <span className={`block h-full origin-left ${now ? "draw-once" : ""} ${lab.passed ? "bg-emerald-600" : "bg-rose-600"}`} style={{ transform: `scaleX(${lab.score / lab.max})` }} />
            </span>
            <span aria-hidden className="absolute bottom-0 h-4 w-0.5 -translate-x-1/2 bg-slate-900" style={{ left: `${(pass / lab.max) * 100}%` }} />
          </div>
        </div>
        <p className="m-0 mt-2.5 max-w-[72ch] text-[14px] leading-[1.55] text-slate-700">
          {lab.autofail
            ? `You got a critical step wrong: a high-severity true positive closed or not escalated, or a containment choice that leaves the attacker in. In this programme that fails the ${noun} whatever the total.`
            : items.every((it) => it.earned >= it.worth) ? "Full marks: nothing was lost on any step or on your reply."
              : lab.passed ? "The table shows why points were lost: the reasons are what a senior analyst would have cited." : `The pass mark is ${lab.passMark}%. Read why points were lost, in the table, before you try again.`}
        </p>
        <div className="mt-4"><ScoreRows items={items} data={data} onStep={onStep} /></div>
        {/* Generated: a platform figure, so it wears the provenance line and no name, no signature. */}
        <p className="m-0 mt-3 w-fit rounded-md border border-dotted border-violet-400 px-2 py-1 text-[12px] text-violet-700">Worked out by the platform from your answers. No person marked it.</p>
      </section>

      {ch.task && (
        // What the task lets the learner say, from the task's own skill line, deliverables and techniques, and nothing else.
        <section data-interview aria-label="What you can now say in an interview" className="border-t border-slate-200 pt-5">
          <h2 className="m-0 text-[14px] font-semibold text-slate-900">What you can now say in an interview</h2>
          <p className="m-0 mt-1.5 max-w-[72ch] text-[15px] leading-[1.6] text-slate-900">{ch.task.skill}</p>
          {!!ch.task.subs.length && <p className="m-0 mt-1.5 max-w-[72ch] text-[14px] leading-[1.55] text-slate-700">You produced: {ch.task.subs.map((x) => x.name).join(", ")}{ch.tenant ? `, for ${ch.tenant}` : ""}.</p>}
          {!!ch.attack?.length && <p className="m-0 mt-1.5 max-w-[72ch] text-[14px] leading-[1.55] text-slate-700">ATT&amp;CK techniques you worked with: <span className="font-mono text-[13px]">{ch.attack.join(", ")}</span>.</p>}
          {!lab.passed && <p className="m-0 mt-1.5 text-[13px] text-slate-600">This attempt did not pass, so say what you practised, not that you passed it.</p>}
        </section>
      )}

      <div className="grid gap-3 border-t border-slate-200 pt-5">
        {next && nextRow && (
          <p data-next className="m-0 max-w-[72ch] text-[14px] leading-[1.55] text-slate-700 [text-wrap:pretty]">
            {weekDone && nextWeek !== week ? (
              <><span className="font-semibold text-slate-900">Week {week} is complete.</span> Week {nextWeek} is on the calendar for {fmtDate(rec!.startedAt + (nextWeek - 1) * WEEK)}, and you can start it now. Dates lock nothing.</>
            ) : (
              <><span className="font-semibold text-slate-900">{taskCode(nextRow)} is open.</span> {taskName(nextRow)}{next?.extra ? " (extra practice, not required)" : ""}</>
            )}
          </p>
        )}
        {error && <p role="alert" className="m-0 text-[14px] text-amber-800">{error}</p>}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {next && nextRow && (
            <button type="button" onClick={() => onChapter(next.id)} className="desk-btn desk-btn-primary focus-ring">
              {weekDone && nextWeek !== week ? `Start week ${nextWeek}` : `Open ${taskCode(nextRow)}`}
            </button>
          )}
          <WriteUp data={data} code={code} className="desk-btn desk-btn-secondary focus-ring" />
          <button type="button" disabled={busy} onClick={again} className="desk-btn desk-btn-secondary focus-ring disabled:opacity-50">Start the {noun} again</button>
          <Link href="/app/submissions" className="focus-ring rounded text-[13px] font-medium text-sky-700 underline underline-offset-2">See it on My Submissions</Link>
          {ch.task && <Link href="/app/cv" className="focus-ring rounded text-[13px] font-medium text-sky-700 underline underline-offset-2">See your CV</Link>}
        </div>
      </div>
    </footer>
  );
}
