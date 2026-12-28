import { api } from "./api";
import type { Tickets } from "./tickets";
import { userKey } from "./use-query";

/**
 * The SOC programme (SOC 100 Bridge, SOC 101 Triage): what the backend's /me/soc sends. The chapter a learner is sent
 * carries no answer; `reveal` arrives only with the result of a step they have answered (backend services/soc.py).
 * Keys are camelCase here because lib/api converts every object key; log field names survive as [name, value] pairs.
 */

export type Verdict = "TP" | "BTP" | "FP" | "IND";
export const VERDICTS: [Verdict, string][] = [
  ["TP", "True positive"],
  ["BTP", "Benign true positive"],
  ["FP", "False positive"],
  ["IND", "Indeterminate"],
];
/** What each verdict means, in our own words, shown under its name in the answer form. The two questions are: did
 * what the alert or report claims really happen, and was it approved? */
export const VERDICT_MEANS: Record<Verdict, string> = {
  TP: "It happened, and it is hostile or not approved.",
  BTP: "It happened, and it was approved or expected.",
  FP: "What the alert or report claims did not happen.",
  IND: "The evidence cannot settle it in the time allowed.",
};
export const TIERS: Record<string, { name: string; volume: string; blurb: string }> = {
  soc100: { name: "SOC 100", volume: "Bridge", blurb: "What you need before your first shift: logs, Windows, Linux, networking, identity and the tools." },
  soc101: { name: "SOC 101", volume: "Triage", blurb: "The L1 analyst's job: is this alert real? The seven-step loop, the playbooks and the ticket." },
};

/** `complete` = every step answered and the Inbox reply sent. `submitted` = the task is sealed; absent on an API older than docs/TASKS.md. `max` is the task's own (110 with an Inbox reply). */
export interface LabSummary { steps: number; done: number; score: number; max: number; complete: boolean; autofail: boolean; passed: boolean; passMark: number; submitted?: boolean; /** A test shortcut on the server: every step opens out of order, to be read. */ browse?: boolean }
export type MsgState = "none" | "waiting" | "answered";
export interface ChapterRow {
  id: string; volume: number; n: number; tier: string; week: number; title: string; tenant?: string; labTitle: string; lab: LabSummary; tries: number;
  /** docs/TASKS.md section 5. `open` false = locked behind `lockedBy` (a task id). */
  taskId?: string; taskTitle?: string; owner?: string; hrs?: number; open?: boolean; lockedBy?: string | null; submittedAt?: number | null; msg?: MsgState;
}
export interface Programme { passMark: number; chapters: ChapterRow[]; /** The 14 knowledge checks and the 2 tier exams, with the learner's standing. */ checks?: CheckSummary[]; exams?: CheckSummary[]; /** The four triage queue items (weeks 10, 12, 15 and 16) and the TQ1 + TQ2 figure. */ queues?: QueueSummary[]; combined?: QueueCombined | null }

export interface Alert { id: string; title: string; severity?: string; time?: string; source?: string; host?: string; user?: string; tenant?: string; fields?: [string, string][] }
export type Block =
  | { type: "alert"; alert: Alert }
  | { type: "table"; title?: string; h: string[]; r: string[][]; chart?: EvidenceChartData }
  | { type: "log"; title?: string; lines: string[]; chart?: EvidenceChartData }
  | { type: "text"; title?: string; md: string };

/**
 * A second view of facts already in a step's evidence (docs/upgrade/SPEC.md, contract 3): `chart` on a table or log
 * block. The build refuses a time or a value the step's evidence does not hold. One that would work out the answer is
 * the step's `reveal_chart` instead and arrives with its result (`Result.reveal.revealChart`). Times are HH:MM or
 * HH:MM:SS on one day. `solidMeans` and `hollowMeans` say what the two dot styles stand for.
 */
