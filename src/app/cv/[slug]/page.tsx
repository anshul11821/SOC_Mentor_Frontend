"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CvSheet } from "@/components/credentials/cv-sheet";
import { PRINT_CSS, PublicPanel, PublicShell } from "@/components/credentials/public-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { btnPrimary, btnSecondary } from "@/components/ui/forms";
import { CV_NOT_FOUND, getPublicCv, type Cv } from "@/lib/record";

/** Public: works signed out. Same sheet as the learner's own page, never an email or phone number. */
export default function PublicCvPage() {
  const { slug } = useParams<{ slug: string }>();
  const [cv, setCv] = useState<Cv | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    getPublicCv(slug).then(setCv, (e) => setError(e instanceof Error ? e.message : "Could not load this CV."));
  }, [slug]);
  useEffect(() => { load(); }, [load]);
  const again = () => { setError(""); load(); };

  const missing = error === CV_NOT_FOUND;
  return (
    <PublicShell wide>
      {missing && <PublicPanel title="This CV is not available">The link may be mistyped, or the owner has switched it off.</PublicPanel>}
      {error && !missing && (
        <PublicPanel alert title="This CV did not load" action={<button type="button" onClick={again} className={btnPrimary}>Try again</button>}>{error}</PublicPanel>
      )}
      {!cv && !error && <div className="animate-pulse space-y-3 rounded-xl border border-slate-200 bg-white p-5 sm:p-8"><Skeleton className="h-9 w-1/2" /><Skeleton className="h-20 w-full" /><Skeleton className="h-40 w-full" /></div>}
      {cv && (
        <>
          <style>{PRINT_CSS("size: A4; margin: 14mm")}</style>
          <div className="cv-noprint mb-3 flex justify-end">
            <button type="button" onClick={() => window.print()} className={btnSecondary}>Download as PDF</button>
          </div>
          <CvSheet cv={cv} />
        </>
      )}
    </PublicShell>
  );
}
