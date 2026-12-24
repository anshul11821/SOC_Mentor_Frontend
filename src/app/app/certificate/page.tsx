"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ErrorState, EmptyState, RowLink, SectionHead, Status, CountUp, LIST } from "@/components/app/page-bits";
import { BandFact, Block, Leaf, PageBand } from "@/components/app/page-band";
import { useCertificates, useRecord } from "@/components/app/use-record";
import { CertStage, CertificateSheet, CERT_DISCLAIMER, tierLabel, certStats } from "@/components/credentials/certificate-sheet";
import { Seal } from "@/components/credentials/seal";
import { ShareList, type ShareItem } from "@/components/credentials/share-list";
import { PRINT_CSS } from "@/components/credentials/public-shell";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { chapterHref } from "@/lib/desk";
import { labState } from "@/lib/soc";
import { fmtDate, type CertQueue, type CertRequirement, type Certificate } from "@/lib/record";

// One sheet on one page: pinned to the paper's corner, whatever the app shell around it measures.
const CERT_PRINT = "@media print{.cert-sheet{width:1123px !important;height:794px !important}.cert-stage{position:static !important}.print-area{position:fixed !important}html,body{height:100% !important;overflow:hidden !important}}";

const TEXT = { issued: "text-emerald-700", expired: "text-amber-800", preview: "text-slate-600" };
const CARD = "cert-noprint rounded-xl border border-slate-200 bg-white";
const CARD_HEAD = "text-[18px] font-semibold tracking-[-0.01em] text-slate-900";
/** A list of rows, two to a row where its own container is wide. */
const PAIRS = "@[1000px]:grid @[1000px]:grid-cols-2 @[1000px]:divide-y-0 @[1000px]:[&>li:nth-child(n+3)]:border-t @[1000px]:[&>li:nth-child(odd)]:border-r [&>li]:border-slate-200";
const CODE = "w-[50px] shrink-0 rounded-md border border-slate-200 bg-slate-50 py-0.5 text-center font-mono text-[12px] font-medium text-slate-700";

/** What the tier's certificate needs: its tasks and, for SOC 101, the capstone and the L1 triage exam (`also`). */
const needs = (c: Certificate) => ({ total: c.chapters + c.also.length, met: c.passed + c.also.filter((q) => q.passed).length });
const chipText = (c: Certificate) => {
  const n = needs(c);
  return c.status === "issued" ? "Issued" : c.status === "expired" ? "Expired" : `Preview, ${n.total - n.met} of ${n.total} ${c.also.length ? "requirements" : "tasks"} to go`;
};
/** "every task, the capstone shift and the L1 triage exam", or "every task" for a tier with neither. */
const needsWords = (c: Certificate) => ["every task", ...c.also.map((q) => (q.kind === "exam" ? "the L1 triage exam" : "the capstone shift"))].join(", ").replace(/, ([^,]*)$/, " and $1");

/** `submitted` tells a task that fell short from one not handed in. An API without it sends neither: any score then counts. */
const triedOf = (r: CertRequirement & { submitted?: boolean }) => r.submitted ?? r.score > 0;
const queueName = (q: CertQueue) => (q.kind === "exam" ? "L1 triage exam" : "Capstone shift");
const left = (q: CertQueue) => (q.passed ? "" : q.inProgress ? "In progress" : q.attemptsLeft === null ? "" : `${q.attemptsLeft} ${q.kind === "exam" ? (q.attemptsLeft === 1 ? "sitting" : "sittings") : q.attemptsLeft === 1 ? "attempt" : "attempts"} left`);
/** Where one task stands. Not submitted yet, it says how far it has got in the words every other page uses ("Step 5 of 6"). */
function ReqStatus({ r }: { r: CertRequirement }) {
  const lab = useRecord().rec?.chapters.find((c) => c.id === r.chapter)?.lab;
  const open = !r.passed && !triedOf(r) && lab ? labState(lab) : null;
  return <Status tone={r.passed ? "green" : triedOf(r) ? "amber" : open?.tone ?? "mute"} className="!text-[13px]">{r.passed ? "Passed" : triedOf(r) ? "Not passed" : open?.label ?? "Not submitted"}</Status>;
}

