/**
 * The Career page's content: the SOC ladder, what each role does, and which chapters prepare which L1 duty.
 *
 * Written by the platform from general knowledge of how SOCs are staffed, and kept consistent with the programme's
 * own career chapter (V0-C08). Not reviewed by a SOC practitioner: see docs/WRITTEN_PAGES.md.
 * Chapter ids are real ones from backend/_seed/soc_content.json.
 */

export interface CareerRole {
  id: string;
  title: string;
  /** Other names the same job goes by in postings. */
  aka: string;
  /** Where it sits: the entry role, the usual next step, or one of the senior branches. */
  stage: "entry" | "next" | "senior";
  does: string;
  day: string[];
  /** What this programme does for the role, said plainly. */
  programme: string;
}

export const LADDER_NOTE =
  "Titles and tiers differ between employers. Some SOCs have no tiers at all, and some call every analyst a \"security analyst\". Read the duties in a posting, not the title.";

export const LADDER: CareerRole[] = [
  {
    id: "l1",
    title: "SOC Analyst, L1",
    aka: "Tier 1 analyst, triage analyst, junior SOC analyst",
    stage: "entry",
    does: "Answers one question for every alert in the queue: is this real? Closes what is not, and hands what is to L2 with the evidence attached.",
    day: [
      "Take over the queue at shift handover and work it in priority order.",
      "Open an alert, read the logs behind it, and check them against a second source.",
      "Decide: true positive, benign true positive, false positive, or not enough evidence to say.",
      "Write the ticket so the next person does not have to repeat the work.",
      "Escalate real incidents to L2 with what you saw, what you ruled out and what you would do next.",
      "Follow the playbook for the alert type, and note where an alert keeps firing for no good reason.",
    ],
    programme: "This is the role the programme prepares for. SOC 100 covers what you need before a first shift. SOC 101 covers the triage work itself.",
  },
  {
    id: "l2",
    title: "SOC Analyst, L2",
    aka: "Tier 2 analyst, incident analyst, senior SOC analyst",
    stage: "next",
    does: "Takes the cases L1 escalates and works out how far the incident goes: which hosts, which accounts, what the attacker did and what to contain.",
    day: [
      "Pick up escalations and check the L1 evidence before building on it.",
      "Investigate across several hosts, accounts and log sources to scope the incident.",
      "Decide or recommend containment, such as isolating a host or revoking sessions.",
      "Keep the affected team or client informed while the case is open.",
      "Send tuning requests back for rules that produce noise.",
      "Review L1 tickets and coach the analysts who wrote them.",
    ],
    programme: "Not covered. SOC 101 teaches the handover L2 expects from you, not the L2 investigation itself.",
  },
  {
    id: "l3",
    title: "SOC Analyst, L3",
    aka: "Tier 3 analyst, principal analyst, SOC lead",
    stage: "senior",
    does: "The most experienced analysts on the floor. They take the hardest cases and improve how the SOC works.",
    day: [
      "Lead the investigation of complex or high-impact incidents.",
      "Write and maintain the playbooks L1 and L2 follow.",
      "Decide which gaps in logging and detection matter most, and push to close them.",
      "Mentor L1 and L2 analysts.",
    ],
    programme: "Not covered.",
  },
  {
    id: "hunter",
    title: "Threat Hunter",
    aka: "Threat hunting analyst",
    stage: "senior",
    does: "Looks for attacker activity that no alert fired on. Starts from a hypothesis, not from the queue.",
    day: [
      "Form a hypothesis, for example: \"an attacker with a stolen session would show this pattern in the sign-in logs\".",
      "Search the telemetry for it across the whole estate.",
      "Separate what is normal for this organisation from what is not.",
      "Turn a confirmed finding into an incident, and a repeatable search into a detection.",
    ],
    programme: "Not covered. The log-reading chapters of SOC 100 are the base a hunter builds on.",
  },
  {
    id: "detection",
    title: "Detection Engineer",
    aka: "Detection and response engineer, SIEM content engineer",
    stage: "senior",
    does: "Writes, tests and tunes the rules that produce the alerts L1 works. The queue is their product.",
    day: [
      "Write detection rules for attacker techniques, often mapped to MITRE ATT&CK.",
      "Test each rule against known-good and known-bad data before it goes live.",
      "Tune rules that fire too often, using the tuning notes analysts send.",
      "Check that the log sources a rule depends on are still arriving.",
    ],
    programme: "Not covered. Most chapters have a detection corner, and the Detection Library holds rules the chapters name, so you can read rules. Writing and tuning them is not taught yet.",
  },
  {
    id: "ir",
    title: "Incident Responder",
    aka: "IR analyst, DFIR analyst, CSIRT analyst",
    stage: "senior",
    does: "Handles confirmed incidents from containment through to recovery, and works out exactly what happened.",
    day: [
      "Contain the incident and remove the attacker's access.",
      "Collect and examine forensic evidence from hosts, accounts and cloud services.",
      "Build the timeline of what the attacker did.",
      "Coordinate recovery with the system owners.",
      "Write the post-incident report.",
    ],
    programme: "Not covered, apart from one chapter on the evidence an L1 must capture before anyone touches the host (V1-C05).",
  },
];

