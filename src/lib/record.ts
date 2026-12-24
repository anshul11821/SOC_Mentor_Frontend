import { api } from "./api";
import type { LabSummary, QueueSummary, StepKind } from "./soc";

/**
 * The learner's record and what is derived from it. Nothing here is stored as a credential: the backend works it all
 * out from the answered lab steps (backend/app/main.py, "The learner's record"). Times are Unix seconds.
 */
export interface RecordStep { n: number; kind: StepKind; t: string; pts: number; score: number; passed: boolean; at: number | null }
/** One row of a submitted task's score table: a step or the Inbox reply. `lostWhy` is empty when nothing was lost. */
export interface ScoreItem { label: string; kind: string; worth: number; earned: number; lostWhy?: string | null }
export interface RecordChapter {
  id: string; volume: number; n: number; tier: string; week: number; title: string; tenant?: string | null; attack?: string[] | null;
  labTitle: string; artifact: string; lab: LabSummary; tries: number; steps: RecordStep[]; finishedAt: number | null;
  /** docs/TASKS.md section 5. `items` only once the task is submitted. */
  taskId?: string; taskTitle?: string; submittedAt?: number | null; items?: ScoreItem[];
  /** An extra practice task (none today): never counted in totals or towards a certificate. */ extra?: boolean;
}
export interface LearnerRecord { name: string; email: string; startedAt: number; passMark: number; chapters: RecordChapter[]; /** The triage queue items (programme weeks 10, 12, 15, 16) with the learner's standing. Absent on an API without them. */ queues?: QueueSummary[] }

export type CertStatus = "preview" | "issued" | "expired";
export interface CertRequirement { chapter: string; title: string; labTitle: string; taskId?: string; taskTitle?: string; passed: boolean; score: number; max: number }
/** `earned` is status != "preview". Times are Unix seconds; id, verifyUrl and both dates are null on a preview. */
/** The capstone or the triage exam a tier's certificate needs beside its tasks (SOC 101 has both, SOC 100 neither). */
export interface CertQueue { id: string; kind: "capstone" | "exam"; title: string; week: number; passed: boolean; passedAt: number | null; inProgress: boolean; /** null = no limit. */ attemptsLeft: number | null }
export interface Certificate {
  tier: string; name: string; status: CertStatus; id: string | null; verifyUrl: string | null; issuedAt: number | null; expiresAt: number | null;
  /** The first answered step of this tier. */ startedAt?: number | null;
  distinction: boolean; score: number; max: number; chapters: number; passed: number; earned: boolean; requirements: CertRequirement[];
  /** How many tasks the certificate was issued on; null on a preview. `chapters` is the tier today, which may have grown since. */ issuedChapters?: number | null;
  also: CertQueue[]; /** What is still to do, one plain sentence each, from the server. Empty once the certificate is issued. */ missing: string[];
}
/** Public check. Never holds an email or a per-lab score. The id, tier and dates are absent when unavailable. */
export interface Verified {
  valid: boolean; expired: boolean; status: "valid" | "expired" | "unavailable";
  id?: string; tier?: string; name?: string; chapters?: number; startedAt?: number | null; issuedAt?: number; expiresAt?: number; distinction?: boolean; verifyUrl?: string;
}

export interface CvLab {
  chapter: string; tier: string; title: string; labTitle: string; taskId?: string; taskTitle?: string; artifact: string; attack: string[] | null; tenant: string | null;
  score: number; max: number; tries: number; finishedAt: number;
}
/** A passed capstone shift or L1 triage exam. `score` is a percentage; `right` of `total` is verdicts right. */
export interface CvAssessment { id: string; title: string; kind: "capstone" | "exam"; score: number; right: number; total: number; passedAt: number }
export interface CvCert { tier: string; id: string; status: "issued" | "expired"; issuedAt: number; expiresAt: number; distinction: boolean; verifyUrl: string }
export interface Cv {
  name: string; location: string | null; qualification: string | null; linkedin: string | null; summary: string;
  stats: { labsPassed: number; labsTotal: number; averagePercent: number | null; firstTry: number };
  labs: CvLab[]; skills: string[]; certificates: CvCert[]; assessments?: CvAssessment[];
  /** Only on /me/cv. */
  public?: boolean; slug: string | null; url: string | null;
}

export interface Rule {
  file: string; category: string; raw: string; title: string; id: string; status: string; description: string; level: string; author: string;
  /** It has test events and is run against them. Absent from an older API. */ tested?: boolean;
  tags: string[]; falsepositives: string[]; logsource: Record<string, string>;
}

export const getRecord = () => api.get<LearnerRecord>("/me/record");
// `also` and `missing` arrived on 22 Dec 2026: an API older than that sends neither, and the page must still open.
export const getCertificates = () => api.get<{ certificates: Certificate[] }>("/me/certificates").then((r) => r.certificates.map((c) => ({ ...c, also: c.also ?? [], missing: c.missing ?? [] })));
/** Public: works signed out. */
export const verifyCertificate = (id: string) => api.get<Verified>(`/verify/${encodeURIComponent(id)}`);
export const getCv = () => api.get<Cv>("/me/cv");
export const setCvPublic = (on: boolean) => api.post<{ public: boolean; slug: string | null; url: string | null }>("/me/cv/public", { public: on });
/** Public: works signed out. Rejects with "CV not found." when the slug is unknown or the CV is off. */
export const getPublicCv = (slug: string) => api.get<Cv>(`/cv/${encodeURIComponent(slug)}`);
export const CV_NOT_FOUND = "CV not found.";
export const getRules = () => api.get<{ rules: Rule[] }>("/library/rules").then((r) => r.rules);

export const saveName = (name: string) => api.post<{ email: string; name: string }>("/me/profile", { name });
export const changePassword = (current: string, next: string) => api.post<{ ok: true }>("/me/password", { current, new: next });
export const exportData = () => api.get<unknown>("/me/export");
export const deleteAccount = (email: string, password: string) => api.post<{ ok: true }>("/me/delete", { email, password });

export const fmtDate = (unix: number | null | undefined) =>
  unix ? new Date(unix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
