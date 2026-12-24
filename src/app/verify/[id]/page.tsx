"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PublicPanel, PublicShell } from "@/components/credentials/public-shell";
import { CERT_DISCLAIMER, CertStage, CertificateSheet, certStats, tierLabel } from "@/components/credentials/certificate-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@/components/ui/icon";
import { btnPrimary } from "@/components/ui/forms";
import { verifyCertificate, type Verified } from "@/lib/record";

/** Public: works signed out. Holder name, tier and dates only. Never an email or a per-task score. */
export default function VerifyPage() {
  const { id } = useParams<{ id: string }>();
  const [v, setV] = useState<Verified | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    verifyCertificate(id).then(setV, (e) => setError(e instanceof Error ? e.message : "Could not check this credential."));
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const again = () => { setError(""); load(); };

  const stats = v && v.status !== "unavailable"
    ? certStats({ chapters: v.chapters ?? 0, startedAt: v.startedAt, issuedAt: v.issuedAt ?? null, expiresAt: v.expiresAt ?? null, distinction: !!v.distinction, expired: v.expired })
    : [];
  const figures = stats.filter(([k]) => k !== "Distinction");

  return (
    <PublicShell wide>
      {error && (
        <PublicPanel alert title="The check did not run" action={<button type="button" onClick={again} className={btnPrimary}>Try again</button>}>{error}</PublicPanel>
      )}
      {!v && !error && (
        <div className="animate-pulse space-y-3 rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
          <Skeleton className="h-3 w-32" /><Skeleton className="h-9 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-24 w-full" />
        </div>
      )}
      {v?.status === "unavailable" && (
        <PublicPanel title="Credential not available">This id does not match a certificate. It may be mistyped, or the holder may have deleted their account.</PublicPanel>
      )}
      {v && v.status !== "unavailable" && (
        <div className="space-y-5">
          <header data-block className={`rounded-xl border px-5 py-4 sm:px-8 ${v.expired ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
            <h1 className={`flex items-center gap-2 font-display text-[22px] font-semibold leading-tight tracking-[-0.02em] ${v.expired ? "text-amber-900" : "text-emerald-900"}`}>
              <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ${v.expired ? "bg-amber-500" : "bg-emerald-600"}`}>{!v.expired && <Icon name="check" size={14} strokeWidth={3} />}</span>
              {v.expired ? "Expired credential" : "Valid credential"}
            </h1>
            <p className="mt-1.5 text-[15px] leading-[1.6] text-slate-700">
              <strong className="font-semibold text-slate-900">{v.name}</strong> passed every task in <strong className="font-semibold text-slate-900">{tierLabel(v.tier ?? "")}</strong>{v.distinction && ", with distinction"}.
            </p>
            {v.expired && <p className="mt-2 text-[13px] leading-[1.55] text-amber-900">This certificate has lapsed. It is not fake: the work was done, and the 3 years it was valid for have passed.</p>}
          </header>
          {v.id && v.verifyUrl && (
            <CertStage>
              <CertificateSheet name={v.name ?? ""} tier={v.tier ?? ""} id={v.id} verifyUrl={v.verifyUrl} chapters={v.chapters ?? 0} startedAt={v.startedAt} issuedAt={v.issuedAt ?? null} expiresAt={v.expiresAt ?? null} distinction={!!v.distinction} expired={v.expired} />
            </CertStage>
          )}
          <article data-block className="rounded-xl border border-slate-200 bg-white">
            <dl className={`grid grid-cols-2 divide-slate-200 sm:divide-x ${figures.length > 4 ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
              {figures.map(([k, val]) => <div key={k} className="px-4 py-3 max-sm:odd:border-r max-sm:odd:border-slate-200 max-sm:[&:nth-child(n+3)]:border-t max-sm:[&:nth-child(n+3)]:border-slate-200"><dt className="text-[12px] text-slate-500">{k}</dt><dd className="mt-0.5 font-mono text-[14px] font-medium tabular-nums text-slate-900">{val}</dd></div>)}
            </dl>
            {v.distinction && <p className="border-t border-slate-200 px-4 py-3 text-[13px] text-slate-600"><span className="text-slate-500">Distinction: </span>{stats.find(([k]) => k === "Distinction")?.[1]}</p>}
            <div className="border-t border-slate-200 px-4 py-3"><p className="text-[12px] text-slate-500">Certificate id</p><p className="break-all font-mono text-[13px] text-slate-900">{v.id}</p></div>
            <p className="border-t border-slate-200 px-4 py-3 text-[13px] leading-[1.6] text-slate-600"><strong className="font-semibold text-slate-900">What this means.</strong> {CERT_DISCLAIMER}</p>
          </article>
        </div>
      )}
    </PublicShell>
  );
}