export interface Duty { duty: string; why: string; chapters: string[] }

/** The L1 duties, each with the chapters whose tasks practise it. */
export const L1_DUTIES: Duty[] = [
  { duty: "Take over a queue and work it in priority order", why: "The first thing you do on every shift.", chapters: ["V0-C01", "V1-C01"] },
  { duty: "Read raw logs", why: "Every verdict rests on log lines you can read without help.", chapters: ["V0-C02"] },
  { duty: "Read Windows and Linux host activity", why: "Process trees, persistence and logons are where most endpoint alerts are settled.", chapters: ["V0-C03", "V0-C04"] },
  { duty: "Read network and sign-in activity", why: "Beacons and account takeovers show in connection logs and sign-in chains, not on the host.", chapters: ["V0-C05", "V0-C06"] },
  { duty: "Know what each tool sees and what it misses", why: "You need to know which tool can answer a question before you ask it.", chapters: ["V0-C07", "V1-C12"] },
  { duty: "Run the same triage method on every alert", why: "A fixed method is what keeps your verdicts consistent when the queue is long.", chapters: ["V1-C02"] },
  { duty: "Give a verdict in exact language", why: "\"False positive\" and \"benign true positive\" lead to different fixes. Mixing them hides the noise.", chapters: ["V1-C03", "V1-C04"] },
  { duty: "Capture evidence before anything is contained", why: "Containment can destroy what the investigation needs.", chapters: ["V1-C05"] },
  { duty: "Triage the common alert types", why: "The Big Six playbooks cover most of what reaches an L1 queue.", chapters: ["V1-C06", "V1-C07", "V1-C08", "V1-C09", "V1-C10", "V1-C11"] },
  { duty: "Recognise attacks that use AI", why: "A cloned voice or a planted instruction still leaves an ordinary trail in the logs. These two tasks are extra practice and count towards no certificate.", chapters: ["V1-C06A", "V1-C11A"] },
  { duty: "Write tickets and handovers", why: "Your ticket is the only part of your work the next analyst sees.", chapters: ["V1-C13", "V1-C15"] },
  { duty: "Work for several clients at once", why: "At an MSSP the same alert can be normal for one client and an incident for another.", chapters: ["V1-C14"] },
  { duty: "Get hired", why: "Not a duty, but the step before all of them: the CV, the portfolio and the interview.", chapters: ["V0-C08"] },
];

/** What the programme does not do. Each line is a fact about this product, checked against README.md. */
export const NOT_COVERED: string[] = [
  "Volumes 2 to 4 of the source programme (SOC 301 and SOC 501) are not built. The chapters you read point ahead to them in places, for example for rule tuning and for deeper identity and cloud attack coverage. Those chapters do not exist here yet.",
  "SOC 101 ends with a capstone shift and an L1 triage exam, on alerts written for this platform and marked against an answer key. Both must be passed for the SOC 101 certificate, as well as its 15 tasks. The exam allows three sittings and the capstone three attempts.",
  "There is no live SOC range. The tasks show alerts and logs written for this platform, on the page. You do not operate a real SIEM or EDR console here, so do not claim product experience from these tasks.",
  "No person reviews your work. Every score comes from an automatic check against an answer key; a written answer may also carry a labelled AI mark.",
  "L2 investigation, threat hunting, detection engineering and incident response are described above so you can see where the path leads. None of them is taught here.",
];
