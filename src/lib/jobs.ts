/**
 * Matching Jobs: role profiles, not listings. SOC Mentor holds no job feed, and nothing here is a posting.
 *
 * Each profile is a job title, the skills employers commonly list for it, and the chapters whose tasks evidence each
 * skill. The match figure is arithmetic on the learner's passed tasks. The search links open a live search on a job
 * site, built from the title alone.
 *
 * The skill lists were written by the platform from general knowledge of entry-level postings. Not reviewed by a SOC
 * practitioner: see docs/WRITTEN_PAGES.md. Chapter ids are real ones from backend/_seed/soc_content.json.
 */

export interface Skill {
  label: string;
  /** Chapters whose tasks evidence the skill. Empty: employers list it, and this programme does not teach it. */
  chapters: string[];
}

const S = {
  queue: { label: "Prioritise and work an alert queue", chapters: ["V0-C01", "V1-C01"] },
  logs: { label: "Read raw logs in mixed formats", chapters: ["V0-C02"] },
  windows: { label: "Analyse Windows process and event data", chapters: ["V0-C03"] },
  linux: { label: "Analyse Linux logs and persistence", chapters: ["V0-C04"] },
  network: { label: "Analyse network connection logs", chapters: ["V0-C05"] },
  identity: { label: "Analyse sign-in and identity logs", chapters: ["V0-C06"] },
  tooling: { label: "Know what SIEM, EDR and the other tools can and cannot see", chapters: ["V0-C07"] },
  method: { label: "Follow a triage procedure from alert to handover", chapters: ["V1-C02"] },
  verdict: { label: "Classify alerts: true positive, benign true positive, false positive", chapters: ["V1-C03"] },
  noise: { label: "Recognise false positives and write a tuning note", chapters: ["V1-C04"] },
  evidence: { label: "Preserve evidence before containment", chapters: ["V1-C05"] },
  phishing: { label: "Triage reported phishing", chapters: ["V1-C06"] },
  malware: { label: "Triage malware execution alerts", chapters: ["V1-C07"] },
  credentials: { label: "Triage credential attacks", chapters: ["V1-C08"] },
  web: { label: "Triage web and edge alerts", chapters: ["V1-C09"] },
  data: { label: "Triage insider and data-movement alerts", chapters: ["V1-C10"] },
  cloud: { label: "Triage cloud and SaaS alerts", chapters: ["V1-C11"] },
  siem: { label: "Search a SIEM and tell when a search is wrong", chapters: ["V1-C12"] },
  tickets: { label: "Write tickets and escalation notes", chapters: ["V1-C13"] },
  tenants: { label: "Work alerts for several clients at once", chapters: ["V1-C14"] },
  handover: { label: "Write a shift handover and work a shift pattern", chapters: ["V1-C15"] },
  // The AI skills. V0-C07 checks an AI summary against its raw event; V1-C06A and V1-C11A are the two tasks on AI threats.
  aiOutput: { label: "Check AI triage output against the raw evidence", chapters: ["V0-C07", "V1-C11A"] },
  aiAttacks: { label: "Triage AI-enabled attacks", chapters: ["V1-C06A", "V1-C11A"] },
  // Listed by employers, not taught here. They count in the total, so the match figure is not flattered.
  product: { label: "Hands-on use of a named SIEM or EDR product", chapters: [] },
  vuln: { label: "Vulnerability scanning and patch follow-up", chapters: [] },
  scripting: { label: "Basic scripting (Python or PowerShell)", chapters: [] },
  forensics: { label: "Disk and memory forensics", chapters: [] },
  containment: { label: "Containment and recovery on live systems", chapters: [] },
} satisfies Record<string, Skill>;

export interface RoleProfile {
  id: string;
  title: string;
  /** What is typed into the job site's search box. */
  query: string;
  about: string;
  skills: Skill[];
}

export const ROLE_PROFILES: RoleProfile[] = [
  {
    id: "soc-l1",
    title: "SOC Analyst L1",
    query: "SOC Analyst",
    about: "The role this programme is built around: working the alert queue of one organisation's own SOC.",
    skills: [S.queue, S.logs, S.windows, S.network, S.identity, S.method, S.verdict, S.phishing, S.malware, S.credentials, S.siem, S.tickets, S.handover, S.aiAttacks, S.aiOutput, S.product],
  },
  {
    id: "mssp",
    title: "MSSP SOC Analyst",
    query: "MSSP SOC Analyst",
    about: "The same triage work at a managed security provider, for several client organisations from one queue.",
    skills: [S.queue, S.method, S.verdict, S.noise, S.phishing, S.malware, S.credentials, S.cloud, S.siem, S.tickets, S.tenants, S.handover, S.aiAttacks, S.aiOutput, S.product],
  },
  {
    id: "junior-analyst",
    title: "Junior Security Analyst",
    query: "Junior Security Analyst",
    about: "A wider, less shift-bound role in a security team. Postings under this title vary a lot, and often mix monitoring with other security work.",
    skills: [S.logs, S.windows, S.linux, S.network, S.identity, S.tooling, S.verdict, S.phishing, S.tickets, S.vuln, S.product],
  },
  {
    id: "trainee",
    title: "Security Operations Intern or Trainee",
    query: "Security Operations Intern",
    about: "A starting position where you learn on the job. Employers look for the basics and for proof that you can learn.",
    skills: [S.queue, S.logs, S.windows, S.linux, S.network, S.identity, S.tooling, S.tickets, S.scripting],
  },
  {
    id: "junior-ir",
    title: "Junior Incident Responder",
    query: "Junior Incident Responder",
    about: "Works confirmed incidents, not the queue. Often filled by people who have done L1 first. This programme covers only the triage side of it.",
    skills: [S.windows, S.linux, S.network, S.identity, S.evidence, S.method, S.malware, S.credentials, S.tickets, S.forensics, S.containment],
  },
];

export type SkillState = "evidenced" | "open" | "untaught";

/** A skill is evidenced when the task of every chapter it names is passed. One with no chapter never is. */
export const skillState = (s: Skill, passed: ReadonlySet<string>): SkillState =>
  !s.chapters.length ? "untaught" : s.chapters.every((id) => passed.has(id)) ? "evidenced" : "open";

/** "7 of 11 skills evidenced": the count, the total and the whole-number percentage. */
export function matchRole(role: RoleProfile, passed: ReadonlySet<string>) {
  const have = role.skills.filter((s) => skillState(s, passed) === "evidenced").length;
  return { have, of: role.skills.length, pct: Math.round((100 * have) / role.skills.length) };
}

/** Live searches for the title. Plain URLs with the query and nothing about the learner. */
export const searchLinks = (query: string): { site: string; url: string }[] => [
  { site: "LinkedIn Jobs", url: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(query)}` },
  { site: "Indeed", url: `https://www.indeed.com/jobs?q=${encodeURIComponent(query)}` },
];
