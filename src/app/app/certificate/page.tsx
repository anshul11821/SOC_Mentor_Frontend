"use client";

import { useState } from "react";
import Link from "next/link";
import { PageHead, ErrorState, EmptyState, RowLink, SectionHead, Stat, Status, CountUp, LIST } from "@/components/app/page-bits";
import { useCertificates } from "@/components/app/use-record";
import { CertStage, CertificateSheet, CERT_DISCLAIMER, tierLabel, certStats } from "@/components/credentials/certificate-sheet";
import { ShareMenu, type ShareItem } from "@/components/credentials/share-menu";
import { PRINT_CSS } from "@/components/credentials/public-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { Bar } from "@/components/ui/primitives";
import { btnPrimary } from "@/components/ui/forms";
import { chapterHref } from "@/lib/desk";
import { fmtDate, type Certificate } from "@/lib/record";

// One sheet on one page: pinned to the paper's corner, whatever the app shell around it measures.
const CERT_PRINT = "@media print{.cert-sheet{width:1123px !important;height:794px !important}.cert-stage{position:static !important}.print-area{position:fixed !important}html,body{height:100% !important;overflow:hidden !important}}";

const TEXT = { issued: "text-emerald-700", expired: "text-amber-800", preview: "text-slate-500" };

/** What the tier's certificate needs: its tasks and, for SOC 101, the capstone and the L1 triage exam (`also`). */
const needs = (c: Certificate) => ({ total: c.chapters + c.also.length, met: c.passed + c.also.filter((q) => q.passed).length });
const chipText = (c: Certificate) => {
  const n = needs(c);
  return c.status === "issued" ? "Issued" : c.status === "expired" ? "Expired" : `Preview, ${n.total - n.met} of ${n.total} ${c.also.length ? "requirements" : "tasks"} to go`;
};
/** "every task, the capstone shift and the L1 triage exam", or "every task" for a tier with neither. */
const needsWords = (c: Certificate) => ["every task", ...c.also.map((q) => (q.kind === "exam" ? "the L1 triage exam" : "the capstone shift"))].join(", ").replace(/, ([^,]*)$/, " and $1");

function Requirements({ c }: { c: Certificate }) {
  const missing = c.chapters - c.passed;
  const n = needs(c);
  return (
    <section className="cert-noprint" aria-label="Requirements">
      <SectionHead title="What it needs">
        <span className="font-mono tabular-nums">{n.met} of {n.total}</span> passed now
      </SectionHead>
      <p className="mb-3 max-w-[72ch] text-[13px] leading-[1.55] text-slate-600">
        {needsWords(c).replace(/^e/, "E")} in {tierLabel(c.tier)} passed.
        {c.status !== "preview" && missing > 0 && " You started a task again since the certificate was issued. The certificate stays valid, but this list shows where that task stands now."}
        {c.status !== "preview" && c.also.some((q) => !q.passed) && " This certificate was issued before the capstone and the L1 triage exam counted towards it. It stays valid."}
      </p>
      <ul className={LIST}>
        {c.also.map((q) => (
          <RowLink key={q.id} href={chapterHref(q.id)} code={q.id} title={q.kind === "exam" ? "L1 triage exam" : "Capstone shift"} sub={`Week ${q.week}: ${q.title}`}>
            <span className="flex items-center gap-3">
              {!q.passed && <span className="text-[12px] text-slate-600">{q.inProgress ? "In progress" : q.attemptsLeft === null ? "" : `${q.attemptsLeft} ${q.kind === "exam" ? (q.attemptsLeft === 1 ? "sitting" : "sittings") : q.attemptsLeft === 1 ? "attempt" : "attempts"} left`}</span>}
              <Status tone={q.passed ? "green" : "mute"}>{q.passed ? "Passed" : "Not passed"}</Status>
            </span>
          </RowLink>
        ))}
        {c.requirements.map((r) => (
          <RowLink key={r.chapter} href={chapterHref(r.chapter)} code={r.taskId} title={r.taskTitle ?? r.labTitle} sub={r.title}>
            <span className="flex items-center gap-3">
              <span className="font-mono text-[12px] tabular-nums text-slate-600">{Math.round(r.score)} of {r.max}</span>
              <Status tone={r.passed ? "green" : "mute"}>{r.passed ? "Passed" : "Not passed"}</Status>
            </span>
          </RowLink>
        ))}
      </ul>
    </section>
  );
}