export interface TimelineChart {
  kind: "timeline"; unit?: string; from: string; to: string;
  rows?: { label: string; note?: string; from: string; to: string }[];
  marks?: { label: string; items: { at: string; label: string; note?: string; hollow?: boolean }[]; solidMeans?: string; hollowMeans?: string };
  solidMeans?: string; hollowMeans?: string;
}
export interface BarsChart { kind: "bars"; unit?: string; bars: { label: string; value: number }[] }
export type EvidenceChartData = TimelineChart | BarsChart;
/** A chapter's one picture: 3 to 7 boxes that follow one another (contract 2). Drawn by components/charts `Diagram`. */
export interface DiagramData { title: string; boxes: { name: string; text: string }[]; note?: string }

export type StepKind = "read" | "pick" | "multi" | "fill" | "verdict" | "write" | "query";
/** Where a step's facts are: a section of the chapter's reading, or one of the step's own evidence blocks. Never the answer. */
export type Src = { k: "read"; sec: string; find?: string } | { k: "data"; block: number; find?: string };
export interface StepHelp { why?: string; h1?: string; h3?: string }
/**
 * The practice item of a step guide: one small question of the step's own kind of answer, on other material, checked in
 * the browser and marked nowhere (docs/desk-parity/GUIDE_PATTERN.md). Its key is public because it is practice; it is
 * never the step's answer (backend/scripts/build_soc.py refuses that). `key`: an option index (pick), a list of them
 * (multi), or a verdict and an escalation decision; a fill has a key on each field, with other spellings in `also`.
 */
export interface HowTry {
  kind: "pick" | "multi" | "fill" | "verdict"; q: string; data?: Block; opt?: string[];
  fields?: { label: string; key: string; also?: string[] }[];
  key?: number | number[] | { verdict: Verdict; escalate: boolean };
  /** Shown when the practice answer is right: the reason. */ yes: string;
  /** Shown when it is wrong: what to look at again. */ no: string;
}
/**
 * The step guide, "Show me how" (docs/TASKS.md section 7). `on` is on `where` cards only: "data:<index into step.data>",
 * "reading:<a heading of chapter.read>", "tool:<a source tool of lib/desk-tools.ts>" or "readfirst". A guide with `try`
 * is one written to the full method; without it the cards are walked as they are.
 *
 * A card's `x` is one paragraph, or two to four points, one per line; a name between backticks is drawn as a chip.
 * `job` is the "Your job in this step" line of the first card's Note; its "It is done when" line is the step's own `o`.
 */
export interface StepHow { work: string; job?: string; cards: { k: "do" | "where" | "example" | "you" | "check"; x: string; on?: string }[]; try?: HowTry }
export interface Step {
  n: number; kind: StepKind; t: string; pts: number; data?: Block[]; opt?: string[]; techOpt?: string[]; /** Wrong here fails the task whatever the total. */ critical?: boolean; fields?: { label: string; /** A format example shown in the box ("hh:mm"). Never the answer or one of its accepted spellings: backend/tests/test_soc.py. */ hint?: string }[]; minWords?: number; /** Write steps: the example shown in the empty box, about something else. */ eg?: string;
  /** "Done when", the help and the sources (docs/TASKS.md section 2). All optional: a chapter gets them when its content lands. */
  o?: string; help?: StepHelp; src?: Src[]; how?: StepHow;
}
/** Before the message is released the chapter carries only when it arrives and who from; the text comes with its release. */
export interface TaskMsg { at: number; role: string; text?: string; opt?: string[]; ref?: string }
export interface Task {
  id?: string; title: string; obj: string; owner: string; hrs: number; skill: string;
  card: { do: string; read: string; deliver: string };
  subs: { code: string; name: string; fmt?: string }[];
  krs: { t: string; steps: number[] }[];
  msg?: TaskMsg;
}
export interface Chapter {
  id: string; volume: number; n: number; tier: string; week: number; title: string; tenant?: string; mentor?: string; attack?: string[];
  read: { h: string; md: string }[];
  lab: { id: string; title: string; brief: string; dataset?: string; artifact: string; rubric?: [string, number][]; autofail?: string; steps: Step[] };
  task?: Task;
}

