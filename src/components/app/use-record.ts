"use client";

import { useState } from "react";
import { useCachedQuery } from "@/lib/use-query";
import { getCertificates, getRecord, type Certificate, type LearnerRecord } from "@/lib/record";

/**
 * A GET shared across the signed-in pages through the query cache, so moving between pages shows the last copy at
 * once and revalidates behind it. `failed` is true only when there is nothing to show. `retry` fetches again and
 * writes the result into the same cache entry (the hook's own effect only re-runs when the key changes).
 */
function useApi<T>(key: string, fetcher: () => Promise<T>) {
  const q = useCachedQuery(key, fetcher);
  const [busy, setBusy] = useState(false);
  const retry = () => { setBusy(true); fetcher().then(q.mutate, () => {}).finally(() => setBusy(false)); };
  const failed = q.data === undefined && !!q.error && !busy;
  const message = q.error instanceof Error ? q.error.message : "Could not load this page.";
  return { data: q.data, loading: q.data === undefined && !failed, failed, message, retry };
}

/** The learner's record: every chapter with its lab summary and answered steps. */
export function useRecord() {
  const r = useApi<LearnerRecord>("record", getRecord);
  return { rec: r.data, loading: r.loading, failed: r.failed, message: r.message, retry: r.retry };
}

export function useCertificates() {
  return useApi<Certificate[]>("certificates", getCertificates);
}