/** One task of a preview's list: its title in full, the chapter it belongs to, and where it stands. */
function Need({ r }: { r: CertRequirement }) {
  return (
    <li>
      <Link href={chapterHref(r.chapter)} className="row-link focus-ring flex min-h-11 items-start gap-3.5 px-5 py-2.5 no-underline focus-visible:outline-offset-[-2px]">
        <span className={`${CODE} mt-px`}>{r.taskId ?? r.chapter}</span>
        <span className="min-w-0 flex-1">
          <span className="row-title block text-[15px] font-medium leading-[1.35] text-slate-900 transition-colors duration-150">{r.taskTitle ?? r.labTitle}</span>
          <span className="mt-0.5 flex items-baseline justify-between gap-x-4 text-[13px] text-slate-600 max-sm:flex-wrap">
            <span className="min-w-0 truncate max-sm:w-full">{r.title}</span>
            <span className="flex shrink-0 items-baseline gap-2.5">{triedOf(r) && <span className="font-mono tabular-nums">{Math.round(r.score)} of {r.max}</span>}<ReqStatus r={r} /></span>
          </span>
        </span>
      </Link>
    </li>
  );
}

/** A preview's tasks: what is still to pass first, then what is already in hand. Two to a row where there is room. */
function Tasks({ c }: { c: Certificate }) {
  const groups = [["To pass", c.requirements.filter((r) => !r.passed)], ["Passed", c.requirements.filter((r) => r.passed)]] as const;
  return (
    <div className="@container">
      {groups.map(([name, rows]) => rows.length > 0 && (
        <div key={name} className="[&:not(:first-child)>h3]:border-t">
          <h3 className="flex justify-between border-b border-slate-200 bg-slate-50 px-5 py-1.5 text-[13px] font-semibold text-slate-700">{name}<span className="font-mono font-medium tabular-nums">{rows.length}</span></h3>
          <ul className={`divide-y divide-slate-100 ${PAIRS}`}>{rows.map((r) => <Need key={r.chapter} r={r} />)}</ul>
        </div>
      ))}
    </div>
  );
}

