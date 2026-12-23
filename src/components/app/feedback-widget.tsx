"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { btnPrimary, btnSecondary } from "@/components/ui/forms";
import { listReports, NOTE_MAX, NOTE_MIN, sendReport, shrinkImage, type MyReport } from "@/lib/feedback";

const day = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

/**
 * Report a problem: a note, the page the learner is on (sent for them), an optional screenshot they pick or paste
 * (Win+Shift+S then Ctrl+V), and their own earlier reports with open or closed. It sits inside the assistant dock
 * (study-assistant.tsx), so there is one corner button, and it is the whole dock when the assistant is off.
 * ponytail: no "I am stuck" option, because API.md documents no STUCK marker; add one when the API does.
 */
export function ReportProblem() {
  const [note, setNote] = useState("");
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [mine, setMine] = useState<MyReport[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const loadMine = () => listReports().then(setMine, () => {});
  useEffect(() => { void loadMine(); }, []);

  const attach = async (file: File | null | undefined) => {
    if (!file) return;
    setError("");
    try {
      setShot(await shrinkImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "We could not read that image.");
    }
  };

  const send = async () => {
    if (note.trim().length < NOTE_MIN || busy) return;
    setBusy(true);
    setError("");
    try {
      await sendReport(note, window.location.pathname + window.location.hash, shot);
      setSent(true);
      setNote("");
      setShot(null);
      void loadMine();
    } catch (e) {
      // The server's own sentence, including the hourly limit.
      setError(e instanceof Error && e.message ? e.message : "That could not be sent. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div onPaste={(e) => void attach(Array.from(e.clipboardData.files)[0])} className="flex flex-col gap-3">
      {sent && (
        <p role="status" className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
          <Icon name="checkCircle" size={16} /> Thanks. We have your report and read every one.
        </p>
      )}
      <label htmlFor="report-note" className="text-[13px] font-medium text-slate-900">What went wrong, or what would you change?</label>
      <textarea
        id="report-note"
        value={note}
        onChange={(e) => { setNote(e.target.value); setSent(false); }}
        maxLength={NOTE_MAX}
        rows={5}
        className="w-full resize-none rounded-md border border-slate-300 bg-white p-3 text-[16px] leading-[1.55] text-slate-900 placeholder:text-slate-500 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/25 md:text-[14px]"
      />
      <div className="-mt-1 text-right font-mono text-[12px] tabular-nums text-slate-500">{note.trim().length} of {NOTE_MAX} (at least {NOTE_MIN})</div>

      {shot ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot} alt="The screenshot that will be sent" className="w-full rounded-md border border-slate-200" />
          <button onClick={() => setShot(null)} aria-label="Remove the screenshot" className="focus-ring absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-md bg-slate-900/80 text-white hover:bg-slate-900">
            <Icon name="x" size={13} />
          </button>
        </div>
      ) : (
        <button onClick={() => fileRef.current?.click()} className={btnSecondary}>
          <Icon name="camera" size={14} /> Add a screenshot, or paste one
        </button>
      )}
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ""; }} />

      <p className="text-[12px] leading-[1.5] text-slate-500">Sent with your note: the page you are on, and a screenshot only if you add one. We do not send your name or email in the text.</p>
      {error && <p role="alert" className="text-[13px] text-rose-700">{error}</p>}
      <button onClick={send} disabled={busy || note.trim().length < NOTE_MIN} className={btnPrimary}>
        {busy ? "Sending..." : "Send report"}
      </button>

      {mine.length > 0 && (
        <details className="border-t border-slate-200 pt-3 text-[13px] text-slate-700">
          <summary className="focus-ring cursor-pointer rounded-sm font-medium text-slate-900">Your past reports ({mine.length})</summary>
          <ul className="mt-2 max-h-52 divide-y divide-slate-200 overflow-y-auto">
            {mine.map((r) => (
              <li key={r.id} className="py-2">
                <span className="block text-[12px] text-slate-500">{day(r.createdAt)} · {r.status === "closed" ? "Closed" : "Open"}</span>
                <span className="line-clamp-3 break-words">{r.note}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