export interface VerdictAnswer { verdict: Verdict; escalate: boolean; techniques: string[]; /** In a key only: techniques accepted and not asked for. */ also?: string[] }
export type Answer = null | number | number[] | string[] | string | VerdictAnswer;
export interface Result {
  passed: boolean; score: number;
  detail: { answer?: Answer; right?: boolean[]; verdictRight?: boolean; escalateRight?: boolean; missedCritical?: boolean; words?: number; short?: boolean; covered?: boolean[]; /** A written answer that says the opposite of the method: one sentence for each time. It earns at most half the step's points and is not passed. */ contradicts?: string[] };
  reveal: { ans?: Answer; why?: string; model?: string; must?: string[][]; /** A chart that works out the answer, so it comes only with the result. */ revealChart?: EvidenceChartData };
}
/** What the answer key said of an Inbox reply. Generated: no person chose it. */
export interface MsgResult { pick: number; correct: boolean; best: number; why: string; reasons: string[]; score?: number }
/** The task's one message. `holdStep` waits for the reply; null means the message is at the last step and Submit waits. */
export interface Message { state: "locked" | "waiting" | "answered"; at: number; holdStep: number | null; result?: MsgResult }
export interface ChapterOut {
  chapter: Chapter; results: Record<string, Result>; lab: LabSummary; tries: number; prev: string | null; next: string | null;
  message?: Message | null; open?: boolean; lockedBy?: string | null; canSubmit?: boolean; submitWhy?: string | null;
}

export const getProgramme = () => api.get<Programme>("/me/soc");
export const getChapter = (id: string) => api.get<ChapterOut>(`/me/soc/${id}`);
/** A recorded answer is the server's from then on, so its draft goes; one that was refused, or met an ended session, keeps it. */
export const postStep = (id: string, n: number, answer: Answer) => api.post<{ result: Result; lab: LabSummary; message?: Message | null }>(`/me/soc/${id}/step/${n}`, { answer })
  .then((r) => { stepDraft(`${id}-${n}`).set(null); return r; });
/** What is typed on a step and not yet checked: this tab only, one learner's, so an ended session or a reload does not lose it. `at` is "<chapter>-<n>". */
export interface StepDraft { text?: string; vals?: string[]; q?: string }
export const stepDraft = (at: string) => {
  const key = `soc:draft:${userKey()}:${at}`;
  return {
    get: (): StepDraft => { try { const d = JSON.parse(sessionStorage.getItem(key) ?? "{}"); return d && typeof d === "object" ? d : {}; } catch { return {}; } },
    set: (d: StepDraft | null) => { try { if (d && (d.text || d.q || d.vals?.some(Boolean))) sessionStorage.setItem(key, JSON.stringify(d)); else sessionStorage.removeItem(key); } catch { /* storage blocked: the answer lasts until a reload */ } },
  };
};
export const postMessage = (id: string, pick: number) => api.post<{ result: MsgResult; lab: LabSummary }>(`/me/soc/${id}/message`, { pick });
export const submitTask = (id: string) => api.post<{ lab: LabSummary; submittedAt: number }>(`/me/soc/${id}/submit`);
export const resetLab = (id: string) => api.post<{ lab: LabSummary; tries: number }>(`/me/soc/${id}/reset`);

/**
 * Knowledge checks (KC-01 … KC-14) and tier exams (SOC100, SOC101): docs/desk-parity/KC_EXAM.md. Marked by the server
 * against an answer key (no AI, no person); a result gates nothing, the certificate included. Times are Unix seconds.
 */
