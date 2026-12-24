import type { ReactNode } from "react";
import Link from "next/link";
import { TACTICS } from "@/app/app/reports/attack-tactics";
import { TIERS } from "@/lib/soc";
import { fmtDate, type Cv } from "@/lib/record";
import { CERT_DISCLAIMER, tierLabel } from "./certificate-sheet";

/** The CV's techniques under their ATT&CK tactic, in the matrix's order. One the list does not hold still shows, by its id. */
export function byTactic(skills: string[]): [string, [string, string][]][] {
  const known = TACTICS.map(([t, xs]): [string, [string, string][]] => [t, xs.filter(([id]) => skills.includes(id))]);
  const seen = new Set(known.flatMap(([, xs]) => xs.map(([id]) => id)));
  return [...known, ["Other techniques", skills.filter((s) => !seen.has(s)).map((s): [string, string] => [s, ""])] as [string, [string, string][]]].filter(([, xs]) => xs.length);
}

/** One part of the CV: its name in the margin, its content beside it. On a phone the name sits above. */
function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-8 gap-y-2 border-t border-slate-300 pt-4 sm:grid-cols-[136px_minmax(0,1fr)] print:grid-cols-[128px_minmax(0,1fr)]">
      <div className="break-after-avoid"><h3 className="text-[15px] font-semibold leading-[1.35] text-[#2747ab]">{title}</h3>{note && <p className="text-[13px] text-slate-600">{note}</p>}</div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const ROWS = "divide-y divide-slate-200 [&>li]:break-inside-avoid [&>li]:py-3 [&>li:first-child]:pt-0 [&>li:last-child]:pb-0";
/** One line of work: what it was, its score, and the detail under it. */
const Entry = ({ title, score, children }: { title: string; score: number; children: ReactNode }) => (
  <li>
    <p className="flex items-baseline justify-between gap-5 text-[15px] font-semibold leading-[1.35] text-slate-900"><span>{title}</span><span className="shrink-0 font-mono text-[14px] font-medium tabular-nums">{Math.round(score)}%</span></p>
    <div className="mt-0.5 text-[14px] leading-[1.5] text-slate-700">{children}</div>
  </li>
);
/** "Your beacon analysis" is said to the learner; a CV is read by somebody else. */
const produced = (a: string) => { const t = a.replace(/^your\s+/i, ""); return t.charAt(0).toLowerCase() + t.slice(1); };

/**
 * The CV as a document. Compiled from the API, never typed by the learner. Derived output: no signature, no reviewer.
 * `ghost` (an empty CV, on the learner's own page only) draws each tier with empty rows, so the learner sees what will fill in.
 */
