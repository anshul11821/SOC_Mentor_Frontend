import { api } from "./api";

export interface TutorUsage { used: number; allowance: number; enabled: boolean }
/** not_configured = off on this site ("off"); busy = the model did not answer, not counted; exam = an exam attempt is open. */
export type TutorReason = "not_configured" | "busy" | "exam" | "allowance" | "daily" | string;
export interface TutorReply { answer: string; mode: "answer" | "refused"; reason: TutorReason | null; usage: TutorUsage }
export interface Turn { role: "learner" | "assistant"; text: string }

export const QUESTION_MIN = 2;
export const QUESTION_MAX = 600;
const HISTORY_TURNS = 12;
const TURN_MAX = 4000;

export const tutorUsage = () => api.get<TutorUsage>("/me/tutor/usage");

/** Where the learner is on the desk. The step is omitted on the reading (step 0) and whenever it is unclear. */
export interface Place { chapter: string; step?: number }

/**
 * The desk encodes its place in the URL hash (lib/desk.ts): `#V1-C01` is a chapter, `#V1-C01-4` is step 4 in it,
 * `#W5` is a week. Anything else gives no place, so no chapter is sent.
 * ponytail: matches the id shape V<n>-C<nn> rather than loading the chapter list; widen the pattern if ids change.
 */
export function placeFromHash(pathname: string, hash: string): Place | null {
  if (pathname !== "/app/desk" && !pathname.startsWith("/app/desk/")) return null;
  let h = hash.replace(/^#/, "");
  try { h = decodeURIComponent(h); } catch { return null; }
  const m = h.match(/^(V\d+-C\d+[A-Z]?)(?:-(\d+))?$/);
  if (!m) return null;
  const step = m[2] ? Number(m[2]) : 0;
  return step > 0 ? { chapter: m[1], step } : { chapter: m[1] };
}

/** The knowledge check or exam on screen (`#KC-03`, `#SOC100`: components/desk/check-screen.tsx), else null. */
export function checkFromHash(pathname: string, hash: string): string | null {
  return pathname.startsWith("/app/desk") ? hash.match(/^#?(KC-\d{2}|SOC10[01])$/)?.[1] ?? null : null;
}

/** Three openers that fit where the learner is. None asks for an answer; each is a question the mentor may answer in full. */
export function suggestions(place: Place | null, check: string | null): string[] {
  if (check) return ["Which ideas from this week should I revise first?", "How do I approach a question that asks for two answers?", "Explain the difference between an alert and an incident."];
  if (place?.step) return ["What should I look at first in this step's evidence?", "Explain the idea this step is testing, without the answer.", "What does a strong answer to this kind of step include?"];
  if (place) return ["What is this task about, in plain words?", "Which part of the reading matters most for the lab?", "How is this task marked?"];
  return ["What does a SOC analyst do in the first minutes of an alert?", "How should I plan a study week?", "What is the difference between a true positive and a false positive?"];
}

/** Only answered turns go back as history: a refusal is not something the learner said or the assistant taught. */
export const EVIDENCE_MAX = 1500;

/**
 * Ask the SOC Mentor (the AI mentor). `chapter` and `step` say where the learner is; `check` is the knowledge check open,
 * if any; `evidence` is text they selected on screen. The server looks up the task's text itself and trusts none of this
 * as source material. Throws ApiError 429 (its message is fit to show) past 10 a minute or 30 an hour.
 */
export function askTutor(args: { chapter?: string; step?: number; check?: string; evidence?: string; question: string; history: Turn[] }) {
  const history = args.history.slice(-HISTORY_TURNS).map((t) => ({ role: t.role, text: t.text.slice(0, TURN_MAX) }));
  return api.post<TutorReply>("/me/tutor/ask", {
    ...(args.chapter ? { chapter: args.chapter } : {}),
    ...(args.chapter && args.step ? { step: args.step } : {}),
    ...(args.check ? { check: args.check } : {}),
    ...(args.evidence?.trim() ? { evidence: args.evidence.trim().slice(0, EVIDENCE_MAX) } : {}),
    question: args.question.trim().slice(0, QUESTION_MAX),
    history,
  });
}