export interface CheckSitting { attempt: number; startedAt: number; /** null on an untimed check. */ endsAt: number | null; /** Count down from this, never from the browser's own clock. */ secondsLeft: number | null }
export interface CheckAttempt { n: number; score: number; passed: boolean; right: number; total: number; startedAt: number; at: number; /** Ran out of time: scored 0. */ timedOut: boolean }
export interface CheckSummary {
  id: string; kind: "check" | "exam"; title: string; /** Programme week 1 to 14 (the checks stop where the chapters do); null on an exam. */ week: number | null; tier: string;
  questions: number; /** null = untimed. */ minutes: number | null; passMark: number;
  /** null = unlimited. */ attemptsAllowed: number | null; attemptsUsed: number; attemptsLeft: number | null;
  /** Best of the marked attempts; null before the first. */ bestScore: number | null; passed: boolean | null;
  open: boolean; /** The sentence to show when `open` is false. */ whyClosed: string | null;
  /** The sitting in progress, if any. */ live: CheckSitting | null; attempts: CheckAttempt[];
}
/** `opt` is already shuffled for this attempt: answer with positions in it. `pick` = how many to choose (1 on a single). */
export interface CheckQuestion { id: string; kind: "single" | "multi"; pick: number; q: string; show?: Exclude<Block, { type: "alert" }> | null; opt: string[] }
export interface CheckPaper extends CheckSitting { questions: CheckQuestion[] }
/** After marking only. `picked` and `correct` are positions in `opt`; `ref` is where the chapter teaches it. */
export interface CheckReviewQuestion extends CheckQuestion { picked: number[]; correct: number[]; right: boolean; why: string; ref: { chapter: string; taskId?: string | null; title?: string | null; sec: string } }
export interface CheckReview { attempt: number; score: number; passed: boolean; right: number; total: number; at: number; timedOut: boolean; questions: CheckReviewQuestion[] }

export const getChecks = () => api.get<{ checks: CheckSummary[]; exams: CheckSummary[] }>("/me/checks");
export const getCheck = (id: string) => api.get<{ check: CheckSummary; paper: CheckPaper | null }>(`/me/checks/${id}`);
/** Starts the next attempt, or returns the one in progress. */
export const startCheck = (id: string) => api.post<{ check: CheckSummary; paper: CheckPaper }>(`/me/checks/${id}/start`);
/** `picks` are positions in the question's `opt` as shown; leave a question out (or send []) when it is not answered. */
export const submitCheck = (id: string, attempt: number, answers: { q: string; picks: number[] }[]) => api.post<{ check: CheckSummary; review: CheckReview }>(`/me/checks/${id}/submit`, { attempt, answers });
export const getCheckAttempt = (id: string, n: number) => api.get<{ review: CheckReview }>(`/me/checks/${id}/attempts/${n}`);

/**
 * Alert triage queues (TQ1, TQ2, the capstone CAP, the L1 triage exam L1): docs/range/QUEUE_SPEC.md and docs/API.md
 * "Triage queues". Programme weeks 10, 12, 15 and 16. The alerts are AI-written training data, stored, never generated
 * when a learner triages. The alerts are marked by the server against an answer key (no AI, no person); a capstone
 * day's handover note is marked as a written step is (WriteMark). No result changes a task mark. The practice queues gate nothing; the SOC 101 certificate needs CAP and L1 passed (QUEUE_SPEC.md J).
 * An alert arrives as Wazuh wrote it: every call below passes `keep: "alert"`, so its field names are not camelCased.
 */
