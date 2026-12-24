"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CountUp, ErrorState, Status } from "@/components/app/page-bits";
import { BandFact, Block, Leaf, PageBand, btnBand } from "@/components/app/page-band";
import { useRecord } from "@/components/app/use-record";
import { linkCls } from "@/components/ui/forms";
import { CvSheet, byTactic } from "@/components/credentials/cv-sheet";
import { ShareList, type ShareItem } from "@/components/credentials/share-list";
import { PRINT_CSS } from "@/components/credentials/public-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/ui/icon";
import { chapterHref, coreOf } from "@/lib/desk";
import { labState, sealed, taskCode } from "@/lib/soc";
import { useCachedQuery } from "@/lib/use-query";
import { getCv, setCvPublic, type Cv, type RecordChapter } from "@/lib/record";

const CODE = "inline-block w-[50px] shrink-0 rounded-md border border-slate-200 bg-slate-50 py-0.5 text-center font-mono text-[12px] font-medium text-slate-700";

/** One block of the side column: its heading, a line, then its rows edge to edge. */
function Side({ title, line, link, children }: { title: string; line?: ReactNode; link?: ReactNode; children: ReactNode }) {
  return (
    <section data-block aria-label={title} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="px-5 pb-3.5 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h2 className="text-[18px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>{link && <span className="text-[14px]">{link}</span>}</div>
        {line && <p className="mt-0.5 text-[14px] leading-[1.5] text-slate-600">{line}</p>}
      </div>
      {children}
    </section>
  );
}

/** The four details a CV carries beside the work. They are the profile's, so they are changed in Settings. */
function Details({ cv }: { cv: Cv }) {
  const rows: [string, string | null][] = [["Name", cv.name], ["Location", cv.location], ["Qualification", cv.qualification], ["LinkedIn", cv.linkedin?.replace(/^https?:\/\/(www\.)?/, "") ?? null]];
  const empty = rows.filter(([, v]) => !v).length;
  return (
    <Side title="Your details on it" line={empty ? "A blank detail is left off the CV." : undefined} link={<Link href="/app/settings" className={linkCls}>{empty ? "Fill them in" : "Change them"}</Link>}>
      <dl className="grid grid-cols-1 border-t border-slate-100 sm:grid-cols-2">
        {rows.map(([k, v], i) => (
          <div key={k} className={`min-w-0 border-slate-100 px-5 py-2.5 ${i % 2 ? "sm:border-l" : ""} ${i > 1 ? "border-t" : i ? "border-t sm:border-t-0" : ""}`}>
            <dt className="text-[13px] text-slate-600">{k}</dt>
            <dd className={`truncate text-[15px] ${v ? "font-medium text-slate-900" : "text-slate-500"}`}>{v ?? "Not filled in"}</dd>
          </div>
        ))}
      </dl>
    </Side>
  );
}

/** The tasks closest to joining the CV: those handed in and short of the mark first, then the next in the programme. */
function NextOn({ chapters }: { chapters: RecordChapter[] }) {
  const open = coreOf(chapters).filter((c) => !c.lab.passed);
  if (!open.length) return null;
  const rows = [...open.filter((c) => sealed(c.lab)), ...open.filter((c) => !sealed(c.lab))].slice(0, 5);
  return (
    <Side title="Next to go on it" line={`${open.length} ${open.length === 1 ? "task is" : "tasks are"} not on your CV yet. Pass one and it is added on its own.`} link={<Link href="/app/desk" className={linkCls}>Working Desk</Link>}>
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {rows.map((c) => {
          const s = labState(c.lab);
          return (
            <li key={c.id}>
              <Link href={chapterHref(c.id)} className="row-link focus-ring flex min-h-11 items-start gap-3.5 px-5 py-2.5 no-underline focus-visible:outline-offset-[-2px]">
                <span className={`${CODE} mt-px`}>{taskCode(c)}</span>
                <span className="min-w-0 flex-1">
                  <span className="row-title block text-[15px] font-medium leading-[1.35] text-slate-900 transition-colors duration-150">{c.taskTitle ?? c.labTitle}</span>
                  <Status tone={s.tone} className="mt-0.5 !text-[13px]">{s.label}</Status>
                </span>
                <Icon name="chevronRight" size={16} className="row-go mt-0.5 shrink-0 text-slate-400" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Side>
  );
}

/** Which passed task stands behind each technique the CV names: what to open before somebody asks about it. */
function Evidence({ cv }: { cv: Cv }) {
  if (!cv.skills.length) return null;
  return (
    <Side title="The work behind each technique" line="Your CV names these techniques. Open the task to see the work you did on one before you are asked about it.">
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {byTactic(cv.skills).map(([tactic, xs]) => (
          <li key={tactic} className="gap-x-4 px-5 py-2 text-[14px] leading-[1.35] sm:grid sm:grid-cols-[128px_minmax(0,1fr)]">
            <h3 className="py-1 text-[14px] font-semibold text-slate-700">{tactic}</h3>
            <ul>
              {xs.map(([id, name]) => (
                <li key={id} className="flex items-center gap-3 py-1">
                  <span className="min-w-0 flex-1 text-slate-900">{name} <span className="whitespace-nowrap font-mono text-[13px] text-slate-600">{id}</span></span>
                  <span className="flex shrink-0 gap-1.5">
                    {cv.labs.filter((l) => l.attack?.includes(id)).map((l) => <Link key={l.chapter} href={chapterHref(l.chapter)} title={l.taskTitle ?? l.labTitle} className="focus-ring pressable inline-grid min-h-11 place-items-center rounded-md no-underline md:min-h-0"><span className={`${CODE} hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800`}>{l.taskId ?? l.chapter}</span></Link>)}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Side>
  );
}

/** The band's object: the learner's CV standing up, one line for every task of the programme, inked in as each is passed. A second sheet waits behind. */
function Paper({ cv }: { cv: Cv }) {
  const { labsPassed: n, labsTotal: all } = cv.stats, tone = n ? "light" : "blank", half = Math.ceil(all / 2);
  const column = (from: number, to: number) => (
    <span className="flex flex-1 flex-col gap-[5px]">
      {Array.from({ length: to - from }, (_, i) => <span key={i} className="h-[4px] rounded-full bg-current" style={{ width: `${[100, 78, 92, 66, 86][(from + i) % 5]}%`, opacity: from + i < n ? 0.85 : 0.18 }} />)}
    </span>
  );
  return (
    <>
      <Block x={52} z={-6} w={236} h={12} d={120} tone="cobalt" i={0} />
      <Leaf x={136} y={12} z={-40} w={136} h={182} tone="blank" i={2} />
      <Leaf x={72} y={12} z={26} w={144} h={184} tone={tone} i={5}>
        <span className="absolute inset-0 flex flex-col border-t-[5px] border-[#3d63d9] px-3 pb-3 pt-2.5">
          <span className="font-display line-clamp-2 text-[14px] font-semibold leading-[1.1]">{cv.name}</span>
          <span className="mt-1 font-mono text-[11px] leading-tight">{n} of {all} tasks</span>
          <span className="mt-auto flex gap-2.5">{column(0, half)}{column(half, all)}</span>
        </span>
      </Leaf>
    </>
  );
}

export default function CvPage() {
  const q = useCachedQuery("cv", getCv);
  const { rec } = useRecord();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [retrying, setRetrying] = useState(false);
  const cv = q.data;

  const retry = () => { setRetrying(true); getCv().then(q.mutate, () => {}).finally(() => setRetrying(false)); };
  const toggle = () => {
    if (!cv) return;
    setBusy(true); setErr("");
    setCvPublic(!cv.public).then((r) => q.mutate({ ...cv, public: r.public, slug: r.slug, url: r.url }), (e) => setErr(e instanceof Error ? e.message : "Could not change the link."))
      .finally(() => setBusy(false));
  };

  // A short CV leaves room under its sheet, a long or an empty one beside it: the next tasks go where the room is.
  const short = !!cv && cv.labs.length > 0 && cv.labs.length < 6;
  const next = rec && <NextOn chapters={rec.chapters} />;
  const url = cv?.public ? cv.url ?? "" : "";
  const items: ShareItem[] = [
    { id: "copy", icon: "link", label: "Copy public link", sub: url, disabled: !url, copy: url },
    { id: "feed", icon: "linkedin", label: "Share to LinkedIn feed", sub: url, disabled: !url, onClick: () => window.open("https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(url), "_blank", "noopener,width=680,height=620") },
    { id: "mail", icon: "mail", label: "Email an employer", sub: url, disabled: !url, onClick: () => { window.location.href = `mailto:?subject=${encodeURIComponent(`CV: ${cv?.name ?? ""}`)}&body=${encodeURIComponent(`My SOC CV, checked automatically on data written for the platform:\n${url}`)}`; } },
  ];
  const pdf = (cls: string) => <button type="button" onClick={() => window.print()} className={cls}>Download as PDF</button>;

  return (
    <div className="page-shell !pb-36">
      <PageBand title="My CV"
        object={cv && <Paper cv={cv} />}
        action={cv && (cv.labs.length ? pdf("btn-stage") : <><Link href="/app/desk" className="btn-stage">Open the Working Desk</Link>{pdf(btnBand)}</>)}
        facts={cv && <>
          <BandFact label="tasks on it" value={<CountUp value={cv.stats.labsPassed} />} of={cv.stats.labsTotal} />
          <BandFact label="ATT&CK techniques" value={cv.skills.length} />
          <BandFact label="public link" value={cv.public ? "On" : "Off"} tone={cv.public ? "green" : "plain"} />
        </>}>
        Built from the tasks, the capstone shift and the L1 triage exam you have passed. It lists only work you did here, and says so.
      </PageBand>
      <div className="mt-6">
        {!!q.error && !cv && !retrying && <ErrorState message={q.error instanceof Error ? q.error.message : "Could not load your CV."} onRetry={retry} />}
        {q.loading && <div className="grid animate-pulse gap-8 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]"><Skeleton className="h-[720px] w-full rounded-md" /><div className="space-y-6 max-xl:hidden"><Skeleton className="h-[260px] w-full rounded-xl" /><Skeleton className="h-[180px] w-full rounded-xl" /></div></div>}
        {cv && (
          // Phone: sharing, the sheet, then what would improve it. Wide: the sheet with all of that beside it.
          <div className="grid grid-cols-1 items-start gap-x-8 gap-y-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] xl:grid-rows-[auto_1fr]">
            <style>{PRINT_CSS("size: A4; margin: 14mm")}</style>
            <aside className="cv-noprint min-w-0 xl:col-start-2 xl:row-start-1" aria-label="Sharing">
              <Side title="Share it" line={!cv.public && "Only you can open this CV now. Switch the link on to copy it, post it or email it."}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 border-t border-slate-100 px-5 py-2 text-[15px] font-medium text-slate-900">
                  <button type="button" role="switch" aria-checked={!!cv.public} aria-label="Public link" disabled={busy} onClick={toggle}
                    className={`focus-ring pressable relative h-6 w-10 shrink-0 rounded-full transition-colors duration-150 disabled:opacity-60 ${cv.public ? "bg-sky-700" : "bg-slate-400"}`}>
                    <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform duration-150 ${cv.public ? "translate-x-4" : ""}`} />
                  </button>
                  Public link {cv.public ? "on" : "off"}
                </label>
                {err && <p role="alert" className="px-5 pb-3 text-[14px] text-amber-800">{err}</p>}
                {cv.public && cv.url && (
                  <p className="px-5 pb-3.5 text-[14px] leading-[1.55] text-slate-600">
                    Anyone with this link can read this CV: <a href={cv.url} target="_blank" rel="noopener noreferrer" className="focus-ring break-all rounded-sm font-mono text-[13px] text-sky-700 underline">{cv.url}</a>. It shows your name and tasks, never your email.
                  </p>
                )}
                <div className={url ? "" : "max-sm:hidden"}><ShareList label="Share CV" items={items} /></div>
                <p className="flex items-center gap-1.5 px-5 py-2.5 text-[13px] text-slate-600"><Icon name="refresh" size={14} className="shrink-0 text-slate-500" /> Auto-synced from your work</p>
              </Side>
            </aside>
            <div className="min-w-0 xl:col-start-1 xl:row-span-2 xl:row-start-1">
              {!cv.labs.length && (
                <p className="cv-noprint mb-4 text-[15px] leading-[1.55] text-slate-700"><strong className="font-semibold text-slate-900">Nothing on your CV yet.</strong> You have not passed a task yet. Pass one and it appears here on its own.</p>
              )}
              <CvSheet cv={cv} ghost={!cv.labs.length} />
              {short && <div className="cv-noprint mt-6">{next}</div>}
            </div>
            <div className="cv-noprint min-w-0 space-y-6 xl:col-start-2 xl:row-start-2">
              <Details cv={cv} />
              {!short && next}
              <Evidence cv={cv} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