function share(c: Certificate): ShareItem[] {
  const url = c.verifyUrl ?? "";
  const d = c.issuedAt ? new Date(c.issuedAt * 1000) : null;
  const e = c.expiresAt ? new Date(c.expiresAt * 1000) : null;
  const addToProfile = () => {
    const p = new URLSearchParams({
      startTask: "CERTIFICATION_NAME", name: `${tierLabel(c.tier)} · Alert triage tasks`, organizationName: "socmentor",
      issueYear: String(d?.getFullYear() ?? ""), issueMonth: String((d?.getMonth() ?? 0) + 1),
      ...(e ? { expirationYear: String(e.getFullYear()), expirationMonth: String(e.getMonth() + 1) } : {}),
      certUrl: url, certId: c.id ?? "",
    });
    window.open("https://www.linkedin.com/profile/add?" + p, "_blank", "noopener,width=720,height=640");
  };
  const feed = () => window.open("https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(url), "_blank", "noopener,width=680,height=620");
  return [
    // An expired certificate is not offered to a profile or feed as a current credential.
    ...(c.status === "issued" ? [
      { id: "li", icon: "linkedin", label: "Add to LinkedIn profile", sub: "Licenses & Certifications", hl: true, onClick: addToProfile },
      { id: "feed", icon: "send", label: "Share to LinkedIn feed", sub: "Post that you passed", onClick: feed },
    ] satisfies ShareItem[] : []),
    { id: "copy", icon: "link", label: "Copy verification link", sub: url, copy: url },
    { id: "print", icon: "download", label: "Print or save as PDF", sub: "A4 landscape", onClick: () => window.print() },
  ];
}

/** The sheet before it is earned: the same lines, empty, so the learner sees what will be issued. */
function GhostSheet({ c }: { c: Certificate }) {
  return (
    <div data-block aria-hidden className="cert-noprint flex min-h-[300px] sm:aspect-[1000/707] flex-col rounded-xl border border-dashed border-slate-300 bg-white p-3 sm:p-5">
      <div className="flex flex-1 flex-col items-center rounded-lg border border-slate-200 px-6 py-6 text-center sm:px-12 sm:py-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-slate-500">socmentor · certificate of completion</p>
        <div className="flex flex-1 flex-col items-center justify-center">
          <p className="text-[14px] text-slate-500">This certifies that</p>
          <p className="mt-1 text-[26px] font-bold leading-tight text-slate-900 sm:text-[34px]" style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}>{c.name}</p>
          <p className="mt-3 text-[14px] text-slate-500">passed every task in <span className="font-semibold text-slate-700">{tierLabel(c.tier)}</span></p>
        </div>
        <div className="grid w-full grid-cols-5 gap-4 text-left font-mono text-[11px] text-slate-500">
          {["Started", "Issued", "Expires", "Certificate id"].map((k, i) => (
            <div key={k} className={i === 3 ? "col-span-2" : ""}><p className="uppercase tracking-wider">{k}</p><span className="mt-1.5 block h-2 w-3/4 rounded-[2px] bg-slate-200" /></div>
          ))}
        </div>
        <div className="mt-4 flex w-full items-end justify-between gap-6">
          <span className="block h-2 w-1/2 rounded-[2px] bg-slate-200" />
          <span className="grid h-16 w-16 place-items-center rounded border border-dashed border-slate-300 font-mono text-[11px] text-slate-500">QR</span>
        </div>
      </div>
    </div>
  );
}

