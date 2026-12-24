/**
 * The two tiers as the public site shows them (landing page and /tracks/[slug]). Copied by hand from
 * backend/_seed/soc_content.json on 8 Dec 2026 (V1-C06A and V1-C11A on 24 Dec): chapter titles, lab titles, lab briefs, step counts and what each lab
 * produces are the seed's own words. Nothing here is read from the backend at runtime, so when a chapter file changes,
 * update this file too. The signed-in app reads the live chapter list from the API instead (lib/soc.ts).
 * Every task is shown to each learner under their own two clients' names (docs/orgs/ORG_PLAN.md), so no line here
 * names a client.
 */
export interface TrackChapter { id: string; week: number; title: string; lab: string; steps: number; brief: string; produces: string }
export interface Track {
  slug: string;
  code: string;
  name: string;
  /** The source volume this tier was built from. */
  volume: string;
  weeks: number;
  tagline: string;
  overview: string;
  forWho: string;
  chapters: TrackChapter[];
  /** The weeks after the chapters that hold no chapter: one piece of applied work each (docs/range/QUEUE_SPEC.md). `week` is the tier's own. */
  apply?: { week: number; code: string; title: string; what: string; pass: string }[];
}

const SOC_100: Track = {
  slug: "soc-100",
  code: "SOC 100",
  name: "Bridge",
  volume: "Volume 0",
  weeks: 4,
  tagline: "What you need before your first shift: what a SOC is, logs, Windows, Linux, networking, identity, the tools, and how to get the first job.",
  overview:
    "SOC 100 is the groundwork. Eight chapters over four weeks, two a week. Each chapter is a reading followed by a task: you read raw log lines, build a process tree, find a beacon in connection data and read sign-ins as chains. Every task step is checked automatically the moment you answer.",
  forWho: "People who are new to security operations. It assumes you can use a computer and are willing to read logs. It does not assume you have worked in IT security.",
  chapters: [
    { id: "V0-C01", week: 1, title: "What a SOC Actually Is at 3 a.m.", lab: "Lab 0.1: prioritise a queue from a handover", steps: 6, brief: "You start the 06:00 shift with a handover note and a queue. You will decide what to chase first, what is safe to leave, and what the handover forgot.", produces: "A short prioritisation memo" },
    { id: "V0-C02", week: 1, title: "Logs Are Just Sentences", lab: "Lab 0.2: read twenty raw lines", steps: 9, brief: "You get 20 raw log lines from five different systems. You will pull out who, what, to what and when, find three lines that describe one activity, and catch a timestamp that cannot be trusted.", produces: "A parsing table" },
    { id: "V0-C03", week: 2, title: "Windows in One Sitting", lab: "Lab 0.3: build a process tree and spot the odd parents", steps: 6, brief: "You get a process-creation extract from one workstation. You will build the tree around PID 6612, find every process whose parent breaks the ancestry table, and judge each one.", produces: "An annotated process tree" },
    { id: "V0-C04", week: 2, title: "Linux in One Sitting", lab: "Lab 0.4: find how they got in and how they stayed", steps: 6, brief: "You get the file bundle from your client's build server. You will find the two ways the attacker kept access, work out how they first got in, and write the entry event as a five-element sentence.", produces: "A short findings note in the five-element form" },
    { id: "V0-C05", week: 3, title: "Networking You Cannot Skip", lab: "Lab 0.5: find the beacon in twenty minutes of conn.log", steps: 6, brief: "You will aggregate Zeek connection data per destination, pick out the one beacon, and say how you would name the process behind it. You finish with a short analysis of the beacon and the pivot that closes it.", produces: "Your beacon analysis: per-destination summary, the three properties, and the endpoint pivot" },
    { id: "V0-C06", week: 3, title: "Identity: Why \"The Account\" Is Not \"The Person\"", lab: "Lab 0.6: read the sign-ins as chains", steps: 8, brief: "You will read twelve cloud sign-in events for five users and find the MFA-fatigue compromise, the harmless impossible-travel event and the legacy-auth spray. You finish with a verdict and a containment decision.", produces: "Your identity-chain analysis" },
    { id: "V0-C07", week: 4, title: "The Tooling Map, and What Each Tool Lies About", lab: "Lab 0.7: match each question to a tool and find the gaps", steps: 10, brief: "You will match six investigative questions to the tool that answers them, name each tool's blind spot, and find the questions the current deployment cannot answer. You finish with a short coverage email to the SOC manager.", produces: "Your coverage-gap memo" },
    { id: "V0-C08", week: 4, title: "How to Get the First Job", lab: "Lab 0.8: judge the portfolio, the CV and the interview answers", steps: 8, brief: "You will check what belongs in a portfolio, judge CV lines against what an ATS and a recruiter need, and pick and write interview answers in the situation, method, evidence, next step pattern. You finish with one practised interview answer.", produces: "A thirty-second interview answer in writing, and a review of portfolio items and CV lines against what a recruiter can check" },
  ],
};