/** Every requirement of an issued certificate and where it stands now, two to a row where there is room. */
function Requirements({ c }: { c: Certificate }) {
  const missing = c.chapters - c.passed;
  const grown = c.chapters > (c.issuedChapters ?? c.chapters); // tasks were added to the tier after this was issued
  const n = needs(c);
  return (
    <section className="cert-noprint @container" aria-label="Requirements">
      <SectionHead title={<span className="text-[18px]">What it was issued on</span>}>
        <span className="font-mono tabular-nums">{n.met} of {n.total}</span> passed now
      </SectionHead>
      <p className="mb-3 max-w-[90ch] text-[14px] leading-[1.55] text-slate-600">
        {needsWords(c).replace(/^e/, "E")} in {tierLabel(c.tier)} passed.
        {missing > 0 && (grown ? " Tasks were added to this tier after the certificate was issued. The certificate stays valid, and this list shows where every task stands now." : " You started a task again since the certificate was issued. The certificate stays valid, but this list shows where that task stands now.")}
        {c.also.some((q) => !q.passed) && " This certificate was issued before the capstone and the L1 triage exam counted towards it. It stays valid."}
      </p>
      <ul className={`${LIST} ${PAIRS}`}>
        {c.also.map((q) => (
          <RowLink key={q.id} href={chapterHref(q.id)} code={q.id} title={queueName(q)} sub={`Week ${q.week}: ${q.title}`}>
            <span className="flex items-center gap-3">
              {left(q) && <span className="text-[13px] text-slate-600">{left(q)}</span>}
              <Status tone={q.passed ? "green" : "mute"} className="!text-[13px]">{q.passed ? "Passed" : "Not passed"}</Status>
            </span>
          </RowLink>
        ))}
        {c.requirements.map((r) => (
          <RowLink key={r.chapter} href={chapterHref(r.chapter)} code={r.taskId} title={r.taskTitle ?? r.labTitle} sub={r.title}>
            <span className="flex items-center gap-3">
              <span className="font-mono text-[13px] tabular-nums text-slate-600">{Math.round(r.score)} of {r.max}</span>
              <ReqStatus r={r} />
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
      { id: "li", icon: "linkedin", label: "Add to LinkedIn profile", sub: "Licenses & Certifications", onClick: addToProfile },
      { id: "feed", icon: "send", label: "Share to LinkedIn feed", sub: "Post that you passed", onClick: feed },
    ] satisfies ShareItem[] : []),
    { id: "copy", icon: "link", label: "Copy verification link", sub: url, copy: url },
    { id: "print", icon: "download", label: "Print or save as PDF", sub: "A4 landscape", onClick: () => window.print() },
  ];
}

/** The capstone and the L1 triage exam of a preview: the two things SOC 101 asks for beside its tasks. */
const Assessments = ({ c }: { c: Certificate }) => (
  <ul className="divide-y divide-slate-100 border-t border-slate-200" aria-label="Beside the tasks">
    {c.also.map((q) => (
      <li key={q.id}>
        <Link href={chapterHref(q.id)} className="row-link focus-ring flex items-start gap-3.5 px-5 py-3 no-underline focus-visible:outline-offset-[-2px]">
          <span className={`${CODE} mt-px`}>{q.id}</span>
          <span className="min-w-0 flex-1">
            <span className="row-title block text-[15px] font-medium text-slate-900 transition-colors duration-150">{queueName(q)}</span>
            <span className="block text-[13px] leading-[1.45] text-slate-600">Week {q.week}{q.title !== queueName(q) && `: ${q.title}`}</span>
            <span className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-[13px] text-slate-600"><Status tone={q.passed ? "green" : "mute"} className="!text-[13px]">{q.passed ? "Passed" : "Not passed"}</Status>{left(q)}</span>
          </span>
          <Icon name="chevronRight" size={16} className="row-go mt-0.5 shrink-0 text-slate-400" />
        </Link>
      </li>
    ))}
  </ul>
);

/** What an issued certificate says and does, from the same rules the sheet prints. */
const TERMS: [string, string][] = [
  ["Pass mark", "80% on each task"],
  ["Valid for", "3 years from the day it is issued"],
  ["With distinction", "Every task 90% or more, none started again"],
  ["To check it", "Anyone with the link or the QR code can"],
];

/** The sheet's own small print again, for a phone, where the sheet is drawn too small to read it, and for a screen reader, which skips the sheet of a preview. */
const Small = () => <p className="cert-noprint lg:sr-only text-[13px] leading-[1.55] text-slate-600">{CERT_DISCLAIMER}</p>;
const Two = ({ children }: { children: ReactNode }) => <div className="@container"><div className="grid grid-cols-1 items-start gap-6 @[1080px]:grid-cols-[minmax(0,1fr)_minmax(400px,34%)] @[1080px]:gap-8">{children}</div></div>;

function Panel({ c, next }: { c: Certificate; /** Another tier still to earn, opened from here. */ next?: ReactNode }) {
  if (c.status === "preview" || !c.id || !c.verifyUrl) {
    const long = c.chapters > 10; // too many tasks to stand beside the sheet: they get the full width under it
    return (
      <section aria-label="Requirements" className="cert-noprint space-y-5">
        {/* One column: the sheet, what is left to do, then the terms. Two: the terms go under the sheet. */}
        <Two>
          <div className="contents @[1080px]:block @[1080px]:min-w-0 @[1080px]:space-y-5">
            <div aria-hidden data-block className="min-w-0">
              <CertStage><CertificateSheet name={c.name} tier={c.tier} id={null} verifyUrl={null} chapters={c.chapters} startedAt={c.startedAt} issuedAt={null} expiresAt={null} distinction={false} passed={c.passed} /></CertStage>
            </div>
            {!long && (
              <dl data-block className={`${CARD} order-2 grid grid-cols-2 gap-x-6 gap-y-4 px-5 py-4 lg:grid-cols-4`}>
                {TERMS.map(([k, v]) => <div key={k}><dt className="text-[13px] text-slate-600">{k}</dt><dd className="mt-0.5 text-[15px] font-medium leading-[1.4] text-slate-900">{v}</dd></div>)}
              </dl>
            )}
            <div className="order-3"><Small /></div>
          </div>
          <div data-block className={`${CARD} order-1 min-w-0 overflow-hidden`}>
            <div className="px-5 pb-4 pt-5">
              <h2 className={CARD_HEAD}>Still to do for {tierLabel(c.tier)}</h2>
              <ul data-cert-missing className="mt-2 space-y-1 text-[15px] leading-[1.5] text-slate-700">
                {c.missing.map((m) => <li key={m} className="flex gap-2.5"><span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-sky-700" />{m}</li>)}
              </ul>
              <p className="mt-2 text-[14px] leading-[1.5] text-slate-600">When nothing is left on this list, the certificate is issued to you here.</p>
            </div>
            {c.also.length > 0 && <Assessments c={c} />}
            {long ? (
              <dl className="border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-[14px]">
                {TERMS.map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-1.5"><dt className="shrink-0 text-slate-600">{k}</dt><dd className="text-right text-slate-900">{v}</dd></div>)}
              </dl>
            ) : <div className="border-t border-slate-200"><Tasks c={c} /></div>}
          </div>
        </Two>
        {long && <div data-block className={`${CARD} overflow-hidden`}><Tasks c={c} /></div>}
      </section>
    );
  }
  const facts = { chapters: c.issuedChapters ?? c.chapters, startedAt: c.startedAt, issuedAt: c.issuedAt, expiresAt: c.expiresAt, distinction: c.distinction, expired: c.status === "expired" };
  return (
    <div className="space-y-10">
      <style>{PRINT_CSS("size: A4 landscape; margin: 0") + CERT_PRINT}</style>
      <Two>
        <div className="min-w-0 space-y-5">
          <CertStage>
            <CertificateSheet name={c.name} tier={c.tier} id={c.id} verifyUrl={c.verifyUrl} {...facts} />
          </CertStage>
          <Small />
        </div>
        <aside data-block className={`${CARD} overflow-hidden`} aria-label="Certificate details">
          <h2 className={`${CARD_HEAD} flex items-center gap-2.5 px-5 pb-3 pt-5`}>
            <span aria-hidden className={`grid h-6 w-6 place-items-center rounded-full text-white ${c.status === "expired" ? "bg-amber-500" : "bg-emerald-600"}`}><Icon name={c.status === "expired" ? "clock" : "check"} size={14} strokeWidth={2.6} /></span>
            {chipText(c)}: {tierLabel(c.tier)}
          </h2>
          {c.status === "expired" && (
            <p className="mx-5 mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[14px] leading-[1.55] text-amber-900">
              This certificate lapsed on {fmtDate(c.expiresAt)}. The work was done, and the verification link still says so, marked as expired.
            </p>
          )}
          <dl className="mx-5 divide-y divide-slate-100 border-t border-slate-100 text-[14px]">
            {certStats(facts).map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-2"><dt className="shrink-0 text-slate-600">{k}</dt><dd className={`text-right text-slate-900 ${k === "Distinction" ? "" : "font-mono"}`}>{v}</dd></div>)}
          </dl>
          {c.passed < c.chapters && (
            <p className="px-5 pb-1 pt-2 text-[13px] leading-[1.55] text-slate-600">This certificate was issued when every task the tier then had was passed. The list below is your record today, so it can show fewer after work is reset or a task is added. The certificate stands.</p>
          )}
          <h3 className="px-5 pb-2 pt-4 text-[15px] font-semibold text-slate-900">Share it</h3>
          <ShareList label="Share certificate" items={share(c)} />
          {next}
        </aside>
      </Two>
      <Requirements c={c} />
    </div>
  );
}

/** The band's object: the chosen tier's certificate standing in front of the other's, each with its own seal. Blank paper until it is earned. */
function Stand({ cur, other }: { cur: Certificate; other?: Certificate }) {
  const paper = (c: Certificate, size: number) => (
    <span className="absolute inset-[7px] flex flex-col rounded-[3px] border border-current/40 px-2.5 py-2">
      <span className="font-display truncate text-[12px] font-semibold leading-tight">{c.name}</span>
      <span className="mt-1.5 block h-1 w-1/3 rounded-full bg-current opacity-40" /><span className="mt-1 block h-1 w-1/4 rounded-full bg-current opacity-25" />
      <span className="absolute bottom-1.5 right-2"><Seal tier={c.tier} total={c.chapters} passed={c.earned ? c.chapters : c.passed} size={size} dark={!c.earned} still /></span>
      <span className="mt-auto block h-1 w-1/4 rounded-full bg-current opacity-25" />
    </span>
  );
  return (
    <>
      {other && <><Block x={118} z={-62} w={200} h={44} d={48} tone="cobalt" i={0} /><Leaf x={122} y={44} z={-62} w={192} h={136} tone={other.earned ? "light" : "blank"} i={2}>{paper(other, 78)}</Leaf></>}
      <Block x={20} z={26} w={232} h={12} d={58} tone="cobalt" i={1} />
      <Leaf x={30} y={12} z={26} w={212} h={150} tone={cur.earned ? "light" : "blank"} i={5}>{paper(cur, 96)}</Leaf>
    </>
  );
}

export default function CertificatePage() {
  const q = useCertificates();
  const [pick, setPick] = useState<string | null>(null);
  const certs = q.data;
  // The first earned tier opens by default.
  const tier = pick ?? certs?.find((c) => c.earned)?.tier ?? certs?.[0]?.tier;
  const cur = certs?.find((c) => c.tier === tier);
  const other = certs?.find((c) => c.tier !== tier);
  const sum = (f: (c: Certificate) => number) => (certs ?? []).reduce((n, c) => n + f(c), 0);
  const also = (certs ?? []).flatMap((c) => c.also);
  const todo = cur && !cur.earned ? cur.requirements.find((r) => !r.passed) : undefined;
  const exam = cur && !cur.earned ? cur.also.find((a) => !a.passed) : undefined;

  return (
    <div className="page-shell !pb-36">
      <PageBand title="Certificates"
        object={cur && <Stand cur={cur} other={other} />}
        action={!cur ? undefined
          : todo ? <Link href={chapterHref(todo.chapter)} className="btn-stage">Open {todo.taskId ?? "the next task"} on the desk</Link>
          : exam ? <Link href={chapterHref(exam.id)} className="btn-stage">Open the {exam.kind === "exam" ? "L1 triage exam" : "capstone shift"}</Link>
          : cur.id ? <Link href={`/verify/${cur.id}`} className="btn-stage">See the public check</Link> : undefined}
        facts={certs && certs.length > 0 && <>
          <BandFact label={certs.length === 1 ? "certificate issued" : "certificates issued"} value={sum((c) => +(c.status === "issued"))} of={certs.length} />
          <BandFact label="tasks passed" value={<CountUp value={sum((c) => c.passed)} />} of={sum((c) => c.chapters)} />
          {also.length > 0 && <BandFact label="capstone and exam passed" value={also.filter((a) => a.passed).length} of={also.length} />}
        </>}>
        One certificate per tier, issued when every task in it is passed. SOC 101 also needs a passed capstone shift and a passed L1 triage exam.
      </PageBand>
      <div className="mt-5 space-y-5">
        {q.failed && <ErrorState message={q.message} onRetry={q.retry} />}
        {q.loading && (
          <div className="animate-pulse space-y-5">
            <Skeleton className="h-[76px] w-full rounded-xl" />
            <Two><Skeleton className="aspect-[1000/707] w-full rounded-md" /><Skeleton className="h-[520px] w-full rounded-xl" /></Two>
          </div>
        )}
        {certs && !certs.length && <EmptyState title="No certificates are available yet">Pass the tasks of a tier to earn its certificate.</EmptyState>}
        {certs && certs.length > 1 && (
          <div role="tablist" aria-label="Tier" className={`${CARD} grid grid-cols-2 divide-x divide-slate-200 overflow-hidden`}>
            {certs.map((c) => (
              <button key={c.tier} role="tab" aria-selected={c.tier === tier} onClick={() => setPick(c.tier)}
                className={`focus-ring pressable relative flex min-h-11 min-w-0 items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 focus-visible:outline-offset-[-2px] sm:gap-4 sm:px-5 ${c.tier === tier ? "bg-sky-50 after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-[var(--accent)]" : "hover:bg-slate-50"}`}>
                <span className="max-sm:hidden"><Seal tier={c.tier} total={c.chapters} passed={c.earned ? c.chapters : c.passed} size={56} still /></span>
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold text-slate-900">{tierLabel(c.tier)}</span>
                  <span className={`block text-[14px] leading-[1.4] ${TEXT[c.status]}`}>{chipText(c)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        {cur && (
          <div role="tabpanel" aria-label={tierLabel(cur.tier)}>
            <Panel key={cur.tier} c={cur} next={other && !other.earned && (
              <button type="button" onClick={() => setPick(other.tier)} className="row-link focus-ring flex min-h-12 w-full items-center gap-3 px-5 py-3 text-left focus-visible:outline-offset-[-2px]">
                <Seal tier={other.tier} total={other.chapters} passed={other.passed} size={44} still />
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium text-slate-900">Next to earn: {tierLabel(other.tier)}</span><span className="block text-[13px] text-slate-600">{chipText(other).replace("Preview, ", "")}</span></span>
                <Icon name="chevronRight" size={16} className="row-go shrink-0 text-slate-400" />
              </button>
            )} />
          </div>
        )}
      </div>
    </div>
  );
}