function Panel({ c }: { c: Certificate }) {
  if (c.status === "preview" || !c.id || !c.verifyUrl) {
    return (
      <div className="space-y-10">
        <div className="grid items-start gap-x-8 gap-y-6 min-[1400px]:grid-cols-[minmax(0,1fr)_320px]">
          <GhostSheet c={c} />
          <section data-block className="cert-noprint rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">{tierLabel(c.tier)} is not earned yet</h2>
            <div className="mt-3"><Stat label="tasks passed" value={<CountUp value={c.passed} />} of={c.chapters} /></div>
            <div className="mt-3" role="img" aria-label={`${c.passed} of ${c.chapters} tasks passed`}><Bar pct={(100 * c.passed) / c.chapters} draw /></div>
            <h3 className="mt-4 text-[13px] font-semibold text-slate-900">Still to do</h3>
            <ul data-cert-missing className="mt-1.5 list-disc space-y-1 pl-4 text-[13px] leading-[1.55] text-slate-700">
              {c.missing.map((m) => <li key={m}>{m}</li>)}
            </ul>
            <p className="mt-3 text-[13px] leading-[1.55] text-slate-600">When nothing is left on this list, the certificate is issued to you here.</p>
            <Link href="/app/desk" className={`${btnPrimary} mt-4 max-sm:w-full`}>Go to the desk</Link>
          </section>
        </div>
        <Requirements c={c} />
      </div>
    );
  }
  const facts = { chapters: c.chapters, startedAt: c.startedAt, issuedAt: c.issuedAt, expiresAt: c.expiresAt, distinction: c.distinction, expired: c.status === "expired" };
  return (
    // Phone: status and Share, the sheet, then the list. Wide: the sheet with the facts beside it, the list under both.
    <div className="grid items-start gap-x-8 gap-y-8 min-[1400px]:grid-cols-[minmax(0,1fr)_320px]">
      <aside data-block className="cert-noprint rounded-xl border border-slate-200 bg-white p-5 min-[1400px]:col-start-2 min-[1400px]:row-start-1" aria-label="Certificate details">
        <div className="flex items-center justify-between gap-3">
          <p className={`flex items-center gap-2 text-[14px] font-semibold ${TEXT[c.status]}`}>
            <span aria-hidden className={`h-2 w-2 rounded-full ${c.status === "expired" ? "bg-amber-500" : "bg-emerald-500"}`} />{chipText(c)}
          </p>
          <ShareMenu title="Share certificate" items={share(c)} />
        </div>
        <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-[13px]">
          {certStats(facts).map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="shrink-0 text-slate-600">{k}</dt><dd className="text-right font-mono text-[13px] text-slate-900">{v}</dd></div>)}
        </dl>
        <div className="border-t border-slate-100 pt-4">
          <Stat label="tasks passed now" value={c.passed} of={c.chapters} />
          <div className="mt-3" role="img" aria-label={`${c.passed} of ${c.chapters} tasks passed now`}><Bar pct={(100 * c.passed) / c.chapters} /></div>
          {c.passed < c.chapters && (
            <p className="mt-3 text-[13px] leading-[1.55] text-slate-600">This certificate was issued when every task was passed. The count above is your record today, so it can be lower after work is reset. The certificate stands.</p>
          )}
        </div>
        {c.status === "expired" && (
          <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] leading-[1.55] text-amber-900">
            This certificate lapsed on {fmtDate(c.expiresAt)}. The work was done, and the verification link still says so, marked as expired.
          </p>
        )}
      </aside>
      <style>{PRINT_CSS("size: A4 landscape; margin: 0") + CERT_PRINT}</style>
      <div className="min-w-0 min-[1400px]:col-start-1 min-[1400px]:row-start-1">
        <CertStage>
          <CertificateSheet name={c.name} tier={c.tier} id={c.id} verifyUrl={c.verifyUrl} {...facts} />
        </CertStage>
      </div>
      <div className="min-w-0 min-[1400px]:col-span-2"><Requirements c={c} /></div>
    </div>
  );
}

export default function CertificatePage() {
  const q = useCertificates();
  const [pick, setPick] = useState<string | null>(null);
  const certs = q.data;
  // The first earned tier opens by default.
  const tier = pick ?? certs?.find((c) => c.earned)?.tier ?? certs?.[0]?.tier;
  const cur = certs?.find((c) => c.tier === tier);

  return (
    <div className="page-shell space-y-6 !pb-36">
      <div className="cert-noprint space-y-5">
        <PageHead title="Certificates">
          One certificate per tier, issued when every task in it is passed. SOC 101 also needs a passed capstone shift and a passed L1 triage exam. It lasts 3 years. Anyone with the link can check it. {CERT_DISCLAIMER}
        </PageHead>
        {certs && certs.length > 1 && (
          <div role="tablist" aria-label="Tier" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 [scrollbar-width:none]">
            {certs.map((c) => (
              <button key={c.tier} role="tab" aria-selected={c.tier === tier} onClick={() => setPick(c.tier)}
                className={`focus-ring pressable -mb-px flex min-h-11 min-w-0 flex-1 flex-col sm:flex-none items-start justify-center border-b-2 px-3 py-2 text-left text-[14px] font-medium transition-colors duration-150 ${c.tier === tier ? "border-sky-700 text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
                {tierLabel(c.tier)}
                <span className={`text-[12px] font-normal ${TEXT[c.status]}`}>{chipText(c)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {q.failed && <ErrorState message={q.message} onRetry={q.retry} />}
      {q.loading && <div className="animate-pulse space-y-4"><Skeleton className="h-9 w-2/3" /><Skeleton className="aspect-[1000/707] w-full max-w-[1000px] rounded-xl" /></div>}
      {certs && !certs.length && <EmptyState title="No certificates are available yet">Pass the tasks of a tier to earn its certificate.</EmptyState>}
      {cur && <div role="tabpanel"><Panel c={cur} /></div>}
    </div>
  );
}