export function CvSheet({ cv, ghost = false }: { cv: Cv; ghost?: boolean }) {
  const tiers = Object.keys(TIERS).filter((t) => ghost || cv.labs.some((l) => l.tier === t));
  const s = cv.stats;
  const contact = [cv.location, cv.qualification].filter(Boolean);
  return (
    <article data-block className="print-area min-w-0 space-y-6 rounded-md border border-slate-200 bg-white p-5 shadow-[0_18px_36px_-24px_rgba(20,31,66,0.45)] sm:p-10 print:p-0 print:[zoom:0.86]">
      <header className="flex flex-col justify-between gap-x-10 gap-y-2 border-t-[5px] sm:flex-row sm:items-end print:flex-row print:items-end border-[#2747ab] pt-5 [print-color-adjust:exact]">
        <h2 style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }} className="min-w-0 text-[42px] font-bold leading-[0.95] tracking-tight text-slate-900 [overflow-wrap:anywhere] sm:text-[52px]">{cv.name}</h2>
        {(contact.length > 0 || cv.linkedin) && (
          <div className="text-[14px] leading-[1.5] text-slate-700 sm:max-w-[42%] sm:shrink-0 sm:text-right print:text-right">
            {contact.map((x) => <p key={x}>{x}</p>)}
            {cv.linkedin && <a href={cv.linkedin} target="_blank" rel="noopener noreferrer" className="break-all text-sky-700 underline underline-offset-2">{cv.linkedin.replace(/^https?:\/\/(www\.)?/, "")}</a>}
          </div>
        )}
      </header>
      <Part title="Summary">
        <p className="max-w-[72ch] text-[15px] leading-[1.6] text-slate-800">{cv.summary}</p>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 print:grid-cols-4">
          {([
            ["Tasks passed", `${s.labsPassed} of ${s.labsTotal}`],
            ["Average score", s.averagePercent === null ? "None yet" : `${Math.round(s.averagePercent)}%`],
            ["Passed first try", String(s.firstTry)],
            ["Certificates", String(cv.certificates.length)],
          ] as const).map(([k, v]) => <div key={k} className="flex flex-col-reverse"><dt className="mt-1 text-[13px] text-slate-600">{k}</dt><dd className="font-mono text-[20px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-slate-900">{v}</dd></div>)}
        </dl>
      </Part>
      {cv.certificates.length > 0 && (
        <Part title="Certificates">
          <ul className={ROWS}>
            {cv.certificates.map((c) => (
              <li key={c.id} className="text-[14px] leading-[1.5] text-slate-700">
                <p className="text-[15px] font-semibold text-slate-900">{tierLabel(c.tier)}{c.distinction && ", with distinction"}</p>
                Issued {fmtDate(c.issuedAt)}, {c.status === "expired" ? "expired" : "expires"} {fmtDate(c.expiresAt)}. <Link href={`/verify/${c.id}`} className="font-medium text-sky-700 underline underline-offset-2">Verify</Link>
                <span className="block break-all font-mono text-[13px] text-slate-600">{c.id}</span>
              </li>
            ))}
          </ul>
        </Part>
      )}
      {!!cv.assessments?.length && (
        <Part title="Capstone shift and L1 triage exam">
          <ul className={ROWS}>
            {cv.assessments.map((a) => (
              <Entry key={a.id} title={a.title} score={a.score}>{a.kind === "exam" ? "Timed triage exam" : "Three-day triage shift"}. Verdict right on {a.right} of {a.total} alerts. Passed {fmtDate(a.passedAt)}.</Entry>
            ))}
          </ul>
        </Part>
      )}
      {tiers.map((t) => {
        const labs = cv.labs.filter((l) => l.tier === t);
        return (
          <Part key={t} title={tierLabel(t)} note={labs.length ? `${labs.length} ${labs.length === 1 ? "task" : "tasks"} passed` : "No task passed yet"}>
            {ghost && (
              <ul aria-hidden className="divide-y divide-slate-200 rounded-lg border border-dashed border-slate-300 print:hidden">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-4"><span className="h-2.5 rounded-[2px] bg-slate-300" style={{ width: `${46 - i * 8}%` }} /><span className="font-mono text-[13px] text-slate-500">0%</span></div>
                    <span className="mt-2.5 block h-2 rounded-[2px] bg-slate-200" style={{ width: `${74 - i * 9}%` }} />
                  </li>
                ))}
              </ul>
            )}
            <ul className={ROWS}>
              {labs.map((l) => (
                <Entry key={l.chapter} title={l.taskTitle ?? l.labTitle} score={(100 * l.score) / l.max}>
                  Produced: {produced(l.artifact)}{l.tenant ? `. Scenario: ${l.tenant}` : ""}.
                  {!!l.attack?.length && <span className="block font-mono text-[13px] text-slate-600">ATT&amp;CK {l.attack.join(", ")}</span>}
                </Entry>
              ))}
            </ul>
          </Part>
        );
      })}
      {cv.skills.length > 0 && (
        <Part title="MITRE ATT&CK techniques practised">
          <dl className="space-y-2.5 text-[14px] leading-[1.5]">
            {byTactic(cv.skills).map(([tactic, xs]) => (
              <div key={tactic} className="break-inside-avoid">
                <dt className="font-semibold text-slate-900">{tactic}</dt>
                <dd className="text-slate-700">{xs.map(([id, name], i) => <span key={id}>{i > 0 && ", "}{name} <span className="whitespace-nowrap font-mono text-[13px] text-slate-600">{id}</span></span>)}</dd>
              </div>
            ))}
          </dl>
        </Part>
      )}
      <p className="border-t border-slate-300 pt-3 text-[13px] leading-[1.5] text-slate-600">{CERT_DISCLAIMER} This CV lists only work passed on this platform.</p>
    </article>
  );
}