/** One alert's three decisions: verdict, priority, what settles it (a cause key). Any may be null. */
export type QAnswer = [string | null, string | null, string | null];
export interface QueueLive extends CheckSitting { /** The part (capstone day) that is open. */ part: number }
export interface QueueAttempt { n: number; score: number; accuracy: number; /** Percentage of alerts right on hostile or not, and on what settles it; null on an attempt marked before 22 Dec 2026. */ hostile: number | null; cause: number | null; passed: boolean; right: number; total: number; missedCount: number; startedAt: number; at: number; timedOut: boolean }
/** One thing an attempt must meet to pass, as the server tested it. `needs` is a percentage of `of`; for "missed" it is 0 and `of` is null. */
export interface QueueCondition { key: "right" | "hostile" | "cause" | "points" | "missed"; ok: boolean; got: number; of: number | null; needs: number }
export interface QueueSummary {
  id: string; kind: "practice" | "capstone" | "exam"; title: string; /** Programme week, 1 to 16. */ week: number; tier: string;
  alerts: number; parts: number; minutes: number | null; attemptsAllowed: number | null; attemptsUsed: number; attemptsLeft: number | null;
  /** The sentence for the rules list. */ passRule: string;
  /** Best = a passed attempt first, then the highest accuracy (practice), share right on hostile or not (exam) or score (capstone). Null before the first marked attempt. */
  bestScore: number | null; bestAccuracy: number | null; /** The exam's figure; null on a sitting marked before 22 Dec 2026. */ bestHostile: number | null; passed: boolean | null;
  open: boolean; whyClosed: string | null; live: QueueLive | null; attempts: QueueAttempt[];
}
/** TQ1 and TQ2 together, from the best attempt of each; null until both are marked. */
export interface QueueCombined { decisions: number; right: number; accuracy: number; passed: boolean; tps: number; tpsFound: number }
export interface QueueClient {
  name: string; tenant: string; industry: string; about: string; regulator: string; regulatorRules: string; standards: string; systemsOnSite: string; systemsCloud: string; data: string;
  domains: { internal: string; public: string };
  sites: { site: string; code: string; role: string; utcOffset: string; officeHoursUtc: string; network: string }[];
  agents: { id: string; name: string; ip: string; what: string }[];
  devices: { host: string; ip: string; role: string; product: string }[];
  /** Fresh practice sets only (docs/range/FRESH_SETS.md): what the client's own systems say was planned. */
  records?: {
    changes: { ref: string; windowUtc: string; who: string; what: string }[];
    travel: { ref: string; who: string; where: string; dates: string }[];
    scanners: { name: string; address: string; schedule: string }[];
    serviceAccounts: { name: string; runs: string; from: string }[];
  };
}
/** A Wazuh 4.14 alert, unchanged. Only what the screen names is typed; the rest is walked as leaves. */
export interface WazuhAlert {
  timestamp: string; id: string; rule: { level: number; id: string; description: string; mitre?: { id?: string[] } };
  agent?: { id?: string; name?: string; ip?: string }; location?: string; decoder?: { name?: string };
  full_log?: string; previous_output?: string; data?: unknown; syscheck?: unknown; predecoder?: { hostname?: string };
}
export interface QueueAlert { /** "TQ1-07": the alert's name everywhere. */ ref: string; alert: WazuhAlert }
export interface QueueSet<A extends QueueAlert = QueueAlert> { id: string; client: QueueClient; alerts: A[] }
/** The open part only. `causes` is key then label, in screen order. */
export interface QueuePaper extends QueueLive {
  partsDone: number[]; /** IND is in it only for a fresh practice set, with its cause "unsettled". */ verdicts: Verdict[]; priorities: string[]; causes: [string, string][]; note: { minWords: number } | null;
  sets: QueueSet[]; /** Capstone: the days already submitted in this attempt, for the SIEM. */ earlier?: QueueSet[]; draft: { answers: Record<string, QAnswer>; note: string; tickets?: Tickets };
}
export interface QueueReviewAlert extends QueueAlert { answer: QAnswer; key: { verdict: string; priority: string; cause: string; /** A second cause the evidence supports as well: worth the same. */ alsoCause?: string }; right: [boolean, boolean, boolean]; points: number; reason: string; evidence: string; step: string | null }
/** One day of the attack, told once a capstone review is open. `pos` = the alert's place in that day's order, from 1. */
export interface StoryDay { day: number; title: string; total: number; events: { ref: string; pos: number; time: string; text: string }[] }
/** A capstone day's handover note. `covered` and `must` stay null while the review is held. */
export interface QueueNote { note: string; notePoints: number; words: number; short: boolean; covered: boolean[] | null; must: string[][] | null; /** Absent on a note marked before 28 Dec 2026, which the keyword check marked. */ markedBy?: "ai" | "keywords"; aiWhy?: "off" | "down"; copied?: "evidence" | "example"; /** Held back with the key: its lines name the facts. */ ai?: { notes: string[]; model: string } }
export interface QueueReviewPart { n: number; title: string | null; at: number; score: number; accuracy: number; right: number; total: number; missed: string[] | null; missedCount: number; note: QueueNote | null; sets: QueueSet<QueueReviewAlert>[] | null; /** The learner's own tickets of that part. */ tickets?: Tickets }
/** While `held` is a sentence, `missed` and every `sets` are null. `score`, `passed`, `at` are null on an attempt still in progress. */
export interface QueueReview { attempt: number; score: number | null; accuracy: number; passed: boolean | null; right: number; total: number; /** Counts, as `right` is. */ hostile: number | null; cause: number | null; /** 2 = the rules of 22 Dec 2026; 1 = an attempt started before them, marked by the rules it started under. */ rules: number; /** The rule this attempt was marked by. */ passRule: string; /** Null until the attempt is marked. */ conditions: QueueCondition[] | null; missed: string[] | null; missedCount: number; at: number | null; timedOut: boolean; held: string | null; /** True when the answers, marked at the time, would score differently against the key as it is now. Never re-marked. */ rekeyed?: boolean; /** The capstone's attack, day by day. Only when the review is open. */ story?: StoryDay[] | null; parts: QueueReviewPart[] }
export interface QueueSend { attempt: number; part: number; answers: { ref: string; verdict: string | null; priority: string | null; cause: string | null }[]; note?: string; tickets?: Tickets }

