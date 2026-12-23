"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PrimaryBtn } from "@/components/ui/forms";
import { Icon } from "@/components/ui/icon";
import { PRODUCT } from "@/lib/legal";

// Each clause restates part of /terms or /privacy in a sentence. The full pages are linked under the clauses (new
// tab, so the form keeps what was typed). Change a clause here when the page it restates changes.
const TERMS = [
  { title: "Training, not advice", body: `${PRODUCT} is a training programme. Its tasks are a simulation built on invented data. Nothing in it is professional security, legal or incident-response advice, and it does not promise me a job.` },
  { title: "My own work", body: "Everything I submit is my own. I will not share answers or publish the answer keys. A certificate obtained that way may be withdrawn." },
  { title: "Automatic checking", body: "My answers are checked automatically against an answer key. A written answer may also carry a labelled AI mark. No person reviews my work, and a result can be wrong." },
  { title: "The certificate", body: `A certificate is a training credential from ${PRODUCT}. It is not an accredited qualification, a licence or a vendor certification.` },
  { title: "One account, one person", body: "My account is for me alone. I give my real name, which appears on my certificate, and I keep my password to myself." },
  { title: "Data and privacy", body: `${PRODUCT} stores my account, my profile and my answers to run the programme and to build my record, CV and certificate, as the Privacy Policy describes.` },
  { title: "Fair use", body: "I accept the Terms of Service. My account may be suspended if I break them." },
];

/** The key terms, each ticked before the agreement counts. */
export function TermsModal({ onClose, onAccept }: { onClose: () => void; onAccept: () => void }) {
  const [checked, setChecked] = useState<boolean[]>(() => TERMS.map(() => false));
  const count = checked.filter(Boolean).length;
  const all = count === TERMS.length;

  // Escape closes it, and the page behind does not scroll while it is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0d1526]/45 p-0 sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="terms-title">
      <div
        className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-xl bg-white shadow-[0_12px_32px_-12px_rgba(13,21,38,0.28)] motion-safe:animate-[popIn_.2s_cubic-bezier(0.23,1,0.32,1)] sm:max-h-[85vh] sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 pb-4 pt-5 sm:px-6">
          <div>
            <h2 id="terms-title" className="text-[18px] font-semibold tracking-[-0.01em] text-slate-900">The key terms</h2>
            <p className="mt-1 text-[14px] text-slate-600">Tick each one to accept and continue.</p>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close" className="focus-ring -mr-1 -mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-md text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 sm:h-9 sm:w-9">
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="px-5 pb-2 pt-3.5 sm:px-6">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-slate-600">Accepted</span>
            <span role="status" className={`font-mono tabular-nums ${all ? "text-emerald-700" : "text-slate-900"}`}>{count} of {TERMS.length}</span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full transition-[width] duration-200 ease-out ${all ? "bg-emerald-600" : "bg-sky-700"}`} style={{ width: `${(count / TERMS.length) * 100}%` }} />
          </div>
        </div>

        <div className="flex-1 divide-y divide-slate-200 overflow-y-auto px-2 pb-2 sm:px-3">
          {TERMS.map((t, i) => {
            const on = checked[i];
            return (
              <button
                key={t.title}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
                className={`focus-ring group flex w-full items-start gap-3 rounded-md px-3 py-3 text-left transition-colors duration-150 ${on ? "bg-sky-50" : "hover:bg-slate-50"}`}
              >
                {/* ponytail: a styled span, not an <input>: the whole row is the checkbox */}
                <span aria-hidden="true" className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border transition-colors duration-150 ${on ? "border-sky-700 bg-sky-700 text-white" : "border-slate-400 bg-white"}`}>
                  {on && <Icon name="check" size={12} strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-slate-900">{t.title}</span>
                  <span className="mt-0.5 block text-[14px] leading-[1.5] text-slate-600">{t.body}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-slate-200 px-5 py-4 sm:px-6">
          <p className="mb-3 text-[13px] text-slate-600">
            Read the full{" "}
            <Link href="/terms" target="_blank" className="focus-ring rounded font-medium text-sky-700 underline underline-offset-2">Terms of Service</Link>
            {" "}and{" "}
            <Link href="/privacy" target="_blank" className="focus-ring rounded font-medium text-sky-700 underline underline-offset-2">Privacy Policy</Link>
            {" "}(each opens in a new tab).
          </p>
          <PrimaryBtn type="button" disabled={!all} onClick={onAccept} className="focus-ring w-full">
            {all ? "Accept and continue" : "Tick every term to continue"}
          </PrimaryBtn>
        </div>
      </div>
    </div>
  );
}
