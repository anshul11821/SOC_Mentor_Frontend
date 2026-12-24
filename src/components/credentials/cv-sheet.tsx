import Link from "next/link";
import { TIERS } from "@/lib/soc";
import { fmtDate, type Cv } from "@/lib/record";
import { CERT_DISCLAIMER, tierLabel } from "./certificate-sheet";

// A printed CV's section heads: a plain line of ink over a rule.
const H = "break-after-avoid border-b border-slate-300 pb-1 text-[13px] font-semibold text-slate-900";

/** The CV as a document. Compiled from the API, never typed by the learner. Derived output: no signature, no reviewer. */
/** `ghost` (an empty CV, on the learner's own page only) draws each tier with empty rows, so the learner sees what will fill in. */
export function CvSheet({ cv, ghost = false }: { cv: Cv; ghost?: boolean }) {
  const tiers = Object.keys(TIERS).filter((t) => ghost || cv.labs.some((l) => l.tier === t));
  const s = cv.stats;
  const contact = [cv.location, cv.qualification].filter(Boolean).join(", ");
  return (
    <article className="print-area min-w-0 space-y-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-10 print:p-0">
      <header>
        <h2 style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }} className="text-[38px] font-bold leading-none tracking-tight text-slate-900">{cv.name}</h2>
        {contact && <p className="mt-2 text-[14px] text-slate-600">{contact}</p>}
        {cv.linkedin && <a href={cv.linkedin} target="_blank" rel="noopener noreferrer" className="text-[13px] text-sky-700 underline">{cv.linkedin.replace(/^https?:\/\/(www\.)?/, "")}</a>}
      </header>
      <section>
        <h3 className={H}>Summary</h3>
        <p className="mt-2 max-w-[72ch] text-[14px] leading-[1.6] text-slate-700">{cv.summary}</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          {([
            ["Tasks passed", `${s.labsPassed} of ${s.labsTotal}`],
            ["Average score", s.averagePercent === null ? "none yet" : `${Math.round(s.averagePercent)}%`],
            ["Passed first try", String(s.firstTry)],
            ["Certificates", String(cv.certificates.length)],
          ] as const).map(([k, v]) => <div key={k}><dt className="text-[12px] text-slate-500">{k}</dt><dd className="text-[15px] font-semibold tabular-nums text-slate-900">{v}</dd></div>)}
        </dl>
      </section>
      {cv.certificates.length > 0 && (
        <section>
          <h3 className={H}>Certificates</h3>
          <ul className="mt-2 space-y-1 text-[14px] leading-[1.55] text-slate-700">
            {cv.certificates.map((c) => (
              <li key={c.id}>
                <strong className="font-semibold text-slate-900">{tierLabel(c.tier)}</strong>{c.distinction && ", with distinction"}, issued {fmtDate(c.issuedAt)}, {c.status === "expired" ? "expired" : "expires"} {fmtDate(c.expiresAt)}.{" "}
                <Link href={`/verify/${c.id}`} className="text-sky-700 underline">Verify</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!cv.assessments?.length && (
        <section>
          <h3 className={H}>Capstone shift and L1 triage exam</h3>
          <ul className="divide-y divide-slate-100">
            {cv.assessments.map((a) => (
              <li key={a.id} className="break-inside-avoid py-2.5">
                <p className="flex items-baseline justify-between gap-4 text-[14px] font-medium text-slate-900"><span>{a.title}</span><span className="shrink-0 font-mono text-[12px] font-normal tabular-nums text-slate-600">{Math.round(a.score)}%</span></p>
                <p className="mt-0.5 text-[13px] leading-[1.55] text-slate-600">{a.kind === "exam" ? "Timed triage exam" : "Three-day triage shift"}. Verdict right on {a.right} of {a.total} alerts. Passed {fmtDate(a.passedAt)}.</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {tiers.map((t) => (
        <section key={t}>
          <h3 className={H}>{tierLabel(t)}</h3>
          {ghost && (
            <ul aria-hidden className="mt-2 divide-y divide-slate-100 rounded-lg border border-dashed border-slate-300 print:hidden">
              {[0, 1, 2].map((i) => (
                <li key={i} className="px-3 py-2.5" style={{ opacity: 1 - i * 0.28 }}>
                  <div className="flex items-center justify-between gap-4"><span className="h-2.5 w-2/5 rounded-[2px] bg-slate-300" /><span className="font-mono text-[12px] text-slate-500">0%</span></div>
                  <span className="mt-2 block h-2 w-3/4 rounded-[2px] bg-slate-200" />
                </li>
              ))}
            </ul>
          )}
          <ul className="divide-y divide-slate-100">
            {cv.labs.filter((l) => l.tier === t).map((l) => (
              <li key={l.chapter} className="break-inside-avoid py-2.5">
                <p className="flex items-baseline justify-between gap-4 text-[14px] font-medium text-slate-900"><span>{l.taskTitle ?? l.labTitle}</span><span className="shrink-0 font-mono text-[12px] font-normal tabular-nums text-slate-600">{Math.round((100 * l.score) / l.max)}%</span></p>
                <p className="mt-0.5 text-[13px] leading-[1.55] text-slate-600">Produced: {l.artifact.charAt(0).toLowerCase() + l.artifact.slice(1)}{l.tenant ? `. Scenario: ${l.tenant}` : ""}.</p>
                {!!l.attack?.length && <p className="mt-0.5 font-mono text-[12px] text-slate-500">ATT&amp;CK {l.attack.join(", ")}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {cv.skills.length > 0 && (
        <section>
          <h3 className={H}>MITRE ATT&amp;CK techniques practised</h3>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[12px] text-slate-700">{cv.skills.map((k) => <li key={k}>{k}</li>)}</ul>
        </section>
      )}
      <p className="border-t border-slate-200 pt-3 text-[12px] leading-snug text-slate-500">{CERT_DISCLAIMER} This CV lists only work passed on this platform.</p>
    </article>
  );
}
