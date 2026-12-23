"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { postMessage, taskCode, type ChapterOut } from "@/lib/soc";
import type { InboxItem } from "@/lib/inbox";
import { useDesk, useDeskUi } from "./desk-context";
import { GlossText } from "./gloss";

/*
 * The Inbox: each task's one message, played as a short thread, the threads apart by a hairline. A colleague needs a call;
 * the learner picks one of three replies, once. The reply is checked against the answer key, so its result wears no
 * signature and no name: it is generated, and says so.
 *
 * ponytail: the three replies are in the chapter's order for everyone; GRC Mentor shuffles them per learner. Add that
 * with a seeded order if answers start travelling between learners.
 */

function Bubble({ who, text }: { who: "you" | "them"; text: string }) {
  const mine = who === "you";
  return (
    <div className={`flex ${mine ? "justify-end" : ""}`}>
      <div className={`max-w-[86%] whitespace-pre-line rounded-xl px-3.5 py-2.5 text-[14px] leading-[1.55] ${mine ? "rounded-br-sm bg-sky-700 text-white" : "rounded-bl-sm bg-slate-100 text-slate-800"}`}>
        {mine ? text : <GlossText text={text} />}
      </div>
    </div>
  );
}

/** The sender's message after a beat of "typing": only for one not answered yet; an answered thread opens settled. */
function TypingBubble({ role, text, onDone }: { role: string; text: string; onDone: () => void }) {
  const [typing, setTyping] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => { setTyping(false); onDone(); }, 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arriving
  }, []);
  if (!typing) return <div className="desk-rise"><Bubble who="them" text={text} /></div>;
  return (
    <div className="flex" role="status" aria-label={`The ${role} is typing`}>
      <div className="flex h-10 items-center gap-1 rounded-xl rounded-bl-sm bg-slate-100 px-3.5">
        {[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-500 motion-reduce:animate-none" style={{ animationDelay: `${i * 150}ms` }} />)}
      </div>
    </div>
  );
}

function Thread({ m }: { m: InboxItem }) {
  const { refresh, loadChapter, chapters } = useDesk();
  const { chapterId, openStep, openChapter, closeWin } = useDeskUi();
  const [arrived, setArrived] = useState(m.state === "answered");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The reply just sent, shown at once; the Inbox itself catches up a moment later.
  const [sent, setSent] = useState<InboxItem["result"]>(null);
  const res = m.result ?? sent;
  const here = m.chapter === chapterId;
  const hold = chapters[m.chapter]?.message?.holdStep ?? null;

  const reply = async (pick: number) => {
    setBusy(true); setError("");
    try {
      setSent((await postMessage(m.chapter, pick)).result);
      await Promise.all([refresh(), loadChapter(m.chapter, true)]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send that reply.");
    } finally { setBusy(false); }
  };

  return (
    <article id={`msg-${m.chapter}`} aria-label={`Message from the ${m.role}, task ${m.taskId}`} className="grid scroll-mt-3 gap-4 py-5">
      <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="grid min-w-0 gap-0.5">
          <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-[14px] text-slate-600">
            <span className="font-semibold text-slate-900">Quick decision</span>
            <span>from the <span className="font-medium text-slate-900">{m.role}</span></span>
            <span className="font-mono text-[12px] font-medium text-slate-500">{m.taskId}</span>
          </p>
          <p className="m-0 text-[13px] leading-[1.5] text-slate-600">The {m.role} needs your call. It is part of {m.taskId} and worth 10 points. You reply once.</p>
        </div>
        {/* Coloured by the result: a reply that lost its points is answered, not ticked green. */}
        {res && <span data-answered={res.correct ? "best" : "not-best"} className={`inline-flex items-center gap-1 text-[13px] font-medium ${res.correct ? "text-emerald-700" : "text-amber-700"}`}><Icon name={res.correct ? "check" : "minus"} size={13} strokeWidth={3} /> Answered</span>}
      </header>

      <div className="grid gap-3">
        {res ? <Bubble who="them" text={m.text} /> : <TypingBubble role={m.role} text={m.text} onDone={() => setArrived(true)} />}
        {res && <Bubble who="you" text={m.opt[res.pick] ?? ""} />}

        {!res && arrived && (
          <div className="desk-rise pt-1">
            <p className="m-0 mb-2 text-[13px] font-medium text-slate-700">Choose your reply</p>
            <div className="grid gap-2">
              {m.opt.map((o, i) => (
                <button key={i} type="button" disabled={busy} onClick={() => reply(i)}
                  className="focus-ring flex min-h-11 w-full touch-manipulation gap-3 rounded-md border border-slate-200 bg-white px-3.5 py-2.5 text-left text-[14px] leading-[1.5] text-slate-800 transition-[background-color,border-color,transform] duration-150 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:hover:border-sky-600 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-sky-50">
                  <span className="shrink-0 font-mono text-[12px] font-medium leading-[1.75] text-slate-500">{"ABC"[i]}</span>
                  <span>{o}</span>
                </button>
              ))}
            </div>
            <p className="m-0 mt-2 text-[12px] text-slate-500">{busy ? "Sending…" : "Your first reply is the one recorded."}</p>
            {error && <p role="alert" className="m-0 mt-1 text-[13px] text-amber-800">{error}</p>}
          </div>
        )}

        <div aria-live="polite">
          {res && (
            // Generated: dotted violet outline, no fill of authority, no name, no date (the machine note).
            <div data-message-result className="grid gap-2 rounded-lg border border-dotted border-violet-400 px-3.5 py-3 text-[14px] leading-[1.55] text-slate-800">
              <p className="m-0 text-[12px] text-violet-700">Checked against the answer key. No person chose this.</p>
              <p className={`m-0 font-semibold ${res.correct ? "text-emerald-700" : "text-amber-800"}`}>
                {res.correct ? `That was the best reply. ${res.score ?? 10} of 10.` : `Not the best reply. ${res.score ?? 0} of 10. The best is ${"ABC"[res.best]}: ${m.opt[res.best]}`}
              </p>
              {res.why && <p className="m-0"><GlossText text={res.why} /></p>}
              {!!res.reasons?.length && (
                <ul className="m-0 grid list-none gap-1.5 p-0 text-[13px] text-slate-700">
                  {res.reasons.map((r, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className={`shrink-0 font-mono text-[12px] font-semibold leading-[1.7] ${i === res.best ? "text-emerald-700" : "text-slate-500"}`}>{"ABC"[i]}</span>
                      <span>{r}{i === res.pick && <span className="text-slate-500"> (your reply)</span>}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="m-0 text-[12px] text-slate-500">Your reply is saved. A reply is given once and cannot be changed.</p>
            </div>
          )}
        </div>
        {res && (
          <div className="flex justify-end">
            <button type="button" data-message-back onClick={() => { closeWin("inbox"); if (!here) openChapter(m.chapter); else if (hold) openStep(hold); }}
              className={`desk-btn focus-ring ${here && hold ? "desk-btn-primary" : "desk-btn-secondary"}`}>
              {!here ? `Open ${m.taskId}` : hold ? `Back to step ${hold}` : `Back to ${m.taskId}`}
            </button>
          </div>
        )}
      </div>

      <footer className="text-[12px] leading-[1.5] text-slate-500">A simulated message, written for this task.{m.ref && ` Guidance: ${m.ref.replace(/^Guidance:\s*/i, "")}`}</footer>
    </article>
  );
}

/** The task in hand's own message, built from the chapter when the Inbox list does not hold it (it has not loaded, or failed). */
function ownMessage(d: ChapterOut | undefined): InboxItem | null {
  const t = d?.chapter.task;
  const m = d?.message;
  if (!d || !t?.msg?.text || !t.msg.opt || !m || m.state === "locked") return null;
  return { chapter: d.chapter.id, taskId: t.id ?? `Ch. ${d.chapter.n}`, taskTitle: t.title, role: t.msg.role, text: t.msg.text, opt: t.msg.opt, ref: t.msg.ref, at: m.at, state: m.state, result: m.result, releasedAt: 0 };
}

/** Toolbar › Inbox: every message that has arrived, newest first. It opens on the one the task in hand is waiting for. */
export function Inbox() {
  const { inbox, chapters } = useDesk();
  const { chapterId } = useDeskUi();
  const own = ownMessage(chapters[chapterId]);
  const list = inbox?.messages ?? [];
  const all = own && !list.some((m) => m.chapter === own.chapter) ? [own, ...list] : list;
  useEffect(() => {
    document.getElementById(`msg-${chapterId}`)?.scrollIntoView({ block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on opening: a reply must not move the thread being read
  }, []);
  if (!all.length) {
    const d = chapters[chapterId];
    const msg = d?.chapter.task?.msg;
    return (
      <p data-inbox-empty className="m-0 p-4 text-[14px] leading-[1.55] text-slate-600">
        {d && msg
          ? `No messages yet. In ${taskCode({ taskId: d.chapter.task?.id, n: d.chapter.n })} one arrives when you reach step ${msg.at}, from the ${msg.role}. Your reply is worth 10 of the task's ${d.lab.max} points, and you reply once.`
          : "No messages yet. One arrives part way through each task."}
      </p>
    );
  }
  return <div className="divide-y divide-slate-200 bg-white px-4">{all.map((m) => <Thread key={m.chapter} m={m} />)}</div>;
}

/** On the step a message holds: who it is from, why it matters now, and the way to it. */
export function MessageNotice({ data, n }: { data: ChapterOut; n: number }) {
  const { openWin } = useDeskUi();
  const m = data.message;
  const waiting = m?.state === "waiting" && m.holdStep === n;
  return (
    <div role="status" aria-live="polite">
      {waiting && (
        <div data-message-notice className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 sm:px-5">
          <Icon name="inbox" size={16} className="shrink-0 text-amber-700" />
          <p className="m-0 min-w-[180px] flex-1 text-[14px] leading-[1.5] text-amber-900">
            <strong className="font-semibold">New message from the {data.chapter.task?.msg?.role ?? "team"}.</strong> It is a separate part of this task, worth 10 points. Reply in the Inbox before you answer this step.
          </p>
          <button type="button" onClick={() => openWin("inbox")} className="desk-btn desk-btn-primary focus-ring">Open the Inbox</button>
        </div>
      )}
    </div>
  );
}
