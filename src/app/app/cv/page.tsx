"use client";

import { useState } from "react";
import Link from "next/link";
import { PageHead, ErrorState } from "@/components/app/page-bits";
import { linkCls } from "@/components/ui/forms";
import { CvSheet } from "@/components/credentials/cv-sheet";
import { ShareMenu, type ShareItem } from "@/components/credentials/share-menu";
import { PRINT_CSS } from "@/components/credentials/public-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/ui/icon";
import { useCachedQuery } from "@/lib/use-query";
import { getCv, setCvPublic } from "@/lib/record";

export default function CvPage() {
  const q = useCachedQuery("cv", getCv);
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

  const url = cv?.public ? cv.url ?? "" : "";
  const off = "Switch the public link on first";
  const items: ShareItem[] = [
    { id: "feed", icon: "linkedin", label: "Share to LinkedIn feed", sub: url || off, hl: true, disabled: !url, onClick: () => window.open("https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(url), "_blank", "noopener,width=680,height=620") },
    { id: "mail", icon: "mail", label: "Email an employer", sub: url || off, disabled: !url, onClick: () => { window.location.href = `mailto:?subject=${encodeURIComponent(`CV: ${cv?.name ?? ""}`)}&body=${encodeURIComponent(`My SOC CV, checked automatically on data written for the platform:\n${url}`)}`; } },
    { id: "copy", icon: "link", label: "Copy public link", sub: url || off, disabled: !url, copy: url },
    { id: "pdf", icon: "download", label: "Download as PDF", sub: "Opens the print dialog", onClick: () => window.print() },
  ];

  return (
    <div className="page-shell !pb-36">
      <div className="cv-noprint">
        <PageHead title="CV">A CV built from the tasks, the capstone shift and the L1 triage exam you have passed. It lists only work you did here, and says so.</PageHead>
      </div>
      <div className="mt-6">
        {!!q.error && !cv && !retrying && <ErrorState message={q.error instanceof Error ? q.error.message : "Could not load your CV."} onRetry={retry} />}
        {q.loading && <div className="animate-pulse space-y-4"><Skeleton className="h-9 w-1/2" /><Skeleton className="h-[420px] w-full max-w-[860px] rounded-xl" /></div>}
        {cv && (
          // Phone: the link controls, then the sheet. Wide: the sheet with the controls beside it.
          <div className="grid items-start gap-x-8 gap-y-6 xl:grid-cols-[minmax(0,860px)_minmax(260px,1fr)]">
            <aside data-block className="cv-noprint rounded-xl border border-slate-200 bg-white p-5 xl:sticky xl:top-6 xl:order-2" aria-label="Sharing">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-slate-900">Public link</h2>
                <ShareMenu title="Share CV" items={items} />
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 border-y border-slate-100 py-2 text-[14px] text-slate-900">
                <button type="button" role="switch" aria-checked={!!cv.public} aria-label="Public link" disabled={busy} onClick={toggle}
                  className={`focus-ring pressable relative h-6 w-10 shrink-0 rounded-full transition-colors duration-150 disabled:opacity-60 ${cv.public ? "bg-sky-700" : "bg-slate-400"}`}>
                  <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform duration-150 ${cv.public ? "translate-x-4" : ""}`} />
                </button>
                Public link {cv.public ? "on" : "off"}
              </label>
              {err && <p role="alert" className="mt-2 text-[13px] text-amber-800">{err}</p>}
              {cv.public && cv.url && (
                <p className="mt-3 text-[13px] leading-[1.55] text-slate-600">
                  Anyone with this link can read this CV: <a href={cv.url} target="_blank" rel="noopener noreferrer" className="focus-ring break-all rounded-sm font-mono text-[12px] text-sky-700 underline">{cv.url}</a>. It shows your name and tasks, never your email.
                </p>
              )}
              <p className="mt-3 flex items-center gap-1.5 text-[13px] text-slate-600"><Icon name="refresh" size={13} className="shrink-0 text-slate-500" /> Auto-synced from your work</p>
              {!cv.labs.length && (
                <div className="mt-4 rounded-lg bg-slate-50 px-3.5 py-3">
                  <p className="text-[13px] font-semibold text-slate-900">Nothing on your CV yet</p>
                  <p className="mt-0.5 text-[13px] leading-[1.5] text-slate-600">You have not passed a task yet. Pass one and it appears here on its own. <Link href="/app/desk" className={linkCls}>Open the Working Desk</Link></p>
                </div>
              )}
            </aside>
            <style>{PRINT_CSS("size: A4; margin: 14mm")}</style>
            <CvSheet cv={cv} ghost={!cv.labs.length} />
          </div>
        )}
      </div>
    </div>
  );
}