const RAW = { keep: "alert" };
export const getQueue = (id: string) => api.get<{ queue: QueueSummary; paper: QueuePaper | null }>(`/me/queues/${id}`, RAW);
/** Starts the next attempt, or returns the one in progress. */
export const startQueue = (id: string) => api.post<{ queue: QueueSummary; paper: QueuePaper }>(`/me/queues/${id}/start`, undefined, RAW);
/** Replaces the server's draft of the open part: send the whole part. */
export const draftQueue = (id: string, body: QueueSend) => api.post<{ savedAt: number; secondsLeft: number | null }>(`/me/queues/${id}/draft`, body);
/** Marks the open part. `nextPart` null = the attempt is marked. */
export const submitQueue = (id: string, body: QueueSend) => api.post<{ queue: QueueSummary; review: QueueReview; nextPart: number | null }>(`/me/queues/${id}/submit`, body, RAW);
export const getQueueAttempt = (id: string, n: number) => api.get<{ review: QueueReview }>(`/me/queues/${id}/attempts/${n}`, RAW);

/** "T1059.001 PowerShell" → "T1059.001": what a verdict step sends for a ticked technique. */
export const techId = (option: string) => option.split(" ")[0];

export function labState(l: LabSummary): { label: string; tone: "mute" | "steel" | "green" | "amber" } {
  if (!l.done) return { label: "Not started", tone: "mute" };
  if (!stepsDone(l)) return { label: `Step ${l.done + 1} of ${l.steps}`, tone: "steel" };
  // Every step answered and the task not sealed: there is no result to show yet.
  if (!sealed(l)) return { label: "Not submitted yet", tone: "steel" };
  if (l.passed) return { label: `Passed · ${l.score}/${l.max}`, tone: "green" };
  return { label: l.autofail ? "Not passed · missed a critical alert" : `Not passed · ${l.score}/${l.max}`, tone: "amber" };
}

/** The chip colours of a lab state: mute not yours yet, steel in progress, green met, amber not met (FORM_LANGUAGE.md). */
export const TONE = {
  mute: "text-slate-500 border-slate-200",
  steel: "text-sky-700 border-sky-200",
  green: "text-emerald-700 border-emerald-200",
  amber: "text-amber-800 border-amber-200",
} as const;