const SOC_101: Track = {
  slug: "soc-101",
  code: "SOC 101",
  name: "Triage",
  volume: "Volume 1",
  weeks: 12,
  tagline: "The L1 analyst's job: is this alert real? The first ninety seconds, the seven-step triage loop, six playbooks, the SIEM and the ticket.",
  overview:
    "SOC 101 is the work of a first-line analyst. Seventeen chapters over ten weeks, then two weeks to apply them: a capstone shift and the L1 triage exam. You learn a fixed way to open an alert, a seven-step loop to reach a verdict, and the words for that verdict. Then you work six playbooks: phishing, malware execution, credential attacks, web and edge, insider and data movement, and cloud and SaaS. Two more chapters cover a phone call that takes over an account and an AI assistant that takes orders from a document. The last chapters cover SIEM searches, ticket writing, triage for several clients at once, and how to last on a SOC floor.",
  forWho: "People who have the SOC 100 groundwork, from this programme or from elsewhere. Both tiers are open when you sign up, so you choose where to start.",
  chapters: [
    { id: "V1-C01", week: 1, title: "The First Ninety Seconds", lab: "Lab 1.1: the ninety-second ritual on three alerts", steps: 10, brief: "You run the six-move ritual on ALR-2101 step by step, then give a first-impression verdict on it and two more alerts. You finish with a short reflection on where a title misled you.", produces: "Your calibration sheet: three first-impression verdicts and the reflection" },
    { id: "V1-C02", week: 2, title: "The Seven-Step Triage Loop", lab: "Lab 2.1: run the loop on three alerts", steps: 11, brief: "You run the seven-step loop on three of your client's alerts and give a structured verdict on each. You finish with a tuning recommendation, a five-line record and a check of your own timing.", produces: "Three completed investigation records" },
    { id: "V1-C03", week: 2, title: "Verdict Language", lab: "Lab 1.3: reclassify the closed tickets", steps: 11, brief: "You reclassify five closed tickets from one of your two clients, using the evidence and not the closure note. You also name the cost of two wrong labels and write one escalation question.", produces: "The reclassification memo" },
    { id: "V1-C04", week: 3, title: "Why Alerts Lie", lab: "Lab 1.4: find the lies, and the one alert that is telling the truth", steps: 9, brief: "You will work through seven alerts at one client: one rule that fires on its own remediation, five that each hide a pipeline problem, and one that is real. You finish with a mergeable tuning note and a correct verdict on the real alert.", produces: "The tuning note for the remediation rule" },
    { id: "V1-C05", week: 4, title: "The Evidence You Must Capture Before You Touch Anything", lab: "Lab 1.5: capture the evidence before containment", steps: 8, brief: "You will take a live malware case on a workstation that holds legal files and decide the order of capture, handle the file correctly, build the custody row and handle a legal-hold trap. You finish with a checked evidence packet row and a client note.", produces: "The evidence packet record and custody row" },
    { id: "V1-C06", week: 5, title: "Phishing: The Big Six, Playbook One", lab: "Lab 1.6: six reported emails and one campaign", steps: 12, brief: "You will judge six emails reported at one of your two clients, read the headers of one, scope the payroll campaign and judge the post-compromise sign-in. You finish with a campaign scoping record, a response plan, a BEC escalation and two reporter replies.", produces: "The campaign scoping table and response plan" },
    { id: "V1-C07", week: 5, title: "Malware Execution: The Big Six, Playbook Two", lab: "Lab 1.7: four execution alerts, one shape, four answers", steps: 9, brief: "You will triage four execution alerts at one of your two clients, check two sandbox reports against what the endpoint recorded, escalate one alert and write one tuning note. You finish with four verdicts and a mergeable tuning note.", produces: "Four verdict objects and the alert B tuning note" },
    { id: "V1-C06A", week: 5, title: "The CFO Who Never Called", lab: "Lab 1.6A: the CFO who never called", steps: 6, brief: "You will follow one account from a service desk call to an email about bank details, decide which events belong to the takeover, and write the P1. You finish with an incident record in which every sentence can be shown.", produces: "The P1 escalation and the sentence about the call for the incident record" },
    { id: "V1-C08", week: 6, title: "Credential Attacks: The Big Six, Playbook Three", lab: "Lab 1.8: decompose 40,000 failed sign-ins and find the successes", steps: 11, brief: "You will classify four failure populations from a summarised sign-in export, find the successes that belong to attackers, give each a verdict, and write the escalation and two tuning notes. You finish with a classification, a success table and the notes.", produces: "The decomposition: classifications, success table, verdicts and notes" },
    { id: "V1-C09", week: 6, title: "Web and Edge: The Big Six, Playbook Four", lab: "Lab 1.9: thirty WAF alerts, three real events", steps: 10, brief: "You will sort the last shift's 30 WAF alerts into weather and survivors, give the survivors verdicts, reconstruct the one that succeeded and write the escalation and a WAF mode finding. You finish with a disposition of the 30 alerts and an escalation packet.", produces: "The 30-alert disposition and the escalation packet" },
    { id: "V1-C10", week: 7, title: "Insider and Data Movement", lab: "Lab 1.10: four data-movement alerts, one escalation", steps: 9, brief: "You will triage four data-movement alerts at one of your two clients and write the escalation for the genuine one. You will finish with an escalation that could be read aloud in front of HR counsel.", produces: "The escalation for the genuine case, written to the read-aloud standard" },
    { id: "V1-C11", week: 8, title: "Cloud and SaaS", lab: "Lab 1.11: triage the cloud queue", steps: 12, brief: "The client's reporting platform runs on AWS. You will work through a queue of 12 CloudTrail, sign-in and audit-log alerts, group the connected ones, and choose cloud-native containment. You will finish with dispositions for the main alerts and a plan for the consent incident and the public bucket.", produces: "Disposition of the queue and the consent-campaign incident decision" },
    { id: "V1-C11A", week: 8, title: "When the Assistant Takes Orders From a Document", lab: "Lab 1.11A: the assistant that sent a file", steps: 8, brief: "You will work out why your client's own AI assistant sent a file to a stranger, check what it told the user, judge the alert and save the proof. You finish by telling two other AI alerts apart and writing the escalation.", produces: "The prompt injection escalation, with the list of evidence saved" },
    { id: "V1-C12", week: 9, title: "SIEM Mechanics", lab: "Lab 1.12: why did the search return nothing?", steps: 11, brief: "You will diagnose five broken searches from what each returned and a raw event, choose the cheapest search for two questions, and find a silent log source. You will finish with a before-and-after set of diagnoses and an escalation for the gap.", produces: "The five diagnoses and the silent-source escalation" },
    { id: "V1-C13", week: 9, title: "Writing So the Next Person Doesn't Repeat Your Work", lab: "Lab 1.13: rewrite the three closure notes", steps: 10, brief: "Three closure notes from last month's queue are shown with the evidence behind them. You rewrite each to the six-part standard, escalate the one that needed it, and test a peer's ticket against the stranger test.", produces: "Before/after ticket pair" },
    { id: "V1-C14", week: 10, title: "Multi-Tenant Reality: Triage at an MSSP", lab: "Lab 1.14: one alert, three contracts", steps: 9, brief: "The same PsExec alert fires at your enterprise client, at your education client and at a unit just taken over, each with its own runbook, SLA and authority. You give each its own verdict, cite what decided it, work the SLA queue, spot a copied-across-tenants closure, and write the client notification and the runbook gaps.", produces: "Three-verdict triplet write-up" },
    { id: "V1-C15", week: 10, title: "Surviving the Floor", lab: "Lab 1.15: calibrate yourself and write the handover", steps: 9, brief: "You spot the flaws in a routine and design your own, write a tuning note and a structured escalation from what you are given, then write a shift handover for your two clients that a stranger could run the next shift from.", produces: "First-week versus last-week calibration delta" },
  ],
  apply: [
    { week: 11, code: "CAP", title: "Apply: the capstone shift", what: "Three days of one shift at one client. Each day is a queue of 40 alerts: you give each a verdict, a priority and the cause that settles it, then write a handover note for the next shift.", pass: "Marked against an answer key. Passed at 80% of the points across the three days, with no high-severity true positive missed on any day. The SOC 101 certificate needs it passed." },
    { week: 12, code: "L1", title: "Apply: the L1 triage exam", what: "40 alerts from two clients in 90 minutes, three sittings at most. The same three decisions on every alert, against the clock.", pass: "Marked against an answer key. Passed when you are right on hostile or not for 95% of the alerts and on the cause for 80%, with no high-severity true positive missed. The SOC 101 certificate needs it passed." },
  ],
};

export const TRACKS: Track[] = [SOC_100, SOC_101];
export const trackBySlug = (slug: string) => TRACKS.find((t) => t.slug === slug);

/** Chapters grouped by week, in order. */
export function weeksOf(t: Track): [number, TrackChapter[]][] {
  const m = new Map<number, TrackChapter[]>();
  for (const c of t.chapters) m.set(c.week, [...(m.get(c.week) ?? []), c]);
  return [...m.entries()];
}

export const TOTAL_CHAPTERS = TRACKS.reduce((n, t) => n + t.chapters.length, 0);
export const TOTAL_STEPS = TRACKS.reduce((n, t) => n + t.chapters.reduce((k, c) => k + c.steps, 0), 0);