/** A task is sealed once submitted. An API older than docs/TASKS.md has no submit: there a finished lab is the sealed one. */
export const sealed = (l: LabSummary) => l.submitted ?? l.complete;
/** Every step has its answer. Not `complete`, which also waits for the Inbox reply. */
export const stepsDone = (l: LabSummary) => l.done >= l.steps;
/** "T5.1" once the build has worked it out; "Ch. 3" until then. */
export const taskCode = (c: { taskId?: string | null; n: number }) => c.taskId || `Ch. ${c.n}`;
export const taskName = (c: { taskTitle?: string | null; title: string }) => c.taskTitle || c.title;

/** One of the learner's two clients, as GET /me sends it (docs/orgs/ORG_PLAN.md E5). Slot A is the enterprise client, B the education client. */
export interface YourClient { slot: "A" | "B"; name: string; tenant: string; industry: string; queue: string; week: number; pinned: boolean }
/** GET /me/clients: each client's full card, with the queue it feeds. */
export interface YourClientCard { slot: "A" | "B"; queue: string; week: number; pinned: boolean; card: QueueClient }
export const getYourClients = () => api.get<{ clients: YourClientCard[] }>("/me/clients");

/**
 * What the `detail` of a written step's result also carries (docs/review/WRITTEN_MARKING.md); all absent on a row
 * stored before 23 Dec 2026, which the keyword check marked. `markedBy` "ai": an AI model marked it against the rubric,
 * `covered` is then one entry per rubric line (the key's facts, then "clear" and "complete") and `ai.notes` one
 * sentence for each. "keywords": the platform's keyword check did, and `aiWhy` says why the model did not ("off" = not
 * switched on, "down" = not reachable or its reply was unusable). `copied`: the answer was lifted from the evidence or
 * the model answer, scored nothing and was sent to no model.
 */
export interface WriteMark { markedBy?: "ai" | "keywords"; aiWhy?: "off" | "down"; copied?: "evidence" | "model" | "example"; ai?: { notes: string[]; model: string } }

/**
 * A typed-search step, kind "query" (docs/TASKS.md section 8): the learner types a search, the server runs it over the
 * step's first table block and marks it on the rows it returns. `rows` are indexes into that table's `r`. A run records
 * nothing; `error` is one plain sentence when the search could not be read. `reveal.ans` is the expected rows and
 * `reveal.model` one search that returns them.
 */
export interface QueryRun { rows: number[]; total: number; error: string | null; /** With no rows: one sentence when the search is written another tool's way. */ hint?: string | null }
/** What the `detail` of a query step's result also carries. Absent on a row stored while the step was another kind. */
export interface QueryMark { rows?: number[] }
export const runQuery = (id: string, n: number, q: string) => api.post<QueryRun>(`/me/soc/${id}/step/${n}/run`, { q });

/**
 * A task at the learner's own client (docs/orgs/ORG_PLAN.md). Every weekly task is shown under the names of the
 * learner's own enterprise client (A), education client (B) or both (AB, `tenant` is then "X and Y"); the server renames the chapter and marks against a key
 * renamed the same way, so nothing here changes what is drawn. `yours` is that client's slot on such a task, and null
 * on a task that names no client. Declared here and merged into the
 * interfaces above. A data block of a renamed task whose title changed also carries `t0` (lib/desk-tools.ts, titleKey).
 */
export interface ChapterRow { yours?: "A" | "B" | "AB" | null }
export interface ChapterOut { yours?: "A" | "B" | "AB" | null }

/**
 * The upgrade of 24 Dec 2026 (docs/upgrade/SPEC.md), merged into the interfaces above. `extra`: a practice task
 * that locks nothing after it and counts towards no certificate, total or knowledge check; no task is one today. `diagram` is
 * drawn in the reading after its first section. All absent on an older API.
 */
export interface ChapterRow { extra?: boolean }
export interface Chapter { extra?: boolean; diagram?: DiagramData | null }
